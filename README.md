# pstack for Antigravity (`pstack-agy`)

An Antigravity-native extraction of [pstack](https://github.com/cursor/plugins/tree/main/pstack): all 69 skills, playbooks, principles, and helper scripts, rebuilt directly for Antigravity's plugin loader, `SessionStart` hook, native `swarm` coordinator protocol, and `run_workflow` — with zero other-harness bloat and no indirect `*-tools.md` translation layer.

> **User Guide:** See [USAGE.md](USAGE.md) (English) or [USAGE.zh-CN.md](USAGE.zh-CN.md) (简体中文) for installation scopes (global vs. project-only), `/setup-pstack` model configuration, the 3-tier trigger model across all 69 skills, Antigravity slash-command pairing, and troubleshooting.

## Key Design Decisions

- **Clean repo/bundle split:** Repo root holds maintainer docs (`AGENTS.md`, `upstream.json`, `tests/`); `plugin/` holds the pure Antigravity plugin bundle (`plugin.json` with `name`, `displayName`, `logo`, 3 `suggestedPrompts` + root `hooks.json` + `skills/`, every `SKILL.md` under 24 KB, zero `agents/` to avoid 4x billing).
- **Three-primitive orchestration model:**
  - **Primary (`swarm` tool — `swarm`, `post_message`, `read_board`, `swarm_wait`):** Playbook implementation (`1`-worker `inherit` for coupled tasks vs `2–5` vertical slices on `share`/`branch` for independent work), multi-model panels (`arena`, `interrogate`), independent reviews (`thermos`, `no-comments`, `show-me-your-work`), and dropout-tolerant `fanout`. Follows Antigravity's official coordination rules: `swarm(action="title")`, concise ownership briefs, `#seq` references, `@name` doorbell discipline, warm `waiting` worker reuse, in-place quota switching via `swarm(action="model")`, blind anti-crosstalk isolation for `arena`/`interrogate`, landing workspaces before `kill` (including orphan helpers), and posting `[done] <summary>` (no `@`) at closeout.
  - **Structured Batch (`run_workflow`):** Code-driven loops, staged pipelines, or high-fan-out same-model sweeps that benefit from structural agent isolation and strict JSON `schema` returns (e.g., homogeneous `fanout` sweeps across many files, `maintain-verification-skill` per-feature source wave). Not used for cross-family panels because `run_workflow` only supports model tiers (`inherit`, `flash_lite`, `flash`, `pro`) and cancels siblings on any single failure.
  - **Supplementary (`invoke_subagent`):** Built-in specialized subagents (`image-generator`, `browser`) and lightweight single-pass read-only codebase exploration (`research`, e.g. `how`).
- **No `/swarm` command collision:** pstack's `skills/swarm` is renamed to `skills/fanout` (`/fanout`), positioned as a structured fan-out and race protocol over native `swarm` (and `run_workflow` for same-model structured sweeps).
- **Tri-state visibility tiering (16 `BOTH` / 17 `ONLY_SLASH` / 36 `ONLY_MODEL`):** Uses Antigravity's native `disable-model-invocation: true` (17 slash-only commands with zero `<skills>` token overhead) and `disable-slash-command: true` (24 `principle-*` rules + 12 internal sub-skills hidden from `/` autocomplete while remaining model-discoverable).
- **Closed-loop model configuration:** `/setup-pstack` discovers available models via `swarm(action="models", all=true)` and generates `~/.gemini/config/pstack-models.md`. The `SessionStart` hook (`hooks/session-start.sh` + `hooks/agy-context.awk` + `skills/setup-pstack/scripts/sheet.awk`) emits strict camelCase protojson (`injectSteps`) and validates known roles against a safe model-identifier charset.

## Install & Validate

Validate the plugin against Antigravity's own strict plugin loader:

```bash
agy plugin validate --strict ./plugin
```

Install locally into `~/.gemini/config/plugins/pstack`:

```bash
agy plugin install ./plugin
```

Manage live in the Customizations UI via `[pstack](customization://pstack)` (keyed on the install directory `pstack`), start a fresh session, and run `/setup-pstack` to configure per-role models in `~/.gemini/config/pstack-models.md`.

## Run Tests (3 Layers)

```bash
node --test ./tests/pstack-agy.test.mjs
```

1. **Layer 1 (Static & Hook Contract):** Plugin layout, 24 KB `SKILL.md` ceiling, YAML frontmatter, relative Markdown link integrity, zero leftover Claude/Cursor/other-harness references, delegation/anti-crosstalk contracts, and `SessionStart` hook protojson + safe-charset validation.
2. **Layer 2 (CLI Loader Validation):** `agy plugin validate --strict ./plugin`.
3. **Layer 3 (Live Language Server Registration):** When `ANTIGRAVITY_LS_ADDRESS` and `ANTIGRAVITY_CSRF_TOKEN` are set, queries `LanguageServerService/GetAllPlugins` to confirm `pstack` is live-registered with 69 skills, 0 agents, and `hooks: true`.

## License

MIT — see [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). Original pstack © 2026 Lauren Tan; multi-harness port © 2026 Michael Denyer.
