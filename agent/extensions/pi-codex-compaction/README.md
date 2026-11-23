# pi-codex-compaction

This local extension starts from `@ogulcancelik/pi-codex-compaction` v0.1.4 (MIT, Can Celik).
It uses the Pi 1.5 session projection API and public Responses serializers.
The original fork history is preserved at `https://github.com/abdwhb-png/pi-codex-compaction`.

> [!WARNING]
> This extension is under active development. Its behavior and configuration may change.

OpenAI Codex native remote compaction integrated into Pi's existing compaction lifecycle.

## Automatic compaction ownership

Pi checks for threshold compaction between tool execution and the next assistant response. Pi owns the threshold, overflow recovery, cancellation, and continuation; this extension supplies Codex's remote checkpoint through `session_before_compact`. There is no separate extension threshold, agent interruption, or synthetic user continuation message. This preserves active workflows such as `pi-goal-x`, which treats an agent abort as a user pause.

## Why compaction uses Pi's lifecycle

The published extension previously compacted only the provider payload and stored the checkpoint as a custom session entry. OpenAI received shorter context, but Pi had no real compaction boundary and kept processing and rendering the full transcript. In large live sessions this drove Pi to roughly 95–135% CPU; creating a real Pi compaction boundary reduced it to roughly 6–10%. This version stores the native checkpoint in Pi's compaction entry so Pi stops rebuilding and rendering the old transcript too.

## How it works

When the active model uses `openai-codex/openai-codex-responses`, the extension intercepts Pi's manual, threshold, and overflow compaction events. It sends the finalized Responses history to the normal Codex endpoint with a trailing `compaction_trigger`, stores the returned opaque `compaction` item inside Pi's real compaction entry, and lets Pi rebuild the active transcript from that boundary.

During a tool-driven run, Pi checks its threshold before the next assistant request and continues the existing run after compaction. A completed assistant response remains completed; this extension does not start another turn. Autonomous workflow extensions retain ownership of any subsequent continuation.

Pi requires compaction events to store a summary string, so they receive a short local checkpoint marker. The marker is filtered from provider context and is never sent to OpenAI. Overflow recovery remains owned by Pi.

In interactive mode, each native compaction adds `OpenAI compaction running…` and completion or failure markers to the chat transcript. These durable TUI entries are never included in model context.

## Loading

Pi discovers this extension from `~/.pi/agent/extensions/pi-codex-compaction/index.ts`.

## Behavior

Native compaction activates only for `openai-codex`. Other providers never receive the opaque checkpoint or the local marker; after a provider switch they can see only Pi messages that remain outside the native checkpoint. The extension performs no text-summary model call.

Native checkpoints are persisted in `CompactionEntry.details`. Resume, forks, tree navigation, and repeated compaction derive state from the newest checkpoint on the active branch. The request advertises Codex's `remote_compaction_v2` feature on compaction and follow-up calls.

Compaction is fail-closed. If a native request fails, Pi's compaction is cancelled and the previous history remains intact. The extension never silently falls back to Pi text summarization. If a persisted native checkpoint is malformed or belongs to another Codex model, the next request is aborted rather than sending Pi's local marker to OpenAI.

## Configuration

Configure automatic compaction in Pi's `~/.pi/agent/settings.json` or project-local `.pi/settings.json`, using the existing `compaction` settings:

```json
{
  "compaction": {
    "enabled": true,
    "reserveTokens": 16384
  }
}
```

Pi compacts when estimated context tokens exceed `contextWindow - reserveTokens`. Set `reserveTokens` to the desired headroom; for a model with a 100,000-token context window, a 10,000-token reserve triggers above 90,000 tokens. Use `compaction.modelOverrides["provider/model-id"].reserveTokens` for model-specific headroom without changing other models. Setting `compaction.enabled` to `false` disables automatic compaction; `/compact` remains available.

The former `autoCompact` and `thresholdRatio` options in global or project `config/pi-codex-compaction.json` are retired and no longer read. Move any intended threshold or enable/disable preference to Pi's settings; existing files are not deleted or rewritten. Without explicit native settings, Pi's defaults apply. Reload the extension with `/reload` to remove old handlers from an open session; restart Pi after editing its settings file.

## Data handling

The current conversation is sent to the ChatGPT Codex Responses endpoint. OpenAI returns an opaque `encrypted_content` value, which is stored in the local Pi session JSONL and replayed to OpenAI on compatible subsequent requests.

## Limitations

Native checkpoints are model-specific. Switch back to the model that created the checkpoint before continuing. Provider switching is not a portability path because no textual summary is generated.

Pi does not expose a finalized provider payload during `session_before_compact`. The extension uses Pi's public Codex-compatible Responses conversion and combines it with the latest observed request shape to construct the compaction request. Extensions loaded later that independently rewrite provider payloads can therefore create order-dependent behavior.

This integration requires the installed Pi runtime's native compaction check between tool turns. It does not emulate that lifecycle on older runtimes.

## Tool declarations and existing checkpoints

Checkpoint replay restores the projected system state and subsequent messages through Pi's public Responses serializer. This preserves incremental tool declarations, removals, grammar tools and system instruction updates. Compaction requests derive top-level tools from the same transcript transport rules; they do not turn every registered tool into a new function schema. Older custom-entry checkpoints remain readable.

After updating this extension, use `/reload` in an existing session, retain the model that created its checkpoint, and invoke `/check-tools read package.json` for a read-only availability check. No new compaction or session-file rewrite is required. `/context` can inspect the resulting request catalog. The observation is local evidence of request schemas, not proof that a provider accepted them.

Historical snapshots may contain `@group` configuration placeholders. Replay excludes these non-executable aliases from tool additions and removals, without changing the stored session. Other concrete tool names that violate Codex's name syntax fail explicitly rather than being silently removed. Tool-group placeholders now have hidden exposure so later activation requests cannot declare them as model tools.

## Validation

From `agent/`, run `bun test --isolate extensions/pi-codex-compaction/`. The `checkpoint-transport.test.ts` regression loads only this extension through the Pi test harness and captures the serialized Codex HTTP request with a fake fetch. It checks checkpoint replay, grammar tools, historical aliases, and tool changes after a role switch without other extensions or network calls. Multi-extension request-hook compatibility is covered separately under `extensions/__tests__/integration/`.

Run `bun test --isolate extensions/__tests__/integration/codex-compaction-lifecycle.integration.test.ts` for the real Pi tool loop, threshold and manual compaction, disabled automatic compaction, remote failure, and user interruption. Add `PI_GOAL_INTEGRATION=1` to exercise the installed `pi-goal-x` package's declared public entrypoint as well. The optional check requires that package under the managed npm root, uses temporary goal/configuration state, and checks that compaction leaves the goal active while an explicit pause still works. All model responses and remote checkpoint responses are offline fixtures; these tests do not verify live OpenAI connectivity.
