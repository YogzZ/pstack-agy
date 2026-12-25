---
name: fanout
description: "Fan out N parallel workers over Antigravity's native swarm tool (or run_workflow for homogeneous structured sweeps), drain them, reclaim workers, and return one consolidated report. Use for /fanout, 'fanout this', parallel coverage, slice sweeps, races, gauntlets, and parallel exploration."
---

# Fanout

A structured fan-out and race protocol built on Antigravity's native `swarm` tool, with `run_workflow` as the structured batch option for large same-model schema sweeps. **This skill explicitly instructs you to call the `swarm` tool** to spawn, coordinate, and clean up workers.

## Start

Open a checklist with `update_steps` (and `todo.md` if inside `poteto-mode`) with one entry per phase before launching anything:

1. Frame
2. Fan out
3. Aggregate and cleanup
4. Report

## Phase A: Frame

1. State the done predicate and the artifact or report the fanout must return.
2. Choose the engine and shape:
   - **Default (`swarm`):** Use for slice builds (`2–5` balanced vertical slices; fall back to `1` worker on `workspace: "inherit"` if the task is actually coupled), model races (distinct models via `swarm(action="models", all=true)`), dropout-tolerant gauntlets (N-1 continues if one worker fails), or multi-round interactive sweeps where warm `waiting` workers pick up queued slices.
     - Sharded slices: `swarm(action="add", name=<role>, tasks=[...], brief=...)` spawns `<role>-1`..`<role>-<k>` (`@<role>` and `kill{name:"<role>"}` address the whole group).
     - Homogeneous race: `swarm(action="add", name=<role>, n=N, brief=...)`.
     - Model race / mixed shape: parallel `swarm(action="add", name=<arm>, model=<model>, brief=...)` calls.
     - Warm-context fork: pass `fork: "<member>"` (or `"coordinator"`) to `swarm(action="add", ...)` when splitting an investigation or replacing a killed worker that needs prior reads.
     - Channels (8+ workers or multi-area sweeps): when `swarm` exposes the `channel` action, isolate area work with `swarm(action="channel", op="create"|"subscribe"|"archive")` and `@#channel` asks, keeping `main` for cross-area coordination.
     - For any race or mixed shape, declare `first pass`, `rank all`, or `best-of` before spawning.
   - **Structured batch (`run_workflow`):** When fanning out over many independent read-only/audit items (e.g., 6+ files, packages, or PRs) on one model tier (`inherit`, `flash_lite`, `flash`, `pro`) and you want **structural agent isolation** + strict JSON `schema` outputs without managing a board, read Antigravity's built-in `run-workflow` skill and run `parallel(items, ...)` in a Python workflow script instead. It also supports stateful multi-turn `agent()` calls (`a = agent(...)`; `await a(prompt, schema)`), `with_budget(..., max_tokens=..., max_agents=..., max_seconds=...)` and `tokens_used()` (raising `BudgetExceeded`; pass a callable so created agents bind to the scope), `await trajectory(...)` for reading earlier conversation steps, and `call_tool` + `WaitMsBeforeAsync` for fast synchronous tool fan-outs. Remember `run_workflow`'s `parallel` is fail-fast (one failure cancels siblings), so keep dropout-tolerant or multi-model jobs on `swarm`.
3. Pick the worker model from the `SessionStart`-injected `fanout workers` line (from `~/.gemini/config/pstack-models.md`). Omit `model` for `inherit`, `inherit-parent`, or `auto`. For a model race, call `swarm(action="models", all=true)` to check models, live `quota_remaining`, `quota_resets`, and `quota_note` (AI credits), and name each arm's model up front. If any member hits quota mid-run, switch it in place with `swarm(action="model", name, model)` (any member can self-switch) rather than killing and re-adding it. Remember `swarm` workers have core tools *minus subagents, direct messaging, plugins, and MCP servers* — keep MCP-dependent sweeps on the coordinator or `invoke_subagent(TypeName="self")`.
4. Choose workspace isolation:
   - Writing workers on overlapping locked builds/VCS (`cargo`, `bazel`, `git`) or coupled directories: `workspace: "share"` (or `"branch"` for an isolated clone). If `share` fails or is unsupported, fall back immediately to `inherit` on strictly disjoint files without retrying `share`.
   - Read-only / verification workers or strictly disjoint-file authors: `workspace: "inherit"` (tell read-only workers not to write files).
   - When workers verify or measure commits, each brief names the exact SHAs and measurement method (sample count, sample unit, order).

## Phase B: Fan out (`swarm` path)

1. Name the swarm with `swarm(action="title", title=...)` (and for multi-worker swarms, optionally write `<appDataDir>/brain/<conversation-id>/.system_generated/swarm/plan.json` per Antigravity's `swarm_pane` skill so the Swarm Overview renders cleanly; `plan.json` replaces `narrator`, so do not add a `narrator` worker unless asked). End the creation-turn reply with the exact `open_board` line returned by `add`/`status` when non-empty.
2. Spawn all N workers in **one turn** via `swarm(action="add", ...)`. Remember `post_message`, `read_board`, and `swarm_wait` appear on the turn *after* the first `add`, so end your creation turn without polling — workers wake you via `@coordinator [done]`.
3. Keep every brief tight and self-contained (start with `Read <poteto-mode-dir>/worker.md before anything else.` inside `poteto-mode`): exact owned/off-limits paths, exact slice or race arm, verification command, and stop bar (`@coordinator [done] <PASS|ISSUES|BLOCKED> <evidence>`). Do not paste raw files or `<swarm_worker>` boilerplate.
4. **Anti-crosstalk for races:** Antigravity's swarm board is visible to all members. For any race or independent-verification fanout, instruct workers in `brief` **not to read, rely on, or echo other workers' board messages**, and to write verbose outputs to their own workspace/output path while posting only a concise completion ping to `@coordinator`.
5. On follow-up turns, use `swarm_wait(since=<last_seq_seen>)` + `read_board(since=...)` (never poll `read_board`), cite earlier posts by `#seq` instead of copy-pasting, and assign queued slices to warm `waiting` workers by `@name` before spawning cold workers. If a worker drops out, proceed with N-1 and note it.

## Phase C: Aggregate and cleanup

1. Read the terminal results (citing `#seq` where helpful). Drop a result that omits the required SHAs or measurement method and rerun that slice once (on a warm `waiting` worker or fresh replacement). After a second miss, record a gap; a gap never counts as a pass.
2. For coverage, every required slice needs a result. For a race, apply the declared rule (`first pass`, `rank all`, or `best-of`). Do not paste raw worker dumps.
3. **Land before `kill`:** Integrate accepted changes from any `share`/`branch` workspace into your working copy first.
4. **Reclaim workers and close the board:** Call `swarm(action="kill", name=...)` on every worker (and any orphaned helpers workers added, checked via `swarm(action="status")`). Post one closing line `[done] <summary>` with no `@` in it to mark the swarm finished.

## Phase D: Report

Return one consolidated in-chat report with a result table, issue one-liners, gaps or dropouts, the race rule when used, and confirmation that workers were cleaned up.

## Models

Configured via `~/.gemini/config/pstack-models.md` (run `/setup-pstack`, which discovers models via `swarm(action="models", all=true)`).

- `fanout workers`: `inherit`
