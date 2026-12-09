---
name: setup-pstack
description: Discover available Antigravity swarm models and configure per-role pstack model overrides and SessionStart routing in ~/.gemini/config/pstack-models.md. Use for /setup-pstack, "configure pstack models", changing pstack's model choices, or turning the SessionStart hook on or off.
disable-model-invocation: true
---

# Setup pstack

**This skill explicitly instructs you to call Antigravity's `swarm` tool (`swarm(action="models", all=true)`)** to discover the exact model names available for `swarm` workers, and then guide the user in configuring `~/.gemini/config/pstack-models.md`.

## How Antigravity loads the model sheet

- The sheet lives at `~/.gemini/config/pstack-models.md`.
- `~/.gemini/config/` sits behind Antigravity's system protection boundary, so agent file tools may be blocked from reading or writing it directly.
- At every new session start, this plugin's `SessionStart` hook (`hooks/session-start.sh` + `hooks/agy-context.awk`) reads `~/.gemini/config/pstack-models.md`, validates each known role line against the safe model charset, and injects the valid role lines into the session context automatically. No include line in `AGENTS.md` or `GEMINI.md` is needed when the plugin hook is active.
- When `session hook: off` is set in the sheet (or `PSTACK_SESSION_HOOK=off` is set in the environment), the hook omits the `poteto-mode` routing mandate while still injecting valid saved role lines so skills can honor your model choices.

## Steps

### 1. Discover available models

Call `swarm(action="models", all=true)` to list every model that `swarm(action="add", model=...)` accepts on this account. Prefer canonical model IDs (e.g., `gemini-4-neon`, `claude-opus-4-6`, `gpt-5.4`) over long display names when both are listed, though both are accepted by `swarm` and by the hook's safe-charset validator.

Never invent a model name you did not observe in `swarm(action="models", all=true)`. The aliases `inherit`, `inherit-parent`, and `auto` are always valid and mean "omit `model` on `swarm(action="add", ...)` so the worker uses the active session's model".

### 2. Load current state

Do not try to force-read `~/.gemini/config/pstack-models.md` if blocked by Antigravity's protection boundary. Start from:
- Any saved role lines injected into this session by the `SessionStart` hook, and
- Any roles the hook flagged as ignored.

If no sheet was injected, start from `inherit` for single-model roles and a diverse cross-family selection from Step 1 for panel roles (`arena runners`, `arena cross-judge pool`, `interrogate reviewers`). Drop any retired roles (`swarm workers` is now `fanout workers`; `how critics`, `architect runners`, `reflect tooling`, `why investigators` are retired).

### 3. Map and confirm roles

Show every canonical role with its current/proposed model and ask the user to accept or customize using `ask_question`:

- Single-worker roles: `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb`, `judgment and prose`, `strongest judgment`, `fanout workers`, `thermos reviewers`, `no-comments reviewer`.
- Multi-model panel roles (comma-separated lists; one worker runs per entry):
  - `arena runners` — recommend 2–4 strong models across at least two model families from Step 1.
  - `arena cross-judge pool` — ordered preference list of models; `arena` picks the first model from a family different from the coordinator's active model (`inherit`/`auto` never judges).
  - `interrogate reviewers` — recommend 2–4 strong models across at least two model families from Step 1.

Note: Antigravity's `swarm` tool selects reasoning variants through the model name itself (when exposed by `swarm(action="models", all=true)`) and does not take a separate effort parameter, so omit `default effort` and `@<level>` suffixes.

### 4. Choose automatic routing (`SessionStart` hook)

Ask with `ask_question` whether automatic `poteto-mode` routing should be `on` (default) or `off`. Record the choice as `session hook: on` or `session hook: off`.

### 5. Validate

Check every entry before producing the file:
- Every non-alias entry must appear in the `swarm(action="models", all=true)` output from Step 1.
- Every entry must conform to the hook's safe model identifier charset (ASCII letters, digits, spaces, and `. _ : / + ( ) -`, balanced parentheses, length ≤ 80, no quotes/control chars/commas).
- Every panel role should contain models from at least two families when available; if only one family is available or the user chose one family, note that cross-family diversity will be limited.

### 6. Write or print the override sheet

Format the complete sheet cleanly:

```markdown
# pstack model configuration (Antigravity)

Per-role model overrides for pstack skills. Every role defaults to `inherit`
(omits `model` on `swarm(action="add", ...)`). Models are discovered via
`swarm(action="models", all=true)`. `session hook: off` disables automatic
`poteto-mode` routing while keeping saved model overrides active.

feature, refactoring: <model-or-inherit>
bug-fix: <model-or-inherit>
perf-issue: <model-or-inherit>
hillclimb: <model-or-inherit>
judgment and prose: <model-or-inherit>
strongest judgment: <model-or-inherit>
arena runners: <model-1>, <model-2>
arena cross-judge pool: <model-1>, <model-2>
fanout workers: <model-or-inherit>
interrogate reviewers: <model-1>, <model-2>
thermos reviewers: <model-or-inherit>
no-comments reviewer: <model-or-inherit>

session hook: on
```

Because `~/.gemini/config/pstack-models.md` sits behind Antigravity's system protection boundary, print the exact target path (`~/.gemini/config/pstack-models.md`) and the full file contents (or a one-line shell command the user can run to write it) so the user can save it cleanly, and remind them to start a fresh session so `SessionStart` picks up the new sheet.

### 7. Optional project verification checks

After confirming the model sheet, check the current workspace once:
- If `.agents/skills/verify/SKILL.md` does not exist, briefly offer `/create-verification-skill`.
- If no formal verification skill exists under `.agents/skills/`, briefly mention `/create-formal-verification-skill` for concurrency/state-machine invariants.

## Models

Every role defaults to `inherit` until overridden in `~/.gemini/config/pstack-models.md`.
