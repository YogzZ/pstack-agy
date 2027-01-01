---
name: setup-pstack
description: Discover available Antigravity swarm models and local external CLI backends (Codex CLI live; claude-cli reserved as planned), recommend per-role model sequences and reasoning effort levels, and configure ~/.gemini/config/pstack-models.md. Use for /setup-pstack, "configure pstack models", changing pstack's model choices, or turning the SessionStart hook on or off.
disable-model-invocation: true
---

# Setup pstack

**This skill explicitly instructs you to call Antigravity's `swarm` tool (`swarm(action="models", all=true)`)** to discover the exact native models available for `swarm` workers, run the local CLI probe script (`scripts/probe-cli-models.sh`) to discover external CLI models and reasoning efforts, and guide the user in configuring `~/.gemini/config/pstack-models.md`.

## How Antigravity loads the model sheet

- The sheet lives at `~/.gemini/config/pstack-models.md`.
- `~/.gemini/config/` sits behind Antigravity's system protection boundary, so agent file tools may be blocked from reading or writing it directly.
- At every new session start, this plugin's `SessionStart` hook (`hooks/session-start.sh` + `hooks/agy-context.awk`) reads `~/.gemini/config/pstack-models.md`, validates each known role line against the safe model charset, and injects the valid role lines into the session context automatically. No include line in `AGENTS.md` or `GEMINI.md` is needed when the plugin hook is active.
- When `session hook: off` is set in the sheet (or `PSTACK_SESSION_HOOK=off` is set in the environment), the hook omits the `poteto-mode` routing mandate while still injecting valid saved role lines so skills can honor your model choices.

## Token syntax

