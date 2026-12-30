# Upstream Sync Reference

`pstack-agy` is periodically synced against [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack) (plus bundled skills from `cursor-team-kit` and `thermos`), pinned in [upstream.json](../upstream.json).

## Ownership Map

- **Repo-owned (never overwrite from upstream):** `AGENTS.md`, `README.md`, `docs/`, `upstream.json`, `tests/`, `plugin/plugin.json`, `plugin/hooks.json`, `plugin/hooks/`, `plugin/skills/setup-pstack/scripts/sheet.awk`, `plugin/skills/setup-pstack/scripts/read-sheet.sh`, `plugin/skills/setup-pstack/scripts/probe-cli-models.sh`, `plugin/skills/technical-writing/scripts/check-prose.py`, `plugin/skills/technical-writing/scripts/check-doc-drift.sh`.
- **AGY-native skills & playbooks under `plugin/` (merge upstream intent selectively, preserve AGY contracts):**
  - `skills/poteto-mode/SKILL.md`, `skills/poteto-mode/references/resume-storage.md`, and playbooks `authoring-a-skill.md`, `autonomous-run.md`, `autopilot-full.md`, `bug-fix.md`, `eval.md`, `session-pickup.md`, `shipping.md`, `visual-parity.md`, `worktree-cleanup.md`
  - `skills/fanout/SKILL.md` (upstream `skills/swarm/SKILL.md`)
  - `skills/arena/SKILL.md`, `skills/interrogate/SKILL.md`, `skills/setup-pstack/SKILL.md`, `skills/thermos/SKILL.md`, `skills/no-comments/SKILL.md`
  - `skills/how/SKILL.md`, `skills/why/SKILL.md`, `skills/teach/SKILL.md`, `skills/babysit/SKILL.md`
  - `skills/recall/SKILL.md`, `skills/reflect/SKILL.md`, `skills/show-me-your-work/SKILL.md`, `skills/automate-me/SKILL.md`
  - `skills/create-verification-skill/SKILL.md`, `skills/maintain-verification-skill/SKILL.md`, `skills/create-formal-verification-skill/SKILL.md`, `skills/no-prose/SKILL.md`, `skills/poteto-help/SKILL.md`, `skills/poteto-help/references/recipes.md`, `skills/poteto-help/references/prompting.md`
  - `skills/thermo-nuclear-code-quality-review/SKILL.md` (keep the `**fanout**` skill reference)
  - `skills/technical-writing/SKILL.md` (preserve Simplified Technical Chinese rules, edit-fidelity guardrails, and scripts references)
- **Pure methodology skills (sync directly from upstream):** All remaining skills under `plugin/skills/`. Strip Cursor-only frontmatter (`mode`, `color`, `reminder`, `is_background`), translate `user-invocable: false` → `disable-slash-command: true`, and preserve Option 2 tri-state visibility tiering defined in [tests/pstack-agy.test.mjs](../tests/pstack-agy.test.mjs) (`ONLY_MODEL_INTERNAL`, `ONLY_SLASH_SKILLS`, `BOTH_SKILLS`).

## Cursor → Antigravity Translation Reference

| Upstream Cursor concept | Antigravity native equivalent |
| --- | --- |
| `Task` tool / `generalPurpose` / `poteto-agent` / `comment-sicko` / `thermo-nuclear-*` | `swarm(action="add", ...)` (primary) or `invoke_subagent(TypeName="research" \| "self")` (single read-only) |
| `environment: "cloud"` / `cloud_base_branch` / `.cursor/worktrees/` | `swarm` `workspace: "share"` or `"branch"` (fallback `inherit` on disjoint files) |
| `AskQuestion` | `ask_question` |
| Todolist | `update_steps` (≤ 12 items, 2–6 words) + uncommitted `todo.md` |
| `/loop` / `cloud-sleeper` | `schedule` (`DurationSeconds` / `CronExpression`) + `manage_task` (or `automation` for cross-session cron; `/goal` for runtime Stop-interception) |
| `user-invocable: false` | `disable-slash-command: true` (AGY ignores `user-invocable: false`) |
| `create-skill` | Antigravity built-in `agy-customizations` (`docs/skills.md`) |
| `control-ui` / `control-cli` | Project `.agents/skills/verify/`, `invoke_subagent(TypeName="browser")`, or `run_command` |
| `.cursor/skills/` & `~/.cursor/skills/` | `.agents/skills/` & `~/.gemini/config/skills/` |
| `.cursor/rules/**` & `~/.cursor/rules/pstack-models.mdc` | `AGENTS.md` / `GEMINI.md` / `.agents/rules/**` & `~/.gemini/config/pstack-models.md` |
| `agent-transcripts/` | `ConversationService/ListConversations` (`recall`/`session-pickup`) + `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (+ `transcript_full.jsonl`) |
| `skills/swarm` & `swarm workers` | `skills/fanout` & `fanout workers` |
| Hardcoded Cursor slugs (`claude-*`, `gpt-*`, `gemini-*`, `grok-*`, `composer-*`) & `@effort` | Default `inherit`; discover concrete models via `swarm(action="models", all=true)` in `/setup-pstack` |
| `mcps/` | MCP tools exposed in the session |
| `/visualize` | Mermaid diagram, `generative_ui` HTML widget (`teach`), or `invoke_subagent(TypeName="image-generator")` |

## Upstream Sync Procedure

1. **Fetch and diff upstream** against the pinned SHA(s) in `upstream.json`:
   ```bash
   tmp=$(mktemp -d)
   git clone --filter=blob:none https://github.com/cursor/plugins "$tmp/upstream"
   git -C "$tmp/upstream" log --oneline <pinned-sha>..HEAD -- pstack
   git -C "$tmp/upstream" diff --stat <pinned-sha>..HEAD -- pstack
   ```
   Repeat for `cursor-team-kit/skills` and `thermos` when needed.
2. **Apply pure methodology updates first:** Copy updated methodology skills into `plugin/skills/`, strip Cursor-only frontmatter keys, and check for newly introduced Cursor primitives. If upstream adds a new skill, add it to `plugin/skills/poteto-help/SKILL.md` if user-facing and update [tests/pstack-agy.test.mjs](../tests/pstack-agy.test.mjs).
3. **Port changes to AGY-native skills selectively:** Inspect diffs hunk by hunk (`git -C "$tmp/upstream" diff <pinned-sha>..HEAD -- pstack/skills/<name>`) and translate behavioral/policy updates using the table above without overwriting Antigravity's `swarm`/`run_workflow`/`invoke_subagent`, blind-isolation, or `kill`/`[done]` rules.
4. **Keep roles in sync:** When adding, renaming, or retiring a model role, update `plugin/skills/setup-pstack/scripts/sheet.awk`, `plugin/skills/setup-pstack/SKILL.md`, the owning skill's `## Models` section, and `tests/pstack-agy.test.mjs` together.
5. **Update metadata:** Advance the pinned `sha` / `version` in `upstream.json`, update `antigravity.aligned` / `antigravity.latestChecked` when syncing against new Antigravity builtin skills, bump `version` in `plugin/plugin.json` when cutting a release, and remove `$tmp`.
6. **Verify and reinstall** using the gates in [AGENTS.md](../AGENTS.md) before committing.
