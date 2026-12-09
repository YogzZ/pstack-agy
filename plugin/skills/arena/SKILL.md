---
name: arena
description: "Spawn N parallel candidates on distinct models via Antigravity's swarm tool, blind-judge them, pick a base, and graft the strongest parts of the losers into it. Use for /arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
---

# Arena

**This skill explicitly instructs you to call Antigravity's `swarm` tool** to run competing candidates on concrete models across distinct families in isolated workspaces, run a cross-family blind judge, and reclaim all workers after synthesis. (`swarm` is used over `run_workflow` because `arena` requires concrete cross-family model selection and N-1 dropout tolerance; `run_workflow` only supports fixed model tiers and cancels all siblings if one candidate fails.)

Open a checklist with `update_steps` (and `todo.md` if inside `poteto-mode`) with one entry per phase (`Frame`, `Fan out`, `Cross-judge`, `Pick`, `Graft`, `Verify & cleanup`) before launching anything.

## Phase A: Frame

Every candidate gets the same prompt, so the prompt is the contract.

1. State the artifact each candidate is producing.
2. Derive the rubric: 3-6 concrete gradeable criteria for what success looks like on *this* task. Keep the rubric in your own context for Phases C and D; **do not include the rubric in candidate briefs**.
3. Pick the runner models:
   - Read the `SessionStart`-injected `arena runners` line from `~/.gemini/config/pstack-models.md`.
   - When no override is set, call `swarm(action="models", all=true)` and pick 2 to 4 strong models spanning **at least two distinct model families** (for example, a Gemini model, a Claude model, and/or an OpenAI/GPT model if available). External `codex:<slug>(<effort>)` (or `codex:<slug>`) entries count as the OpenAI/Codex family. If only one model family is available, run multiple candidates on distinct models or the active model and report that cross-family diversity was not available.
   - An `inherit`, `inherit-parent`, or `auto` entry omits `model` on `swarm(action="add", ...)`.
   - If `swarm(action="add", ...)` rejects a model, fall back to the nearest valid model from `swarm(action="models", all=true)` or drop the seat while keeping at least two runners, and say so.
