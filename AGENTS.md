# AGENTS.md — Maintaining `pstack-agy`

`pstack-agy` is a standalone, Antigravity-native plugin extracted from `pstack` and synced against upstream [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack) (pinned in `upstream.json`).

## Design Rationales & Non-Encodable Rules

- **Root vs. `plugin/` separation:** Keep maintainer files (`AGENTS.md`, `README.md`, `docs/`, `upstream.json`, `tests/`) at repo root and keep the installable bundle under `plugin/`. Never move `AGENTS.md` into `plugin/rules/` (that would inject maintainer rules into every user's workspace).
- **Never ship `plugin/agents/`:** Antigravity bills custom/plugin agents at 4x quota. Keep agent prompts (such as `plugin/skills/poteto-mode/references/agents/comment-sicko.md`) as Markdown references read by `swarm` workers.
- **Never reintroduce `plugin/skills/swarm`:** Upstream `skills/swarm` maps permanently to `plugin/skills/fanout` (`/fanout`), and `swarm workers` maps to `fanout workers`, avoiding collision with Antigravity's built-in `/swarm`.
- **Single source of truth in tests:** Plugin layout, 24 KB skill ceiling, Option 2 tri-state visibility sets (`ONLY_MODEL_INTERNAL`, `ONLY_SLASH_SKILLS`, `BOTH_SKILLS`), Cursor/Claude denylist, hook strict `protojson`, and role-list sync are enforced by [tests/pstack-agy.test.mjs](tests/pstack-agy.test.mjs). Update its lists when intentionally adding or reclassifying skills or roles.

## Antigravity Orchestration Split

- **`swarm` (primary):** Playbook execution, cross-family panels (`arena`, `interrogate`), independent reviews (`thermos`, `no-comments`, `show-me-your-work`), and dropout-tolerant `fanout`. Every skill invoking `swarm` must explicitly instruct calling `swarm` (Antigravity's activation prerequisite). `swarm` workers lack subagents, direct messaging, plugins, and MCP servers; `arena` and `interrogate` must keep Blind Isolation (`plan.json` holds labels only).
- **`run_workflow` (structured batch):** Same-tier (`inherit`, `flash_lite`, `flash`, `pro`) high-fan-out sweeps (6+ items) where structural isolation and JSON `schema` outputs help. Never use `run_workflow` to replace `swarm` in `arena`/`interrogate` (no cross-family models; `parallel` cancels siblings on any single failure).
- **`invoke_subagent` (supplementary):** Built-in `browser`, `image-generator`, and single-pass read-only `research` or `self` (shell/MCP inspection such as `why`, `recall` shared-record sweeps, and `ConversationService/ListConversations`).

## Upstream Sync

See [docs/upstream-sync.md](docs/upstream-sync.md) for the ownership map, Cursor → Antigravity translation table, and upstream sync procedure.

## Verification & Local Install Gates

Run all verification layers from the repo root before considering any change complete:

```bash
node --test ./tests/pstack-agy.test.mjs
agy plugin validate --strict ./plugin
```

Refresh the local Antigravity installation (`~/.gemini/config/plugins/pstack`) and re-verify Layer 3 live registration when safe to update the active install:

```bash
agy plugin uninstall pstack && agy plugin install ./plugin
node --test ./tests/pstack-agy.test.mjs
```
