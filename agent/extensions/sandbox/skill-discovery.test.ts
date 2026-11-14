import { afterEach, expect, test } from "bun:test";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { isolateSkillHome } from "../_shared/testing/skill-home.ts";

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
    for (const dispose of cleanup.splice(0).reverse()) await dispose();
});

test("Pi discovers the sandbox skill once across reloads and only while its extension is loaded", async () => {
    const root = await mkdtemp(join(tmpdir(), "sandbox-skill-"));
    cleanup.push(() => rm(root, { recursive: true, force: true }));
    const previousAgentDir = process.env.PI_CODING_AGENT_DIR;
    cleanup.push(() => {
        if (previousAgentDir === undefined) delete process.env.PI_CODING_AGENT_DIR;
        else process.env.PI_CODING_AGENT_DIR = previousAgentDir;
    });
    process.env.PI_CODING_AGENT_DIR = root;
    await isolateSkillHome(root, cleanup);

    const { createTestSession } = await import("@abdwhb-png/pi-test-harness");
    const { createSandboxExtension } = await import("./index.ts");
    const { localMachineId } = await import("./capabilities/authority.ts");
    await mkdir(join(root, "config"));
    await writeFile(
        join(root, "config/sandbox.json"),
        JSON.stringify({
            version: 2,
            machineId: localMachineId(),
            docker: { allowed: false },
        }),
        { mode: 0o600 },
    );

    // Skill guidance must remain available when the external engine is missing.
    const session = await createTestSession({
        cwd: root,
        extensionFactories: [
            (pi: ExtensionAPI) => createSandboxExtension(pi, {
                zeroboxBackend: { binaryPath: join(root, "missing-zerobox") },
            }),
        ],
    });
    cleanup.push(() => session.close());

    const initial = session.session.resourceLoader.getSkills();
    const expectedPath = resolve(import.meta.dir, "skills/pi-sandbox/SKILL.md");
    expect(initial.skills.filter((skill) => skill.name === "pi-sandbox")).toMatchObject([
        { name: "pi-sandbox", filePath: expectedPath },
    ]);
    expect(initial.diagnostics).toEqual([]);

    await session.session.reload();
    const reloaded = session.session.resourceLoader.getSkills();
    expect(
        reloaded.skills.filter((skill) => skill.name === "pi-sandbox"),
    ).toHaveLength(1);
    expect(reloaded.diagnostics).toEqual([]);
    await session.close();

    const withoutSandbox = await createTestSession({ cwd: root });
    cleanup.push(() => withoutSandbox.close());
    expect(
        withoutSandbox.session.resourceLoader.getSkills().skills.some(
            (skill) => skill.name === "pi-sandbox",
        ),
    ).toBe(false);
});
