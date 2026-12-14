---
name: interrogate
description: "Use for \"interrogate\", \"adversarial review\", \"multi-model review\", \"challenge this\", \"stress test this code\", \"find blind spots\", or \"tear this apart\". Adversaries on distinct models try to break a change or design via Antigravity's swarm tool, and only findings proven by a run survive."
---

# Interrogate

**This skill explicitly instructs you to call Antigravity's `swarm` tool** to dispatch independent adversarial reviewers on concrete models across distinct families in isolated workspaces and reclaim them afterward. (`swarm` is used over `run_workflow` because `interrogate` needs concrete cross-family model diversity and N-1 dropout tolerance; `run_workflow` only supports fixed model tiers and cancels siblings on any single failure.)

Adversaries try to break a change or a design. A finding survives only when a run proves it. Report the findings. Do not apply fixes.

## Frame

The scope is what the user names. Otherwise it is the branch diff from its merge base with the base branch, through the working tree. State the intent with the [**in-your-own-words**](../in-your-own-words/SKILL.md) skill, from the user's message, the commits, and the PR description. Ask the user with `ask_question` when the intent is unclear.

## Fan out (Blind Isolation Protocol)

1. Pick the reviewer models from the `SessionStart`-injected `interrogate reviewers` line in `~/.gemini/config/pstack-models.md`. When no override is set, call `swarm(action="models", all=true)` and pick 2 to 4 strong models spanning **at least two distinct model families**. If only one model family is available, run multiple reviewers and note that cross-family diversity was not established. Omit `model` for `inherit`, `inherit-parent`, or `auto`. External `codex:<slug>(<effort>)` (or `codex:<slug>`) entries count as the OpenAI/Codex family for cross-family diversity.
2. Prepare isolated workspaces: name the swarm with `swarm(action="title", title="interrogate: <scope>")` and spawn each reviewer in one turn via `swarm(action="add", name="rev-1", model=..., workspace="share", brief=...)` (`rev-1`..`rev-N`). If `share` is unsupported, fall back to `workspace: "inherit"` with read-only instructions and private scratch repro paths. Optionally write `<appDataDir>/brain/<conversation-id>/.system_generated/swarm/plan.json` (`swarm_pane` Overview) with high-level reviewer labels only — never place findings or candidate clues in `plan.json` so Blind Isolation stays intact. If the scope includes uncommitted working-tree changes, save a patch file in a shared scratch path and instruct each reviewer to apply it inside its own `share` workspace first so every reviewer tests the exact same state.
   - **External `codex:` bridge dispatch:** For any `codex:<slug>(<effort>)` entry in `interrogate reviewers`, spawn the worker with `model` set to the `SessionStart`-injected `cli bridge` model (fallback: cheapest available `hydrogen`/`flash_lite` model) in `workspace: "share"` as a **pure-forwarder** wrapper (per [setup-pstack](../setup-pstack/SKILL.md#external-cli-bridge-protocol)): it writes the neutral QA / specification-conformance brief (including the Blind isolation rule) to `/tmp/pstack-codex-rev-<n>-prompt.md`, runs `codex exec -C <worker-workspace> --ephemeral -c 'approval_policy="never"' -m <slug> [-c 'model_reasoning_effort="<effort>"'] -s workspace-write -o /tmp/pstack-codex-rev-<n>-out.md - < /tmp/pstack-codex-rev-<n>-prompt.md` (never write `-o` under `~/.gemini/`), does NOT read repo files or summarize/rewrite Codex's output, and posts only `@coordinator [done] /tmp/pstack-codex-rev-<n>-out.md`.
   - **Neutral QA framing & cyber-filter retry:** Frame the Codex prompt strictly as neutral QA, specification-conformance, and regression testing (avoid adversarial, exploit, or security-bypass phrasing such as `Break`, `adversarial`, `attack`, or `trust-boundary bypass` that can trigger OpenAI's cybersecurity classifier). If `codex exec` exits non-zero with `"flagged for possible cybersecurity risk"` and an empty `-o` file, retry **once** after rephrasing the prompt into plain specification-conformance and unit/boundary-test wording. If the retry is still blocked, report the block to the coordinator without silently substituting an unconfigured model family; follow the user's configured fallback policy or record reduced cross-family coverage.
3. Because Antigravity's swarm board is public to all members, include this **anti-crosstalk rule** in every reviewer's brief alongside the scope, intent, and verification checklist:

> **Blind isolation rule:** Work strictly independently in your own workspace. Do NOT read, reference, validate, or react to other reviewers' board messages or findings, and do not `@mention` any peer. Write your full findings report to `<private-report-path>` (e.g. `interrogate-rev-<n>.md` in your workspace or scratch dir). When finished, post ONLY a one-line completion ping to `@coordinator [done] <report-path> (<count> findings)` — do NOT post finding details onto the shared board.
>
> Verify this change independently against the stated intent. Cover whichever of these dimensions apply to the target:
> 1. **Spec & boundary counterexamples:** construct minimal failing tests or commands showing invalid inputs wrongly accepted, valid inputs wrongly rejected, or broken invariants and state transitions.
> 2. **Upper-bound scale & latency stress:** where the target has size, depth, count, or iteration limits (or loops/lookups over collections), exercise valid inputs near those upper bounds and measure elapsed time to catch quadratic rescans or complexity blowups.
> 3. **Malformed & randomized input resilience:** where the target parses, decodes, or validates structured or untrusted input, run bounded randomized or mutation tests to confirm clean error returns with zero crashes, panics, or hangs.
>
> Prove each finding with a run against the real code, such as a failing test, a repro script, or command output that shows the wrong behavior. For a design or plan, run a prototype or probe the current tree. Keep repros in your own workspace. Report each finding with a title, the exact command, the output it printed, and the output the intent requires. Leave out anything you did not run. That covers style, naming, structure, and risks that need a future change to matter. No findings is a valid result.

4. End your turn to wait for all reviewers to report back (board tools appear on the next turn; use `swarm_wait(since=<last_seq_seen>)` + `read_board` afterward, and switch any quota-exhausted reviewer in place via `swarm(action="model", ...)`).

## Verify and cleanup

1. Read each reviewer's report file. Verify each finding by rerunning its exact command against the real code (copying any repro script out of the reviewer's workspace before cleanup if needed). Keep a finding when the output shows the failure and the failure breaks the intent. Drop the rest. Merge findings that share a root cause.
2. Skip arena Phases C, D, and E. Reviewers find different failures, so the verdict keeps every verified finding, not one reviewer's list.
3. **Reclaim every reviewer and close the board:** Call `swarm(action="kill", name=...)` on every `rev-*` worker and any orphaned helpers they added once verification is complete so all temporary `share` workspaces are removed (confirm via `swarm(action="status")`). Post one closing line `[done] <summary>` with no `@` in it.

## Output

- **Intent**: the restatement.
- **Reviewers**: which models ran (and whether cross-family diversity was established).
- **Findings**: for each verified finding, the command, its output, how it breaks the intent, and the reviewers that found it. Say "no verified findings" when none survive.
- **Dropped**: for each reviewer, the count of dropped findings and why.

## Models

Configured via `~/.gemini/config/pstack-models.md` (run `/setup-pstack`, which discovers models via `swarm(action="models", all=true)`).

- `interrogate reviewers`: `inherit` (or distinct multi-family models picked from `swarm(action="models", all=true)`)
