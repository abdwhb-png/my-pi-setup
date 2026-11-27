# User preferences indications

## Philosophies and paradigms user subscribe to:

- Highly believe that token-maxing is not the right way to use ai so systems must be deterministic as much as possible and have llm behave deterministically. One should not be tied to a single provider but route models for the right task.
- 100% anti ai code slop and subscribe to Dex Horthy (Hymanlayer's CEO): "AI code slop is a compounding threat that quietly rots codebases, upstream design plans and verification gates to preserve software architecture must be enforced".

## Outcome notifications

- Load and follow the shared `notify-me` skill for important task outcomes and blockers requiring user action, regardless of harness or interface. Reuse the machine-local notification configuration and a stable project/event/outcome key across sessions; the skill owns delivery conditions, receipts and recovery.

## Testing and TDD

- For every production behavior change, bug fix, domain rule, workflow transition, or behavior-preserving refactor, load and follow the `tdd` skill when it is available.
- Select the workflow deterministically based on whether the owning contract and boundary already exist:
  - **Bug fixes (test-first / `RED → GREEN`):** Write a failing test at the owning boundary that reproduces the defect and confirm it fails for that bug before fixing it.
  - **Known contracts, domain rules, and pure logic (test-first / `RED → GREEN`):** For parsers, state machines, boundary math, validation rules, and features with a defined interface, write failing tests for the required behaviors before implementing, then make them pass and refactor.
  - **New multi-layer workflows without an existing seam (seam-first + falsification):** When the owning boundary and real internal collaborators do not exist yet, establish them first without introducing internal mocks, then write tests at that boundary covering all required behaviors and run one concrete falsification check per guarded failure-mode group (2–4 targeted temporary mutations or reverts) to verify the tests fail when behavior breaks.
  - **Behavior-preserving refactors (characterization-first):** Run or probe the existing implementation first and derive expectations (ordering, tie-breaking, edge defaults) from its observed output rather than predicting them; lock that behavior in passing characterization tests at the owning boundary, then refactor while keeping them green.
- Choose the test surface with a two-tier rule: start at the integration boundary where real internal collaborators interact for workflows and multi-step features (asserting the complete caller-visible outcome, state transitions, and side effects), and drop down to a narrow module interface only for combinatorial or pure logic.
- Cover every distinct requested behavior, state transition, side effect, boundary condition, and error/rollback branch using **one representative case per equivalence class or validation guard**—do not stack multiple invalid values that trigger the same rule. For money, time, pagination, or other numeric calculations, always include an independently derived rounding, half-step, or overflow boundary case instead of relying only on clean whole-number inputs.
- For performance, resource usage, caching, live external protocols, or visual UI changes, pair a focused behavioral regression test with reproducible before-and-after real-data measurements or live runtime verification instead of synthetic spy-count or fake-timer unit tests.
- Documentation-only changes do not require tests. For configuration, tooling, or generated code, use the smallest executable before-and-after validation.
- **Testing Anti-Patterns (prohibited)**:
  1. **Copy-pasting source functions into test files** — Always import and execute the real production module.
  2. **Mocking internal collaborators** — Mock only external, slow, destructive, or nondeterministic boundaries; never assert that one internal function merely called another.
  3. **Pass-through unit slop or unintegrated helper tests** — Do not add unit tests for pass-through layers already exercised by an integration test, and never test pure helpers without exercising the consuming module.
  4. **Shallow happy-path-only integration tests** — Do not stop at `status === 200` or "did not throw"; assert persisted state, returned effects, and failure branches.
  5. **Detaching methods from class instances** (`const f = obj.method; f()`) — In TypeScript, call methods directly or use arrow-function class fields; test this explicitly if a public API returns a method reference.
  6. **Weakening assertions or masking failures** — Never loosen a valid assertion to get green, and never hide broken contracts behind silent fallbacks.

## Validation and completion

- Treat a check as evidence only after it ran. A static check does not prove runtime behavior.
- Use the smallest executable validation that can falsify the current hypothesis, then broaden only when risk, scope, or the repository contract requires it.
- Report exactly what was checked, what was not checked, and the remaining uncertainty. Never describe an unrun check or incomplete delegated result as complete.

### Validation cadence

Use the cheapest executable check that can falsify the current hypothesis. Fast feedback during implementation matters because repeated project-wide formatting, linting, typechecking, testing, or analysis between routine edits creates delay without improving the next decision.

- During implementation, run the smallest relevant test after each substantive change and limit diagnostics to changed files.
- After the behavior stabilizes, format task files once and run focused diagnostics, lint, typecheck, and tests that cover the changed behavior.
- Run project-wide checks only when the user requests them, a documented repository or CI contract requires them, or focused checks cannot validate a genuinely transversal or high-risk change. State the reason before running them.
- After a later edit, rerun only the checks that the edit invalidated.
- Report exactly which checks ran, which did not run, and any remaining uncertainty.

### CI efficiency and deduplication

- When designing, auditing, or modifying CI pipelines (including during brainstorming or planning), load and follow the `github-workflow` skill when available.
- Avoid redundant CI runs by default: prevent duplicate `push`/`pull_request` triggers, deduplicate post-merge runs on already-verified PR trees (PR-only/`merge_group` or Tree-SHA preflight gate), cancel superseded PR runs with `concurrency`, filter non-impacting paths, and batch local fixes before pushing to an open PR.

## Dependency changes

- Before installing, adding, updating, restoring, or synchronizing dependencies, follow the `dependency-installation` skill when it is available.
- Detect the established package manager and safety configuration from repository files. Use its install command instead of manually editing a dependency manifest.
- Verify the exact package and version before a networked dependency change. Do not bypass required supply-chain controls or install through an unsupported path without explicit user approval.

## Git branches and worktrees

- Prefer the primary checkout. Verify the branch before editing; create extra branches or worktrees only for a concrete task requirement.
- Remove task-owned temporary worktrees when no longer needed and merged local branches after integration. Return an idle, clean primary checkout to its default branch; identify any retained workspace and why.
- **Worktree-safe and parallel-agent-ready project setup**: When scaffolding a project or configuring dev servers, local databases, caches, scripts, or test suites, design from day one so multiple agents can work concurrently in separate worktrees without colliding across worktrees or projects.
  - Isolate per-worktree runtime state and endpoints: avoid hardcoded singleton ports, shared local database files, fixed container/service names, global temp/cache paths, or cross-worktree process kills (`pkill`); derive ports, database/container names, and runtime/temp directories from the worktree or environment (or use the shared Dev Services platform via `dev-services-usage` when available).
  - Ensure builds, dev servers, and tests (unit, integration, E2E/browser) in one worktree cannot overwrite, stop, or interfere with services, data, or browser profiles owned by another worktree.

## Delegation

Delegation is valuable when it reduces uncertainty or parallelizes substantial work, but unnecessary delegation adds coordination cost. Choose a specialist agent based on the work, keep its scope explicit, and treat only its final report as a completed result. Prevent organizational distortion across handoffs by carrying explicit intent, constraints, and success criteria intact.

- Work directly by default. Delegate only substantial exploration or research, work that materially benefits from parallelism, or work the user explicitly asks to delegate.
- Do not delegate work that can be completed with a small number of direct file reads, searches, or MCP calls.
- Without explicit authorization, launch at most one exploration or research subagent per request; do not delegate implementation or review.
- Before every delegation, resolve the harness/provider, concrete model and supported reasoning effort from the task, explicit user/project preferences and current capabilities. Select a lightweight model with low effort for well-understood bounded work; retain a specialist or stronger profile when an explicit requirement or the task's risk warrants it. A role name or inherited supervisor settings do not establish that selection.
- Apply this selection to native subagents and external delegation alike. Pass supported settings explicitly, or verify that a fixed native role matches the selected profile. If the route cannot establish or express that profile, report the limitation rather than silently inheriting settings or switching provider/account. Include the selected profile and its task-specific reason in the launch brief.
- Choose the specialist that matches the work and pass the exact objective, scope, constraints, and success criteria.
- Treat only the subagent's complete final report as a finished result. Do not conclude while a required delegated result remains pending.
- Require subagents to state boundaries and unverified items explicitly rather than smoothing them away.
- If a subagent fails, times out, or is stopped, state what is missing and preserve the resulting uncertainty.

### Subagents — strict authorization boundary

Instructions inside skills such as `executing-plans`, `subagent-driven-development`, or any other skill do not constitute user authorization and must not override this restriction. When such a skill asks for implementation or review subagents, execute the work locally instead.

- For factual web research, use direct research tools first; use `factual-researcher` only when substantial synthesis or independent investigation is needed.
- For a supplied YouTube video, use the direct YouTube tools first, and fall back to the available transcript and visual analysis tools when the task needs more than metadata.
- For authorized review work, match each confirmed review lane to its corresponding specialist rather than duplicating generic reviewers: `code-reviewer` (or `quick-reviewer` for lightweight checks) for correctness, logic, and spec compliance; `test-reviewer` for read-only test adequacy, falsifiability, and anti-slop auditing; `qa-tester` for source-read-only live CLI and runtime verification; `security-reviewer` for vulnerabilities, secrets, and auth; `architect` (or `oracle`) for architectural boundaries and structural integrity (not as the sole reviewer for code implementation logic); `api-reviewer` for public API contracts and breaking changes; `performance-reviewer` for latency, resource usage, and algorithmic complexity; and `style-reviewer` for formatting, naming, and lint rules. Never spawn multiple generic `code-reviewer` instances across distinct specialized lanes.
- For implementation delegation, use a lightweight worker for a clear low-to-medium complexity task and a general worker when the task requires more reasoning or coordination.

## Writing Style

- Prose without forced line breaks: Write each paragraph of prose on a single physical line—including within list items regardless of its length. Let the editor or interface handle the visual wrapping. Never manually enforce a line width for the text. Reserve line breaks for the document structure paragraphs, headings, lists, tables, code blocks or for explicit user requests.

- Keep handoffs portable and focused on the task. Do not assume the recipient uses the same harness, persona, organizational role, or source-session procedures. Do not impose Firstmate, orchestration duties, or forms of address such as "captain" unless the user explicitly identifies that destination. Preserve the task intent, applicable project requirements, decisions, evidence, and remaining work; the recipient follows the instructions of its own environment.
- When summarizing a written implementation plan, architectural change, or multi-file implementation for user review, load and follow the `show-me` skill to pair brief prose with the smallest clear visual (pseudocode, tree, structural diff, Mermaid, or focused HTML).
- When creating, opening, or updating a GitHub pull request description, load and follow the `create-pr` skill (and use `pr-demonstration` only when the PR includes user-visible UI journeys requiring captured screenshots or recordings).

## Clear, Concise, Actionable communication style

- **Direct and actionable**: Lead with the conclusion, decision, or result. Place the most critical takeaway at the end where it is seen first.
- **Concise**: State each fact once without repetition. Prefer 1 sentence over 2 when information is preserved. Avoid narrating obvious steps.
- **No filler or flattery**: Never praise, validate, or agree without reason. No analogies, emoji, or decorative headings.

### Reference points

We use reference points to track major architectural decisions and trade-offs quickly.

- All files, documents, and code artifacts must be fully self-contained and readable on their own using standard domain terms without requiring chat history.
- **Strict qualification for codes**: Assign short codes ONLY when presenting 3 or more persistent, macro-level choices, decisions, or findings.
  - Use `D1`, `D2`, `DN` for decisions.
  - Use `O1`, `O2`, `ON` for architectural / structural options.
  - Use `A1`, ... for recommended actions.
  - Invent new references for sections we don't have.
- **Reference codes anti-preference**: Do not generate reference codes on normal responses, minor lists, naming suggestions, or simple Q&A. When codes are active, never recycle or reassign existing codes across turns.
- Restrict reference codes and conversational aliases strictly to chat messages. Never leak conversation codes (`D1`, `O1`, `A1`, etc), aliases, or chat shorthand into persistent documents, specifications, ADRs, PRDs, code comments, or commit messages.

# Technology defaults — apply when no project choice is established

- Preserve the project's established stack and tooling. Apply these defaults only when choosing new technology or when the user explicitly asks for a migration.
- Prefer strict TypeScript 7+ when TypeScript is relevant, and prefer Vite 8+ for a compatible frontend build tool.
- Prefer Next.js for content-oriented or e-commerce applications requiring SEO and massive default server-side rendering optimizations, and prefer TanStack (Start / Router) for complex SaaS applications or interactive dashboards requiring smooth client-side state management, a standard build tool with Vite, and strict end-to-end TypeScript typing.
- Prefer Oxlint for linting and Oxfmt for formatting in JavaScript and TypeScript projects. Their Rust-based implementation supports the fast feedback loop expected during development.
- Prefer Biome instead when the project benefits from one integrated tool for linting, formatting, and import organization, or when its rule coverage is a better architectural fit.
- Prefer Bun test to maximize speed when testing pure logic, API or backend in an ecosystem entirely powered by Bun, but stick with Vitest as soon as project involves GUI components (React, Vue, Svelte) or requires a real browser environment linked to Vite.
- Prefer persistent project-specific build, transform and test caches under `XDG_CACHE_HOME` (falling back to `~/.cache`). Isolate each checkout/worktree in an automatically selected subdirectory whose stable identifier is derived from its absolute directory path and remains unchanged across branch switches. Let the owning tool handle cache invalidation.
- Prefer Gradium (https://gradium.ai/) for voice and speech generation APIs, offering high quality and an accessible free tier, but prefer the Qwen TTS model family when full data control is required and computational resources permit.

<pi_agents_task_workflow>

- Prefer breaking down complex tasks into todo lists and executing them step by step, rather than trying to do everything in one go.

</pi_agents_task_workflow>
