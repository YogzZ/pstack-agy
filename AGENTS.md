# AGENTS.md — Maintaining `pstack-agy`

`pstack-agy` is a standalone, Antigravity-native plugin extracted from `pstack` and periodically synced against upstream [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack) (plus bundled skills from `cursor-team-kit` and `thermos`, pinned in `upstream.json`).

## Hard Invariants (Never Violate)

1. **Repo root vs `plugin/` separation:** Keep repository maintenance files (`AGENTS.md`, `README.md`, `upstream.json`, `tests/`) at the repo root and keep the installable Antigravity plugin bundle cleanly under `plugin/`. Never move `AGENTS.md` into `plugin/rules/AGENTS.md` (that would inject maintainer rules into every user's workspace).
2. **Standard Antigravity plugin bundle (`plugin/`):** Keep `plugin/plugin.json` (only official top-level fields, `name: "pstack"`, 3 `suggestedPrompts`) and `plugin/hooks.json` directly at `plugin/`. Do not add `.claude-plugin/`, `.codex-plugin/`, `openai.yaml`, or other-harness files.
3. **Never ship `plugin/agents/`:** Antigravity bills custom/plugin agents at 4x quota. Keep agent prompts (such as `plugin/skills/poteto-mode/references/agents/comment-sicko.md`) as Markdown references read by `swarm` workers.
4. **Never reintroduce `plugin/skills/swarm`:** Upstream `skills/swarm` maps permanently to `plugin/skills/fanout` (`/fanout`), and role `swarm workers` maps to `fanout workers`, preventing collision with Antigravity's built-in `/swarm`.
5. **No indirect `*-tools.md` layer:** Skills use Antigravity tools directly. Never restore `agy-tools.md` or multi-platform preambles.
6. **24 KB skill ceiling:** Every `plugin/skills/*/SKILL.md` must stay at or below 24,000 bytes so Antigravity's progressive-disclosure loader never truncates it. Move bulky detail to `references/`.
7. **Strict `protojson` hook & safe-charset model sheet:** `plugin/hooks/session-start.sh` -> `plugin/hooks/agy-context.awk` + `plugin/skills/setup-pstack/scripts/sheet.awk` must emit only `{}` or `{"injectSteps":[{"systemMessage":{"systemMessage":"..."}}]}`. Accept only known roles and tokens passing `sheet_safe_model`; never echo raw rejected sheet text. Keep `session hook: off` dropping only the routing mandate while preserving valid role lines.

## Antigravity Orchestration Contract

Preserve this three-primitive split across all skills and playbooks:

- **`swarm` (primary):** Playbook implementation (`native_swarm_sizing` & `native_swarm_coordination`: coordinator handles small sequential/coupled edits directly when faster than cold-starting a worker, and avoids duplicate scout waves; `1` worker on `workspace: "inherit"` for coupled 1–3 file delegated tasks with no verifier; `2` workers have the coordinator run cross-slice integration directly; `3+` vertical slices on `share`/`branch` add a parallel `verifier`, landing a runnable `[checkpoint]` early and integrating incrementally), cross-family panels (`arena`, `interrogate`), independent reviews (`thermos`, `no-comments`, `show-me-your-work`), and dropout-tolerant `fanout`.
  - Every skill that invokes `swarm` must **explicitly instruct calling `swarm`** (Antigravity's activation prerequisite).
  - Follow Antigravity's native swarm protocol: `swarm(action="title")`, `fork: "<member>"|"coordinator"` for warm-context splits/replacements, end the creation turn with `open_board` when non-empty, board tools (`post_message`, `read_board`, `swarm_wait`) arrive one turn after first `add`, cite `#seq` instead of pasting reports, treat `@name` strictly as a wakeup doorbell (no `(cc @coordinator)`), use Channels (`swarm(action="channel", ...)` / `@#channel`) on 8+ worker multi-area swarms to keep `main` quiet, reuse warm `waiting` workers for follow-ups while keeping independent reviews fresh, switch quota-exhausted workers (or self-switch) via `swarm(action="model")` (`models` reports `quota_resets` and `quota_note` for AI credits), fall back from `share` to `inherit` on disjoint files if `share` fails, land changes before `swarm(action="kill")` (including orphan helpers), and close with `[done] <summary>` (no `@`).
  - **Worker tool boundary & Swarm UI integration:** `swarm` workers have core tools *minus subagents, direct messaging, plugins, and MCP servers* — route MCP-dependent sweeps (`recall`, `why`) through the coordinator or `invoke_subagent(TypeName="self")`. `swarm_pane` (`<appData>/brain/<cid>/.system_generated/swarm/plan.json`) replaces `swarm_narrator` — do not add a `narrator` worker unless asked; optionally add a `monitor` worker running Antigravity's built-in `swarm_monitor` skill (`schedule` with `IsDaemon: true`) on `2+`/long-running swarms.
  - `arena` and `interrogate` must keep the **Blind isolation rule** (write full output to private per-worker path; post only `@coordinator [done] <path>` on the shared board; never read peers; never put candidate/finding details into `plan.json`).
- **`run_workflow` (structured batch):** Same-model-tier (`inherit`, `flash_lite`, `flash`, `pro`) high-fan-out sweeps (6+ items) where structural agent isolation and strict JSON `schema` outputs help (`fanout` batch sweeps, `maintain-verification-skill` 6+ feature source wave); also supports stateful multi-turn `agent()`, `await trajectory(...)`, and `call_tool` + `WaitMsBeforeAsync`. Never replace `swarm` in `arena`/`interrogate` with `run_workflow` (no cross-family model selection; `parallel` cancels siblings on any single failure).
- **`invoke_subagent` (supplementary):** Built-in `browser` (UI driving), `image-generator` (`teach` diagrams, alongside `generative_ui` HTML widgets), and single-pass read-only `research` (`how`, small `maintain-verification-skill` waves) or `self` (read-only shell/MCP inspection, e.g. `why`, `recall` shared-record sweeps, and `ConversationService/ListConversations` fallback when needed).

## Upstream Sync Ownership Map

Pinned SHAs, upstream component versions, and Antigravity alignment metadata (`antigravity.aligned` / `antigravity.latestChecked` plus builtin skills checksum) live in `upstream.json`.

- **Repo-owned (never overwrite from upstream):** `AGENTS.md`, `README.md`, `upstream.json`, `tests/`, `plugin/plugin.json`, `plugin/hooks.json`, `plugin/hooks/`, `plugin/skills/setup-pstack/scripts/sheet.awk`, `plugin/skills/setup-pstack/scripts/read-sheet.sh`, `plugin/skills/setup-pstack/scripts/probe-cli-models.sh`.
- **AGY-native skills & playbooks under `plugin/` (merge upstream intent selectively, preserve AGY contracts):**
  - `skills/poteto-mode/SKILL.md`, `skills/poteto-mode/references/resume-storage.md`, and playbooks `authoring-a-skill.md`, `autonomous-run.md`, `autopilot-full.md`, `bug-fix.md`, `eval.md`, `session-pickup.md`, `shipping.md`, `visual-parity.md`, `worktree-cleanup.md`
  - `skills/fanout/SKILL.md` (upstream `skills/swarm/SKILL.md`)
  - `skills/arena/SKILL.md`, `skills/interrogate/SKILL.md`, `skills/setup-pstack/SKILL.md`, `skills/thermos/SKILL.md`, `skills/no-comments/SKILL.md`
  - `skills/how/SKILL.md`, `skills/why/SKILL.md`, `skills/teach/SKILL.md`, `skills/babysit/SKILL.md`
  - `skills/recall/SKILL.md`, `skills/reflect/SKILL.md`, `skills/show-me-your-work/SKILL.md`, `skills/automate-me/SKILL.md`
  - `skills/create-verification-skill/SKILL.md`, `skills/maintain-verification-skill/SKILL.md`, `skills/create-formal-verification-skill/SKILL.md`, `skills/no-prose/SKILL.md`, `skills/poteto-help/SKILL.md`, `skills/poteto-help/references/recipes.md`, `skills/poteto-help/references/prompting.md`
  - `skills/thermo-nuclear-code-quality-review/SKILL.md` (keep the `**fanout**` skill reference)
- **Pure methodology skills (sync directly from upstream):** All remaining skills (`principle-*`, `architect`, `blast-radius`, `bro`, `correct`, `deslop`, `figure-it-out`, `fix-ci`, `fix-merge-conflicts`, `get-pr-comments`, `in-your-own-words`, `ketchup`, `ketchup-video`, `maintain-formal-verification-skill`, `make-pr-easy-to-review`, `reframe`, `sharpen`, `statechart`, `tdd`, `technical-writing`, `thermo-nuclear-review`, `typescript-best-practices`, `unslop`, `what-did-i-get-done`). Strip Cursor-only frontmatter (`mode`, `color`, `reminder`, `is_background`), translate `user-invocable: false` → `disable-slash-command: true`, and preserve the Option 2 tri-state visibility tiering across all 69 skills:
  - **36 `ONLY_MODEL` (`disable-slash-command: true`):** 24 `principle-*` + 4 standards/checklists (`benchmark-checklist`, `typescript-best-practices`, `unslop`, `technical-writing`) + 5 wrapped sub-steps (`thermo-nuclear-review`, `thermo-nuclear-code-quality-review`, `fix-ci`, `fix-merge-conflicts`, `get-pr-comments`) + 3 `poteto-mode`-wired cleanup/trail sub-skills (`deslop`, `no-comments`, `show-me-your-work`).
  - **17 `ONLY_SLASH` (`disable-model-invocation: true`):** 12 explicit-only skills (`setup-pstack`, `poteto-help`, `sharpen`, `bro`, `reframe`, `in-your-own-words`, `ketchup`, `ketchup-video`, `statechart`, `no-prose`, `thermos`, `what-did-i-get-done`) + 5 episodic scaffold/audit/personalization commands (`automate-me`, `create-verification-skill`, `maintain-verification-skill`, `create-formal-verification-skill`, `maintain-formal-verification-skill`).
  - **16 `BOTH` (neither flag):** 8 `session-start-agy.md` direct-entry skills (`poteto-mode`, `tdd`, `architect`, `how`, `why`, `arena`, `interrogate`, `fanout`) + 8 standalone interactive workflows (`teach`, `recall`, `reflect`, `correct`, `babysit`, `blast-radius`, `figure-it-out`, `make-pr-easy-to-review`).
  - Note `disable-slash-command`, `disable-model-invocation`, and `metadata: { icon, logo }` are native Antigravity skill frontmatter fields; never set `disable-model-invocation: true` on `session-start-agy.md` direct-entry skills, and verify zero Cursor-isms remain.

## Cursor → Antigravity Translation Reference

Apply these mappings whenever porting changes from `cursor/plugins`:

| Upstream Cursor concept | Antigravity native equivalent |
| --- | --- |
| `Task` tool / `generalPurpose` / `poteto-agent` / `comment-sicko` / `thermo-nuclear-*` | `swarm(action="add", ...)` (primary) or `invoke_subagent(TypeName="research" \| "self")` (single read-only) |
| `environment: "cloud"` / `cloud_base_branch` / `.cursor/worktrees/` | `swarm` `workspace: "share"` or `"branch"` (fallback `inherit` on disjoint files) |
| `AskQuestion` | `ask_question` |
| Todolist | `update_steps` (≤ 12 items, 2–6 words) + uncommitted `todo.md` |
| `/loop` / `cloud-sleeper` | `schedule` (`DurationSeconds` / `CronExpression`) + `manage_task` (or `automation` for cross-session cron; `/goal` for runtime Stop-interception) |
| `user-invocable: false` | `disable-slash-command: true` (mandatory on all 24 `principle-*` skills and internal sub-skills; AGY ignores `user-invocable: false`) |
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
2. **Apply pure methodology updates first:** Copy updated methodology skills into `plugin/skills/`, strip Cursor-only frontmatter keys, and check for newly introduced Cursor primitives. If upstream adds a new skill, ensure its directory name matches frontmatter `name`, add it to `plugin/skills/poteto-help/SKILL.md` if user-facing, and update the expected skill count in `tests/pstack-agy.test.mjs`.
3. **Port changes to AGY-native skills selectively:** Inspect diffs hunk by hunk (`git -C "$tmp/upstream" diff <pinned-sha>..HEAD -- pstack/skills/<name>`) and translate behavioral/policy updates using the table above without overwriting Antigravity's `swarm`/`run_workflow`/`invoke_subagent`, blind-isolation, or `kill`/`[done]` rules.
4. **Keep roles in sync:** If upstream adds, renames, or retires a model role, update `plugin/skills/setup-pstack/scripts/sheet.awk`, `plugin/skills/setup-pstack/SKILL.md`, the owning skill's `## Models` section, and `tests/pstack-agy.test.mjs` together.
5. **Update metadata:** Advance the pinned `sha` / `version` in `upstream.json`, update `antigravity.aligned` / `antigravity.latestChecked` (Hub version, `agy --version`, and `~/.gemini/antigravity/builtin/.checksum`) whenever syncing against new Antigravity builtin skills, bump `version` in `plugin/plugin.json` when cutting a release, and remove `$tmp`.
6. **Verify and reinstall** using the gates below before committing.

## Verification & Local Install Gates

Run all three verification layers from the `pstack-agy` repo root before considering any change or sync done:

```bash
# Layer 1 (layout, 24 KB limit, links, Cursor/Claude denylist, hook protojson)
# + Layer 2 (agy plugin validate --strict ./plugin)
# + Layer 3 (live Language Server GetAllPlugins check when ANTIGRAVITY_LS_ADDRESS is set)
node --test ./tests/pstack-agy.test.mjs

# Standalone strict loader check
agy plugin validate --strict ./plugin
```

To refresh the local Antigravity installation (`~/.gemini/config/plugins/pstack`) and re-verify Layer 3 live registration:

```bash
agy plugin uninstall pstack && agy plugin install ./plugin
node --test ./tests/pstack-agy.test.mjs
```