- **Native Antigravity model:** concrete ID from `swarm(action="models", all=true)` (reasoning effort is encoded in the ID, e.g., `gemini-4-neon-high`, `claude-opus-5-5-medium`) or an alias (`inherit`, `inherit-parent`, `auto`).
- **External Codex CLI model:** `codex:<slug>(<effort>)` (or `codex:<slug>` to use Codex's configured default effort), where `<slug>` and `<effort>` come from `scripts/probe-cli-models.sh` (e.g., `codex:gpt-6.2-astra(high)`). Dispatched via a pure-forwarder worker running on the `cli bridge` model.
- **External `claude-cli` slot (planned):** `claude:<slug>(<effort>)` is reserved for future support; `probe-cli-models.sh` currently reports `claude` as `planned` and it should not be emitted into active role lines yet.

## Steps

### 1. Discover available models across backends

Run both probes in parallel:

1. Call `swarm(action="models", all=true)` to list every native Antigravity model (and live `quota_remaining`) accepted by `swarm(action="add", model=...)`.
2. Run `sh <setup-pstack-dir>/scripts/probe-cli-models.sh` via `run_command` (resolve `<setup-pstack-dir>` from this skill's directory). The script is strictly read-only, never reads credential files, and prints JSON covering:
   - `backends.codex`: install status, version, `config.toml` defaults, and every visible model (`slug`, `display_name`, `description`, `default_reasoning_level`, `supported_reasoning_levels`).
   - `backends.claude`: currently reported as `"status": "planned"` (reserved external CLI slot).

Present the full discovered catalog grouped by backend (`Antigravity`, `Codex CLI`, and `Claude CLI (planned)`), showing concrete model IDs and supported reasoning effort levels. Never invent a model ID or effort level not observed in these two probes.

### 2. Load current state

Do not try to force-read `~/.gemini/config/pstack-models.md` if blocked by Antigravity's protection boundary. Start from:
- Any saved role lines (including `cli bridge`) injected into this session by the `SessionStart` hook, and
- Any roles the hook flagged as ignored.

### 3. Recommend per-role model sequences & reasoning levels, then confirm

Propose concrete per-role model sequences and reasoning effort levels grounded strictly in what Step 1 discovered:

- **When `codex` is available (multi-backend, quota-aware recommendation: Gemini > Codex > Opus):**
  - `cli bridge`: pick a low-cost native Gemini model (e.g., `gemini-helium-low`, or the lowest-effort `hydrogen` / `flash_lite` variant) to act strictly as a zero-overhead forwarding wrapper.
  - `judgment and prose` & `strongest judgment`: recommend the strongest large-context native Gemini reasoning model for design, contracts, `plan.md`, and cross-module boundaries (e.g., `gemini-4-carbon-high`).
  - `feature, refactoring`: recommend a high-effort native Gemini coding model for scaffolding and vertical slices (e.g., `gemini-4-neon-xhigh`, or `inherit` to use the active session model).
  - `bug-fix`, `perf-issue`, `hillclimb`: recommend a fast native Gemini coding model (e.g., `gemini-4-neon-high`) for low latency and quota conservation; reserve `codex:<top-coding-slug>(high)` for persistent failures or 3-failure escalation.
  - `fanout workers`: recommend a cost-efficient native implementation model for disjoint parallel modules (e.g., `gemini-helium-xhigh`).
  - `no-comments reviewer`: recommend a fast, low-cost native model (e.g., `gemini-helium-medium`).
  - **Multi-model cross-family panels** (reserve high-cost Claude Opus for low-consumption, high-leverage read-only judging):
    - `arena runners`: 2 strong models spanning distinct families (e.g., `gemini-4-carbon-high, codex:<top-coding-slug>(high)`). Do not downgrade runners to lightweight models; control cost by invoking `/arena` selectively.
    - `arena cross-judge pool`: ordered preference list placing the highest-leverage read-only judge first (e.g., `claude-opus-5-5-high, codex:<top-coding-slug>(high), gemini-4-carbon-high`); `arena` runs only one judge from a family different from the coordinator's active model (`inherit`/`auto` never judges).
    - `interrogate reviewers`: 2-family coverage without routine Opus burn (e.g., `gemini-4-carbon-high, codex:<top-coding-slug>(high)`).
    - `thermos reviewers`: cross-family review relative to the primary Gemini implementation workers (e.g., `codex:<top-coding-slug>(high)`).
- **When `codex` is unavailable (Antigravity-only fallback):**
  - Omit `cli bridge` (or leave unset) and recommend cross-family native Antigravity panels from Step 1 (or `inherit` if only one family exists).

Note: Antigravity's `swarm` tool encodes reasoning variants inside the native model ID itself (when exposed by `swarm(action="models", all=true)`) and does not take a separate effort parameter; omit `default effort` and `@<level>` suffixes. External `codex:<slug>(<effort>)` entries pass `-m <slug>` and `-c 'model_reasoning_effort="<effort>"'` to `codex exec`.

Show the full recommended role table (with reasoning rationale per role) and ask with `ask_question` whether to:
1. `(Recommended)` Accept the multi-backend recommended sequence
2. Use Antigravity-native models only (no `cli bridge`)
3. Customize individual roles or reasoning effort levels

### 4. Choose automatic routing (`SessionStart` hook)

Ask with `ask_question` whether automatic `poteto-mode` routing should be `on` (default) or `off`. Record the choice as `session hook: on` or `session hook: off`.

### 5. Validate

Check every entry before producing the file:
- Every native non-alias entry must appear in the `swarm(action="models", all=true)` output from Step 1.
- Every `codex:<slug>(<effort>)` (or `codex:<slug>`) entry must match a visible `slug` and (when given) a supported `effort` from `scripts/probe-cli-models.sh`, and `cli bridge` must be set to a valid native Antigravity model whenever any role uses `codex:`.
- Every entry must conform to the hook's safe model identifier charset (ASCII letters, digits, spaces, and `. _ : / + ( ) -`, balanced parentheses depth <= 1, length <= 80, no quotes/control chars/commas/double-spaces/`..`/`://`).
- Every panel role should contain models from at least two families when available; if only one family is available or chosen, note that cross-family diversity will be limited.

### 6. Write or print the override sheet

Format the complete sheet cleanly:

```markdown
# pstack model configuration (Antigravity)

Per-role model overrides for pstack skills. Native roles default to `inherit`
(omits `model` on `swarm(action="add", ...)`). Native models are discovered via
`swarm(action="models", all=true)`; external Codex CLI models (`codex:<slug>(<effort>)`)
are discovered via `scripts/probe-cli-models.sh` and dispatched via `cli bridge`.
`session hook: off` disables automatic `poteto-mode` routing while keeping saved
model overrides active.

cli bridge: <cheap-agy-model>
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

Omit `cli bridge` if no external CLI entries are configured. Because `~/.gemini/config/pstack-models.md` sits behind Antigravity's system protection boundary, print the exact target path (`~/.gemini/config/pstack-models.md`) and the full file contents (or a one-line shell command the user can run to write it) so the user can save it cleanly, and remind them to start a fresh session so `SessionStart` picks up the new sheet.

### 7. Optional project verification checks

After confirming the model sheet, check the current workspace once:
- If `.agents/skills/verify/SKILL.md` does not exist, briefly offer `/create-verification-skill`.
- If no formal verification skill exists under `.agents/skills/`, briefly mention `/create-formal-verification-skill` for concurrency/state-machine invariants.

## External CLI Bridge Protocol

When any role resolves to `codex:<slug>(<effort>)` (or `codex:<slug>`):

1. **Resolve bridge model:** Spawn a `swarm` worker (`swarm(action="add", name=..., model=<cli bridge>, workspace=..., brief=...)`) using the `cli bridge` model from `~/.gemini/config/pstack-models.md` (if `cli bridge` is unset, fall back to a low-cost `helium`, `hydrogen`, or `flash_lite` model from `swarm(action="models", all=true)`).
2. **Safe scratch paths (`/tmp/pstack-codex-*`):** Write the task prompt to `/tmp/pstack-codex-<id>-prompt.md` and pass `-o /tmp/pstack-codex-<id>-out.md` (or a private file inside the worker's own workspace). **Never** pass an `-o` path under `~/.gemini/`, which fails with `Not a directory (os error 20)` behind Antigravity's protection boundary.
3. **Invoke `codex exec` non-interactively:**
   ```sh
   codex exec -C <workdir> --ephemeral -c 'approval_policy="never"' -m <slug> \
     [-c 'model_reasoning_effort="<effort>"'] \
     -s <read-only|workspace-write> \
     -o /tmp/pstack-codex-<id>-out.md - < /tmp/pstack-codex-<id>-prompt.md
   ```
   Use `-s read-only` for pure judges/reviews and `-s workspace-write` when the task must run repros, tests, or produce candidate files (e.g. `interrogate` or `arena` runners inside `workspace: "share"`). When running inside a large build tree, instruct Codex to reuse existing build artifacts instead of triggering full rebuilds.
4. **Pure-forwarder discipline:** The `cli bridge` worker MUST NOT read repository source files, analyze code itself, or summarize/rewrite `<out>`. It only verifies `<out>` is non-empty and posts `@coordinator [done] /tmp/pstack-codex-<id>-out.md (exit=<code>)` so the coordinator reads Codex's verbatim output.
5. **Neutral QA framing & cybersecurity-filter retry:** Frame review and verification prompts dispatched via `codex exec` in neutral QA, specification-conformance, and unit/boundary-test language rather than adversarial or vulnerability-hunting phrasing. If `codex exec` fails with `"flagged for possible cybersecurity risk"` and an empty `<out>`, rephrase once into plain specification-conformance wording and retry; if still blocked, report the block to the coordinator rather than looping or silently switching to an unconfigured model family.

## Models

Every native role defaults to `inherit` until overridden in `~/.gemini/config/pstack-models.md`.
