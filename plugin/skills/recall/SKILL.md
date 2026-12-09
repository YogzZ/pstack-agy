---
name: recall
description: "Reconstruct your recent working context from your own chat history, live state, and the shared record (user reports, prior fixes, incidents), then hand back a tight current-state brief. Use for 'recall my work on X', 'catch me up', 'what have I been working on', 'where did I leave off', before starting or resuming work, and before telling the user that something was never recorded."
---

# Recall

**Before you start or resume work, you rebuild the user's recent working context and hand back a tight capsule of where things stand now and what to do next.**

Keep it tight and on-topic. Read only what the in-scope threads need, then stop.

Your context lives in two records. Your own chat history holds what you did and decided. The shared record holds everything that happened around the same code under other names: the symptoms users keep reporting, the fixes that shipped and got reverted, the errors still firing in prod. That second record lives in source control, the issue tracker, chat and issue channels, long-form docs, and error tracking. A feature with a long bug tail keeps most of its story there, so don't reconstruct it from your transcripts alone.

Antigravity transcripts live under `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (typically `~/.gemini/antigravity/brain/`, `~/.gemini/antigravity-cli/brain/`, or `~/.gemini/antigravity-ide/brain/`). Start with compact `transcript.jsonl`, and inspect specific lines in `transcript_full.jsonl` only when `truncated_fields` is present.

1. Classify, then route. One specific prior chat to resume is the `session-pickup` playbook, not this. Turning habits into a durable skill is `automate-me`. A human-readable summary of your work is a different task. Recall loads working context across recent chats before you act. If the user already gave you a full state capsule (paths, branch, the change), use it and skip the mining.
2. Lock the scope before searching. Pin the window ("recent" is a real range, default the last 7 days), the topic if named, and the workspace (default the active one — filter transcripts to the active workspace and never read unrelated project chats without being asked). State the scope back. Never quietly turn "all" into "recent N".
3. Locate and fan out across your chat history. First query Antigravity's local `ConversationService/ListConversations` HTTP+JSON endpoint to list top-level conversations scoped to this workspace (`id`, `annotations.title`, `state.summary`, `state.runState`, `state.updateTime`):

   ```bash
   curl -sS -X POST "http://$ANTIGRAVITY_LS_ADDRESS/product.v1.ConversationService/ListConversations" \
     -H "Content-Type: application/json" -H "Connect-Protocol-Version: 1" \
     -H "x-antigravity-csrf-token: $ANTIGRAVITY_CSRF_TOKEN" \
     -d '{"projectId": "'"$ANTIGRAVITY_PROJECT_ID"'", "parentConversationId": "", "includeArchived": false, "pageSize": 50}'
   ```

   Use those titles, summaries, and IDs to filter to relevant conversations in the time window before opening any `transcript.jsonl` (omit `projectId` only if `$ANTIGRAVITY_PROJECT_ID` is empty; fall back to a disk `ls -t` scan if `ANTIGRAVITY_LS_ADDRESS` is unset or localhost is blocked by the sandbox). For more than a couple of matching conversations, dispatch parallel read-only workers via the **fanout** skill (`swarm`, `workspace: "inherit"`, instructed not to edit files) or parallel `invoke_subagent(TypeName="self")` read-only helpers, each taking a slice of matching conversation IDs. Tell every worker to order candidates by modification time (`updateTime` or `ls -t`) and never by UUID name, grep the topic first and read only matching conversations and relevant regions, and skip the current conversation plus obvious noise (subagent, eval, and test chats). Each returns the same schema, one block per conversation: topic, the user's goal, decisions, open threads, struggles and corrections, and artifacts (PRs, tickets, branches), each citing the conversation ID. For one or two chats, skip the fan-out and read directly. The raw transcripts stay in the workers. The main thread gets only their findings. Reclaim any `swarm` workers with `swarm(action="kill", ...)` once aggregated.
4. Sweep the shared record whenever the topic names a feature, file, subsystem, area, or bug. This is the default, not a judgment call, and "my work on X" does not exempt it. Spawn one read-only investigator per source via `invoke_subagent(TypeName="self")` (explicitly instructed not to write files) so each has full read/MCP tool access — do **not** dispatch MCP-dependent sweeps to `swarm` workers, because Antigravity `swarm` workers do not have access to MCP servers — and ask each "what's the current state, what's been tried and didn't hold, and what are users still reporting". Run them in parallel with the chat-history mining. Null results are findings. Skip an unavailable MCP and say so. Fold what comes back into the brief. Also sweep every location the project's standing rules name for queued or recorded items (a memory directory, a decisions log, a `.planning/` tree, a project `AGENTS.md` / `GEMINI.md` pointer) before you report anything as never recorded. A search that skips a place the project's rules name is not exhausted. Skip this step only for pure activity recall with no named target ("what did I do this week"), where your own history and live state are the entire answer.
5. For claims about human rulings, find the person's original attributable words when the exact scope matters. Keep a source pointer, the speaker, and enough of the original wording to establish scope, and label an agent's summary or interpretation as such. A paraphrase alone cannot set the scope. If the original is unavailable, say so and leave the scope uncertain. Copies of one interpretation in several notes are one evidence chain, not independent decisions.
6. Verify against live state. Take the PRs, branches, and tickets that the mining and the sweep surfaced and check them with `git` and `gh` via `run_command`. When the answer hinges on what an agent actually did (the tools it ran, files it read, errors it hit), read the full transcript (`transcript_full.jsonl` for truncated lines), not just a trimmed summary.
7. Write the brief to the contract below. Group by thread. Stay on the named topic.

## Output contract

Lead with the capsule, then the thread status, then the problems, then the next move. Deeper detail goes below or gets cut.

- **Capsule.** At most 5 bullets. What this work is and where it stands overall.
- **Threads.** One line each, prefixed with exactly one status tag: `[merged #N]`, `[open PR #N]`, `[in flight <branch>]`, `[verified, uncommitted]`, `[reverted #N]`, or `[planned, not started]`. A thread with no tag is not done yet, so tag it.
- **Problems.** At most 5, the recurring ones. Include the symptoms users keep reporting and any fix that shipped and was reverted, so the next attempt starts where the last one failed.
- **Next move.** The single most useful next action, concrete.

An adjacent feature or ticket stays out unless it blocks this one. When the capsule and thread lines outgrow a screen, cut detail before you cut threads. Write the brief through the **unslop** skill, cite chat findings by conversation ID and shared-record findings by their source (PR #, ticket ID, chat permalink, error-tracker issue), and sanitize private context before any public output.

**Reply:** the brief, to the contract above.