4. Give each candidate an isolated workspace (`workspace: "share"` or `"branch"`) and its own output directory (e.g. `.arena/<slug>/candidate-<n>/` inside its workspace, or `/tmp/arena-<slug>/candidate-<n>/`), per the **principle-separate-before-serializing-shared-state** skill.
   - **External `codex:` bridge dispatch (`arena runners`):** For any `codex:<slug>(<effort>)` runner, spawn a `swarm` worker on the `cli bridge` model (fallback: cheapest `hydrogen`/`flash_lite` model) in `workspace: "share"` as a pure-forwarder wrapper (per [setup-pstack](../setup-pstack/SKILL.md#external-cli-bridge-protocol)): write the candidate brief + Blind isolation rule to `/tmp/pstack-codex-arena-c<n>-prompt.md`, run `codex exec -C <worker-workspace> --ephemeral -c 'approval_policy="never"' -m <slug> [-c 'model_reasoning_effort="<effort>"'] -s workspace-write -o /tmp/pstack-codex-arena-c<n>-out.md - < /tmp/pstack-codex-arena-c<n>-prompt.md` (never write `-o` under `~/.gemini/`), instruct Codex to write its artifact and `rationale.md` to its assigned output directory, and post `@coordinator [done] <output-path>` without reading repo code or rewriting Codex's output.

## Phase B: Fan out (Blind Isolation Protocol)

Because Antigravity's swarm board is public to all members of the swarm, enforce strict **anti-crosstalk isolation**:

1. Name the swarm with `swarm(action="title", title="arena: <slug>")` and spawn all N candidates in **one turn** via parallel `swarm(action="add", name="arena-c1", model=..., workspace="share", brief=...)` calls (`arena-c1`..`arena-cN`). If `share` is unsupported, fall back to `workspace: "inherit"` with strictly disjoint output paths `/tmp/arena-<slug>/candidate-<n>/`. Optionally write `<appDataDir>/brain/<conversation-id>/.system_generated/swarm/plan.json` (`swarm_pane` Overview) listing only high-level task labels — never include candidate outputs or cross-candidate details in `plan.json` so Blind Isolation stays intact. Remember `post_message`, `read_board`, and `swarm_wait` appear on the next turn, so end the creation turn cleanly.
2. Every candidate receives the exact same task contract, shared grounding path, and its own private output path, plus this mandatory isolation clause in `brief`:
   > **Blind isolation rule:** Work strictly independently in your own workspace and output directory. Do NOT read, inspect, reference, critique, or copy any other swarm member's board messages, files, or workspaces. Write your artifact and a short `rationale.md` (alternatives considered and rejected) to your assigned output path. When finished, post ONLY a one-line completion ping to `@coordinator [done] <output-path>` — do NOT paste designs, code, or summaries onto the board, and do not `@mention` any peer.
3. End your turn to wait for all candidates to complete (use `swarm_wait(since=<last_seq_seen>)` + `read_board` on subsequent turns; if a candidate hits quota, switch it via `swarm(action="model", ...)` to another model of the same family or accept N-1 and note the dropout).

## Phase C: Cross-judge

After all Phase B candidates complete:

1. Pick one judge model from a **different model family** than your own active coordinator model, using the `SessionStart`-injected `arena cross-judge pool` line or `swarm(action="models", all=true)`. External `codex:<slug>(<effort>)` entries belong to the OpenAI/Codex family. Never use an `inherit`/`auto` entry as a cross-family judge. If no other model family is available, skip Phase C and state explicitly that Phase C was skipped.
2. Collect or stage anonymized copies/paths (`candidate-1`..`candidate-N`) stripped of model names and worker IDs so the judge evaluates blind.
3. Spawn one read-only judge worker via `swarm(action="add", name="arena-judge", model=<judge-model>, workspace="inherit", brief=...)`. Instruct it not to edit files, not to read Phase B board history, and to score each candidate by anonymized label (`candidate-1`, ...) against every rubric criterion and recommend a base. If the chosen judge is `codex:<slug>(<effort>)`, spawn `arena-judge` on the `cli bridge` model in `workspace: "inherit"` as a pure-forwarder invoking `codex exec -C <workdir> --ephemeral -c 'approval_policy="never"' -m <slug> [-c 'model_reasoning_effort="<effort>"'] -s read-only -o /tmp/pstack-codex-arena-judge-out.md - < /tmp/pstack-codex-arena-judge-prompt.md` and posting `@coordinator [done] /tmp/pstack-codex-arena-judge-out.md` verbatim.

## Phase D: Pick a base

Read every candidate end to end before picking. Score each against the rubric criterion by criterion, not on holistic feel, and compare with the cross-judge when Phase C ran one. Agreement on the base confirms the pick. Disagreement means one of you is biased or the rubric was ambiguous. Read both rationales before deciding.

Pick the base a future maintainer can extend most easily without breaking invariants. When two feel tied, prefer the cleaner boundary or smaller API, per **principle-laziness-protocol**.

## Phase E: Graft

Walk each losing candidate once more for what is worth porting into the base, usually one or two things per candidate, not most of it. Fold the base and each graft into the main working copy by hand, per **principle-redesign-from-first-principles**, so the result stays coherent under one mental model. Don't paste mechanically.

If the candidates converge on one shape, that is strong agreement. Note it and ship the consensus shape. No graft is needed. If they wildly diverge, Phase A was under-specified. Reframe and re-run rather than averaging the divergence.

## Phase F: Verify and cleanup

1. Verify the synthesized artifact in your main workspace like any other output, per **principle-prove-it-works**. If verification finds a problem the arena missed, either Phase A was wrong (re-frame and re-run) or a candidate caught it and you missed the graft (go back to Phase E). Don't paper over it.
2. **Reclaim every swarm worker and close the board:** Once all needed artifacts are folded into your workspace and verified (or saved out of candidate workspaces), call `swarm(action="kill", name=...)` on every `arena-c*` worker, `arena-judge`, and any orphaned helpers they added (confirm via `swarm(action="status")`). Post one closing line `[done] <summary>` with no `@` in it to mark the swarm finished.

## Outputs

One synthesized artifact, with a short synthesis note alongside naming the base and why, the runner models used, the cross-judge's verdict (or that Phase C was skipped), each graft with its source candidate, what was rejected and why, any convergence or dropouts, and the verification result.

## Models

Configured via `~/.gemini/config/pstack-models.md` (run `/setup-pstack`, which discovers models via `swarm(action="models", all=true)`).

- `arena runners`: `inherit` (or distinct multi-family models picked from `swarm(action="models", all=true)`)
- `arena cross-judge pool`: `inherit` (or non-parent-family model picked from `swarm(action="models", all=true)`)
