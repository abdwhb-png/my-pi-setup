import { expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { calls, createTestSession, says, when, type TestSession } from "@abdwhb-png/pi-test-harness";
import { useIsolatedAgentDir } from "../../_shared/testing/config-fixture.ts";
import { publicExtensionEntrypoint } from "./public-extension-session.ts";

useIsolatedAgentDir();

async function withCompactionSession(
    run: (t: TestSession, requests: unknown[]) => Promise<void>,
    { rejectRemote = false, extensions = [publicExtensionEntrypoint("pi-codex-compaction")] } = {},
): Promise<void> {
    const previousFetch = globalThis.fetch;
    const requests: unknown[] = [];
    globalThis.fetch = Object.assign(async (_url: unknown, init?: RequestInit) => {
        requests.push(JSON.parse(String(init?.body)));
        if (rejectRemote) return new Response("fixture rejected", { status: 400 });
        return new Response([
            `data: ${JSON.stringify({ type: "response.output_item.done", item: { type: "compaction", encrypted_content: "checkpoint" } })}\n\n`,
            `data: ${JSON.stringify({ type: "response.completed" })}\n\n`,
        ].join(""), { headers: { "content-type": "text/event-stream" } });
    }, { preconnect() {} });
    let t: Awaited<ReturnType<typeof createTestSession>> | undefined;
    try {
        t = await createTestSession({
            extensions,
            systemPrompt: "Read the file and report completion.",
        });
        t.session.agent.state.model = {
            ...t.session.agent.state.model,
            provider: "openai-codex",
            api: "openai-codex-responses",
            id: "fixture",
            contextWindow: 10000,
        };
        const token = `fixture.${btoa(JSON.stringify({ "https://api.openai.com/auth": { chatgpt_account_id: "fixture" } }))}.fixture`;
        t.session.modelRuntime.registerProvider("openai-codex", { apiKey: token });
        t.session.settingsManager.applyOverrides({
            compaction: { enabled: true, reserveTokens: 1000, keepRecentTokens: 256 },
        });
        t.session.sessionManager.appendMessage({ role: "user", content: "Earlier discussion. ".repeat(600), timestamp: 1 });
        writeFileSync(join(t.cwd, "input.txt"), "data ".repeat(3000));
        await run(t, requests);
    } finally {
        try { await t?.close(); }
        finally { globalThis.fetch = previousFetch; }
    }
}

const readAndFinish = () => when("Read input.txt", [calls("read", { path: "input.txt" }), says("Read completed.")]);

test("native threshold compaction preserves the running tool loop without a synthetic user turn", async () => {
    await withCompactionSession(async (t, requests) => {
        await t.run(readAndFinish());
        expect(t.events.toolResultsFor("read")[0]?.isError).toBe(false);
        expect(t.events.all.filter(event => event.type === "agent_settled")).toEqual([{ type: "agent_settled", aborted: false }]);
        expect(requests).toHaveLength(1);
        expect(t.session.sessionManager.getEntries().filter(entry => entry.type === "compaction")).toMatchObject([
            { details: { kind: "openai-codex-native-compaction", replacementHistory: expect.arrayContaining([{ type: "compaction", encrypted_content: "checkpoint" }]) } },
        ]);
        expect(t.session.sessionManager.getEntries().filter(entry => entry.type === "message" && entry.message.role === "user")).toHaveLength(2);
        expect(t.events.messages.at(-1)).toMatchObject({ role: "assistant", content: [{ type: "text", text: "Read completed." }] });
    });
});

test("disabling native automatic compaction leaves the tool loop running without remote checkpoints", async () => {
    await withCompactionSession(async (t, requests) => {
        t.session.settingsManager.applyOverrides({ compaction: { enabled: false, reserveTokens: 1000, keepRecentTokens: 256 } });
        await t.run(readAndFinish());
        expect(requests).toHaveLength(0);
        expect(t.session.sessionManager.getEntries().some(entry => entry.type === "compaction")).toBe(false);
        expect(t.events.all.filter(event => event.type === "agent_settled")).toEqual([{ type: "agent_settled", aborted: false }]);
        expect(t.events.messages.at(-1)).toMatchObject({ content: [{ type: "text", text: "Read completed." }] });
    });
});

test("a rejected remote checkpoint preserves history and reports failure without a fabricated continuation", async () => {
    await withCompactionSession(async (t, requests) => {
        await t.run(readAndFinish());
        expect(requests.length).toBeGreaterThan(0);
        expect(t.session.sessionManager.getEntries().some(entry => entry.type === "compaction")).toBe(false);
        expect(t.session.sessionManager.getEntries().some(entry => entry.type === "message" && entry.message.role === "toolResult" && entry.message.toolName === "read")).toBe(true);
        expect(t.events.uiCallsFor("notify").some(call => String(call.args[0]).includes("fixture rejected") && call.args[1] === "error")).toBe(true);
        expect(t.events.all.filter(event => event.type === "agent_settled")).toEqual([{ type: "agent_settled", aborted: false }]);
        expect(t.session.sessionManager.getEntries().filter(entry => entry.type === "message" && entry.message.role === "user")).toHaveLength(2);
    }, { rejectRemote: true });
});

test("manual compaction stores the Codex checkpoint without starting another model turn", async () => {
    await withCompactionSession(async (t, requests) => {
        t.session.settingsManager.applyOverrides({ compaction: { enabled: false, reserveTokens: 1000, keepRecentTokens: 256 } });
        await t.run(readAndFinish());
        const settledBefore = t.events.all.filter(event => event.type === "agent_settled");
        await t.session.compact();
        expect(requests).toHaveLength(1);
        expect(t.session.sessionManager.getEntries().filter(entry => entry.type === "compaction")).toMatchObject([{ details: { kind: "openai-codex-native-compaction" } }]);
        expect(t.events.all.filter(event => event.type === "agent_settled")).toEqual(settledBefore);
        expect(t.session.sessionManager.getEntries().filter(entry => entry.type === "message" && entry.message.role === "user")).toHaveLength(2);
    });
});

test("a user interruption stays interrupted without compaction or an automatic restart", async () => {
    await withCompactionSession(async (t, requests) => {
        writeFileSync(join(t.cwd, "input.txt"), "small file");
        const unsubscribe = t.session.subscribe(event => {
            if (event.type === "tool_execution_end" && event.toolName === "read") void t.session.abort();
        });
        try { await t.run(when("Read input.txt", [calls("read", { path: "input.txt" })])); }
        finally { unsubscribe(); }
        expect(t.events.toolResultsFor("read")).toHaveLength(1);
        expect(t.events.all.filter(event => event.type === "agent_settled")).toEqual([{ type: "agent_settled", aborted: true }]);
        expect(requests).toHaveLength(0);
        expect(t.session.sessionManager.getEntries().some(entry => entry.type === "compaction")).toBe(false);
        expect(t.session.isIdle).toBe(true);
    });
});

// This check deliberately loads the installed package, never personal goal/settings files.
test.skipIf(process.env.PI_GOAL_INTEGRATION !== "1")("installed pi-goal-x stays active across Codex compaction and still honors an explicit pause", async () => {
    const environment = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith("PI_GOAL_") || key === "PI_SUBAGENT_CHILD" || key === "PI_SUBAGENT_DEPTH"));
    try {
        for (const key of Object.keys(environment)) delete process.env[key];
        const packageRoot = resolve(import.meta.dir, "../../../npm/node_modules/pi-goal-x");
        const manifest = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")) as { pi: { extensions: string[] } };
        await withCompactionSession(async (t) => {
            t.session.agent.state.model = { ...t.session.agent.state.model, contextWindow: 16000 };
            t.session.settingsManager.applyOverrides({ compaction: { enabled: true, reserveTokens: 1600, keepRecentTokens: 256 } });
            await t.run(when("Create a persistent goal to read input.txt and report progress.", [calls("create_goal", { objective: "Read input.txt and report progress." })]));
            writeFileSync(join(t.cwd, "input.txt"), "data ".repeat(10000));
            await t.run(when("Continue the goal, read input.txt and inspect its status.", [calls("read", { path: "input.txt" }), calls("get_goal", {}), says("Progress recorded.")]));
            expect(t.session.sessionManager.getEntries().some(entry => entry.type === "compaction")).toBe(true);
            expect(t.events.toolResultsFor("get_goal").at(-1)?.details).toMatchObject({ goal: { status: "active", autoContinue: true } });
            expect(t.events.all.filter(event => event.type === "agent_settled").every(event => !event.aborted)).toBe(true);
            await t.session.prompt("/goal-pause");
            await t.run(when("Inspect the paused goal without resuming it.", [calls("get_goal", {}), says("Paused.")]));
            expect(t.events.toolResultsFor("get_goal").at(-1)?.details).toMatchObject({ goal: { status: "paused", autoContinue: false } });
        }, { extensions: [publicExtensionEntrypoint("pi-codex-compaction"), ...manifest.pi.extensions.map(path => join(packageRoot, path))] });
    } finally {
        for (const [key, value] of Object.entries(environment)) process.env[key] = value;
    }
}, 20000);
