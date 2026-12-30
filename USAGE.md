# pstack-agy User Guide

[English](USAGE.md) | [简体中文](USAGE.zh-CN.md)

`pstack-agy` is an Antigravity-native extraction of [pstack](https://github.com/cursor/plugins/tree/main/pstack), bundling all 69 skills, playbooks, engineering principles, and the `SessionStart` hook directly on Antigravity's native `swarm`, `run_workflow`, and `invoke_subagent` primitives.

---

## 1. Installation & Scope

### Option A: Global Installation (Recommended)

```bash
# Validate the plugin bundle against Antigravity's strict loader
agy plugin validate --strict ./plugin

# Install globally to ~/.gemini/config/plugins/pstack
agy plugin install ./plugin
```

- Once installed globally, `pstack` is active across all workspaces on your machine.
- Toggle or manage it live in the Customizations UI (`customization://pstack`, no restart needed) or via CLI:
  `agy plugin list` / `agy plugin enable pstack` / `agy plugin disable pstack` / `agy plugin uninstall pstack`.

### Option B: Project-Only Installation

To enable `pstack` in a single repository only, **do not** use `agy plugin install`:

- **Place directly in the repo:** Copy the `plugin/` contents to `.agents/plugins/pstack/` in your repository root (with `plugin.json` directly inside).
- **Register via `.agents/plugins.json`:** Create `.agents/plugins.json` in your repository root and list parent directories under `entries` (Antigravity scans each entry one level deep for subdirectories containing `plugin.json`; `.agents/plugins.json` and `.agents/skills.json` also support `inherits`, `include_only`, and `exclude`).
- **User-global cross-tool skills:** In addition to `~/.gemini/config/skills/`, Antigravity discovers user-global skills under `~/.agents/skills/` (`~/.gemini/config/` wins on name collisions).

---

## 2. Initial Setup (`/setup-pstack`)

After installing and enabling the plugin, **start a new session** so the `SessionStart` hook runs, then run:

```text
/setup-pstack
```

`/setup-pstack` will:

1. Call `swarm(action="models", all=true)` and run `setup-pstack/scripts/probe-cli-models.sh` to discover concrete models and reasoning effort levels across Antigravity and local external CLIs (Codex CLI live; `claude-cli` reserved as `planned`).
2. Walk you through assigning per-role models in `~/.gemini/config/pstack-models.md`:
   - **Single-worker roles** (`feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb`, `judgment and prose`, `strongest judgment`, `fanout workers`, `thermos reviewers`, `no-comments reviewer`) default to `inherit` (your active session model).
   - **Multi-model panel roles** (`arena runners`, `arena cross-judge pool`, `interrogate reviewers`) accept comma-separated model lists—ideally spanning at least two distinct model families.
   - **Optional external CLI bridge (`cli bridge`):** When `codex` is installed, you can include `codex:<slug>(<effort>)` tokens (for example, `codex:gpt-6.2-astra(high)`) and pair them with a cheap `cli bridge` native model (such as `gemini-4-hydrogen-low`) that acts as a pure-forwarder `swarm` wrapper.
3. Let you choose whether `SessionStart` auto-routes non-trivial work into `poteto-mode`:
   - `session hook: on` (default): injects the `poteto-mode` routing mandate and checked role lines.
   - `session hook: off` (or env var `PSTACK_SESSION_HOOK=off`): disables automatic `poteto-mode` routing while keeping saved per-role model overrides.

> Note: `~/.gemini/config/pstack-models.md` sits behind Antigravity's protection boundary, so agent tools cannot write it directly. `/setup-pstack` prints the full file content (or a shell command) for you to save. Start a new session afterward so `SessionStart` loads it.

---

## 3. Trigger Model (3 Tiers at a Glance)

All 69 skills follow Antigravity's native tri-state visibility model to keep the `/` menu focused and preserve your 20,000-token global customization budget:

| Tier | Count | Visible in `/` Menu | Auto-Triggered by Model (`<skills>`) | How to Use |
| --- | :---: | :---: | :---: | --- |
| **Dual-Trigger Core (`BOTH`)** | **16** | Yes | Yes | Type `/<name>` explicitly **or** describe the task in plain language (English or Chinese). |
| **Slash-Only (`ONLY_SLASH`)** | **17** | Yes | No (`disable-model-invocation: true`) | Consumes zero `<skills>` token budget and never fires accidentally. **Must** invoke with `/<name>`. |
| **Implicit & Routed (`ONLY_MODEL`)** | **36** | No (`disable-slash-command: true`) | Yes | 12 internal sub-skills + 24 `principle-*` rules. Triggered automatically by upper workflows (`poteto-mode`, `/babysit`, `/thermos`), by matching context, or deterministically by naming the bare English skill name in your prompt (without a leading `/`). |

- **`SessionStart` auto-routing:** When a task touches multiple files, changes a called signature, involves a design/architecture choice, or investigates an unknown bug or performance issue, `SessionStart` routes the model into `poteto-mode`, which loads the matching playbook and required `ONLY_MODEL` sub-skills and principles. When intent is already specific, `SessionStart` routes directly to `tdd`, `architect`, `how`, `why`, `arena`, `interrogate`, or `fanout`.
- **Deterministic call for any `ONLY_MODEL` skill:** Even without a `/` entry, all 36 `ONLY_MODEL` skills stay in `<skills>`. Mentioning the exact bare English name (for example, `"verify these numbers using benchmark-checklist"` or `"apply principle-prove-it-works"`) reliably loads it.

---

## 4. Everyday Workflow (`/poteto-mode`) & Antigravity Built-In Command Pairing

### Using `/poteto-mode`

For most non-trivial engineering tasks, state your **goal** and **done check** instead of manually chaining skills:

```text
/poteto-mode <your goal>. Done means <verifiable check>.
```

- **Bug fix:** `/poteto-mode <symptom>. Repro first, then fix and verify.`
- **Feature:** `/poteto-mode add <behavior>. Keep <existing output> byte-identical. Verify both.`
- **Refactor:** `/poteto-mode move <code> into one module with zero behavior change. Record current output first and prove it stays unchanged.`
- **Performance:** `/poteto-mode <operation> takes <time> on <fixture>. Trace the measured cause, fix it, and show before/after numbers.`
- **PR babysit / landing:** `/poteto-mode babysit this pr` or `/poteto-mode land the stack`.
- **Switch topics mid-chat:** Start with `new task` so `/poteto-mode` matches a fresh playbook.
- **Unsure what to pick?** Run `/poteto-help <question>`—it recommends a skill and gives a ready-to-send prompt without editing files or spawning workers.

### Pairing with Antigravity Built-In Slash Commands

Antigravity's built-in runtime commands complement `pstack` cleanly:

| Built-In Command | How It Pairs with `pstack` | Copy-Paste Example |
| --- | --- | --- |
| `/grill-me` | Interviews you one question at a time (`ask_question`) to settle product/edge-case ambiguity before `/architect` or `/poteto-mode` sketches code. | `/grill-me Add per-user rate limiting` -> then `/architect Settle the rate-limiter interfaces` |
| `/plan` | Runs read-only discovery and produces a reviewable `Implementation Plan` artifact; `/poteto-mode` supplies execution playbooks, `todo.md`, principles, and live proof gates. | `/plan /poteto-mode Migrate auth cookies to OAuth2 and keep existing CLI flags working` |
| `/btw` | Forks your conversation to answer quick read-only side questions with zero main-context pollution; save `/how`, `/why`, and `/teach` for deep walkthroughs. | `/btw Which config file controls the hook timeout?` |
| `/learn` | Captures a single quick correction into a workspace rule or skill; use `/reflect` for full-transcript mining and `/correct` for architecture/type/lint prevention. | `/learn always run vitest with --pool=forks in this repo` |
| `/memory` | Reviews, updates, or deletes what the agent remembers across chats; distinct from `/learn` (repo rule/skill), `/reflect` (full-transcript mining), and `/correct` (structural prevention). | `/memory Summarize what you remember about my preferences and remove outdated entries` |
| `/goal` | Runtime Stop-interception until evidence-backed completion; pair with `/poteto-mode` (`Autonomous run` playbook) for verifiable predicates and a decision trail. | `/goal /poteto-mode Fix every failing integration test in tests/api/ and log each iteration` |
| `/schedule` & `/automation` | `schedule` / `/schedule` handles in-session timers and polling (used inside `/babysit`); `/automation` creates cross-session cron sidecars (disabled by default via `<automation-card>` until enabled; supports `--model=flash_lite|flash|pro`, conditional pre-gate scripts, `--reuse-conversation`, and delivery verification). | `/automation Every Monday at 9am run /maintain-verification-skill on this repo` |
| `/boost` & `/teamwork` | Paid-plan black-box multi-agent pipelines; use `/poteto-mode`, `/fanout`, `/arena`, and `/interrogate` for free, configurable, cross-family blind panels. | `/interrogate Review my current branch diff with models from two families` |

---

## 5. Complete 69-Skill Reference

### 5.1 Dual-Trigger Core Workflows (16 `BOTH`)

Available both as `/<name>` commands and via natural-language prompts.

| Skill | Purpose | Explicit `/command` Example | Implicit Natural-Language Example |
| --- | --- | --- | --- |
| `/poteto-mode` | End-to-end engineering workflow with playbooks, `todo.md`, principles, and real-artifact proof. | `/poteto-mode Fix the cache race. Repro first, then verify under load.` | `Fix the cache race across loader.ts and cache.ts; reproduce it first and prove the fix.` |
| `/architect` | Design types, signatures, and module boundaries before writing cross-boundary code. | `/architect Design the plugin loader interfaces before editing` | `Before changing code across these three modules, sketch the types and function signatures first.` |
| `/arena` | Run competing solutions across distinct model families in isolation, blind-judge, and graft the winner. | `/arena Build 3 rate-limiter designs and graft the best one` | `Give me competing attempts from different models on this parser redesign, blind-judge them, and combine the best parts.` |
| `/fanout` | Fan out parallel vertical slices or worker races via `swarm` (or `run_workflow` for 6+ homogeneous items). | `/fanout Check every package under packages/ against its test script` | `Fan out one worker per package under packages/ to run its checks and return one summary table.` |
| `/interrogate` | Adversarial cross-family diff/design review where only findings proven by a real run survive. | `/interrogate Stress-test my current branch diff; report only proven failures` | `Tear apart my branch diff from multiple angles and only report bugs you actually reproduced.` |
| `/tdd` | Write a failing test first and fix behind it when a cheap local test path exists. | `/tdd Fix this date-parsing off-by-one test-first` | `There is a fast unit test for this parser bug—write a failing test first, then fix it.` |
| `/how` | Trace how a subsystem works at runtime or where new code belongs in one read-only pass. | `/how How does the session hook validate model names?` | `How does the plugin loader resolve workspace overrides right now, and where should a new check live?` |
| `/why` | Explain design rationale, historical tradeoffs, or thresholds from git/PR/issue records. | `/why Why does poteto-mode forbid custom plugin agents?` | `Why did we pick a 24,000-byte skill limit and rename swarm to fanout? Cite commits or docs.` |
| `/teach` | Combine `how` and `why` into a plain-language, step-by-step explanation (Mermaid, images, or `generative_ui`). | `/teach Explain the swarm board protocol so I can modify it safely` | `Help me really understand how the hook pipeline works and why it was built that way.` |
| `/recall` | Reconstruct recent work context via `ConversationService/ListConversations`, transcripts, and shared records. | `/recall My auth refactor work from the last 5 days` | `Catch me up on what I was working on for the plugin validator last week.` |
| `/reflect` | Mine the active `transcript.jsonl` (including compacted turns) for durable skill edits with approval gates. | `/reflect Capture what went wrong with the sandbox check` | `Reflect on this whole session and propose durable skill edits in Accepted / Rejected / Backlog.` |
| `/correct` | Prevent recurring agent mistakes at the highest leverage level: architecture, types, lints, tests, then docs. | `/correct Stop agents from breaking the 24 KB skill ceiling` | `We keep repeating the same mistakes in this repo—encode structural checks so agents cannot repeat them.` |
| `/babysit` | Watch an open PR (`gh` + `schedule`)—fix failing CI, resolve conflicts, triage reviews to merge-ready. | `/babysit Watch PR #42 until checks and reviews are green` | `Shepherd my open PR #42 to merge-ready: fix CI failures and straightforward review comments.` |
| `/blast-radius` | Audit what a small diff could break outside itself and prove the invariant with a real run. | `/blast-radius What could making parseSheet public break?` | `I only changed 10 lines—check the blast radius outside this diff and prove it is safe.` |
| `/figure-it-out` | Design an auditable, hypothesis-driven playbook for large migrations or unattended multi-part runs. | `/figure-it-out Migrate all legacy config readers to v2 schema` | `This cross-cutting migration does not fit a standard template—design an auditable playbook and execute it.` |
| `/make-pr-easy-to-review` | Clean noisy commit history, improve PR description, and add reviewer guidance without changing behavior. | `/make-pr-easy-to-review Tidy my branch commits and PR body` | `My branch history is messy—clean up the commits and annotate the diff so it is easy to review without changing behavior.` |

### 5.2 Slash-Only Commands (17 `ONLY_SLASH`)

All 17 set `disable-model-invocation: true`: they consume **zero `<skills>` tokens** and **never auto-trigger**—type the `/command` directly.

| Command | Purpose | Example |
| --- | --- | --- |
| `/setup-pstack` | Discover Antigravity `swarm` + external CLI (`codex`) models/efforts, configure `~/.gemini/config/pstack-models.md`, and toggle `session hook`. | `/setup-pstack` |
| `/poteto-help` | Interactive guide to pick the right skill, playbook, or prompt without starting execution. | `/poteto-help Which skill should I use before opening a risky PR?` |
| `/sharpen` | Deepen a vague request (expert method, rawest sources, independent proof) and rewrite your prompt. | `/sharpen Audit our caching layer` |
| `/bro` | Restate the previous reply in plain, jargon-free language. | `/bro` |
| `/reframe` | Teach expert domain terms for what you are building and rewrite your problem description with them. | `/reframe A tool that checks if our markdown links still point to real files` |
| `/in-your-own-words` | Make the agent restate your goal and problem before touching anything so misreadings surface early. | `/in-your-own-words <long or messy requirement>` |
| `/ketchup` | Catch you up on what changed in this chat since your last message and list every decision waiting on you. | `/ketchup` |
| `/ketchup-video` | Same catch-up as `/ketchup`, delivered as a short subtitled slide video plus waiting action items. | `/ketchup-video` |
| `/statechart` | Model-check TLA+ (TLC) or inspect Lean 4 proofs and render shortest counterexample / lemma Mermaid charts. | `/statechart Check specs/Lock.tla and show any counterexample path` |
| `/no-prose` | Audit agent-facing markdown, replace enforceable rules with lints/tests, and prune remaining prose by blinded ablation. | `/no-prose Audit plugin/skills/poteto-mode/SKILL.md` |
| `/thermos` | Launch `thermo-nuclear-review` and `thermo-nuclear-code-quality-review` in parallel via `swarm`, then synthesize. | `/thermos Audit my current branch before merge` |
| `/what-did-i-get-done` | Summarize your authored git commits over a chosen time window into a concise update. | `/what-did-i-get-done Summarize my commits from the past 7 days` |
| `/automate-me` | Draft or update a personal `*-mode` skill from your working habits and recent transcripts. | `/automate-me Draft a personal mode skill from my last 10 sessions` |
| `/create-verification-skill` | Generate a project-local `.agents/skills/verify/` skill that drives your UI/CLI/service like a real user. | `/create-verification-skill` |
| `/maintain-verification-skill` | Audit and sync an existing `verify` skill and feature map against source changes via parallel readers + live pass. | `/maintain-verification-skill` |
| `/create-formal-verification-skill` | Generate a formal verification skill (TLA+, Lean 4, Kani, etc.) for races, retries, parsers, or invariants. | `/create-formal-verification-skill Prove retry idempotency in queue.rs` |
| `/maintain-formal-verification-skill` | Sync an existing formal verification model/proof after verified code changes and distinguish model drift from real bugs. | `/maintain-formal-verification-skill` |

### 5.3 Implicit & Routed Skills (36 `ONLY_MODEL` — Hidden from `/` Menu)

All 36 set `disable-slash-command: true`: they do not appear in `/` autocomplete, but remain in `<skills>`. Trigger them via upper-level workflows, natural language matching their scope, or by naming the bare English skill name (without `/`).

#### 5.3.1 Internal Sub-Skills (12)

| Skill Name (Bare) | Purpose | Upper-Level Router | Implicit Natural-Language Example | Deterministic Bare-Name Example |
| --- | --- | --- | --- | --- |
| `benchmark-checklist` | Vet perf numbers for bottlenecks, tuning, limits, errors, repeatability, and real work. | `poteto-mode` (`perf-issue`, `hillclimb`) | `I measured a 2.4x speedup on the benchmark—check whether this number is trustworthy.` | `Vet these latency numbers using benchmark-checklist before I report them.` |
| `typescript-best-practices` | Strict TS patterns (discriminated unions, branded types, boundary parsing, no unsafe `as`). *(Fires when reading/editing `.ts`/`.tsx` files, not standalone pasted snippets.)* | `principle-type-system-discipline` | `Read src/loader.ts and review its TypeScript type design and error narrowing.` | `Review src/loader.ts against typescript-best-practices.` |
| `unslop` | Strip AI tells, filler phrases, and inflated prose from replies and docs. | `poteto-mode`, `/teach`, `/recall`, `/babysit`, `technical-writing` | `Rewrite this release note to strip AI buzzwords and filler.` | `Pass this draft through unslop before sending.` |
| `technical-writing` | Diátaxis structure, Google developer style, STE, Global English, Simplified Technical Chinese, edit-fidelity guardrails, and prose/doc-drift check scripts. | `poteto-mode` | `Draft a developer README and PR description standard for this CLI tool.` | `Review docs/architecture.md using technical-writing.` |
| `thermo-nuclear-review` | Deep branch audit for bugs, security flaws, breaking changes, devex regressions, and gate leaks. | `/thermos` | `Audit this branch diff thoroughly for security holes, regressions, and feature-gate leaks.` | `Run thermo-nuclear-review on the branch diff.` |
| `thermo-nuclear-code-quality-review` | Strict maintainability audit for abstraction bloat, giant files, and spaghetti conditionals. | `/thermos` | `Audit my branch for giant-file growth, leaky abstractions, and maintainability rot.` | `Run thermo-nuclear-code-quality-review on the changed files.` |
| `fix-ci` | Inspect failing PR checks and external check logs, then apply minimal root-cause fixes. | `/babysit` | `My PR has failing CI checks—diagnose the failure logs and fix the root cause.` | `Use fix-ci to resolve the failing checks on PR #42.` |
| `fix-merge-conflicts` | Resolve merge conflicts non-interactively and validate build and tests. *(Most reliably triggered via `/babysit` or bare name.)* | `/babysit` | `Run git merge main, resolve the conflicts non-interactively, and verify tests pass.` | `Follow fix-merge-conflicts to resolve the branch conflicts.` |
| `get-pr-comments` | Fetch and summarize review comments and threads from the active pull request. | `/babysit` | `Fetch and summarize all open review comments on the current PR.` | `Use get-pr-comments to summarize feedback on this PR.` |
| `deslop` | Clean AI-generated code slop, dead defensive checks, and style noise before commit. | `poteto-mode` (`opening-a-pr`, `autopilot-full`) | `Clean up AI-generated comment noise and redundant guards in my diff before committing.` | `Run deslop on the current branch diff.` |
| `no-comments` | Independent `swarm` reviewer strips unnecessary comments and suggests structural encodings. | `poteto-mode` (`autopilot-full`) | `Review the diff to remove redundant comments and keep only non-obvious why comments.` | `Run no-comments on my staged changes.` |
| `show-me-your-work` | Keep a TSV decision log (`what`, `why`, `evidence`, `result`) for autonomous runs and review it. | `poteto-mode` (`autonomous-run`, `autopilot-full`, `hillclimb`), `/figure-it-out` | `Run this multi-step migration unattended and log every decision in a reviewable TSV trail.` | `Track this run with show-me-your-work.` |

#### 5.3.2 Engineering Principles (24 `principle-*` Skills)

Grouped by category as in `poteto-mode/SKILL.md`. Mention any bare name in prose (or let `poteto-mode` select it automatically) to enforce it.

| Group | Principle Name (Bare) | Purpose | One-Sentence Bare-Name Trigger Example |
| --- | --- | --- | --- |
| **Core** | `principle-laziness-protocol` | Bias toward deletion and the smallest diff; avoid unneeded abstractions or signal threading. | `Trim this refactor with principle-laziness-protocol.` |
| **Core** | `principle-foundational-thinking` | Settle core types, data structures, and concurrency ownership before writing logic. | `Apply principle-foundational-thinking to design the state model first.` |
| **Core** | `principle-redesign-from-first-principles` | Integrate new requirements cleanly as if foundational from day one instead of bolting on patches. | `Use principle-redesign-from-first-principles rather than patching around the old API.` |
| **Core** | `principle-attack-the-premise` | Stop after 2 failed fixes sharing one premise; write down and test the premise directly. | `Two attempts failed the same gate—apply principle-attack-the-premise.` |
| **Core** | `principle-subtract-before-you-add` | Remove dead code, redundant validators, and stub references before building new behavior. | `Follow principle-subtract-before-you-add before adding the new handler.` |
| **Core** | `principle-minimize-reader-load` | Reduce indirection layers, collapse one-caller wrappers, and shrink mutable scope. | `Simplify this call chain under principle-minimize-reader-load.` |
| **Core** | `principle-outcome-oriented-execution` | Converge on the target architecture during rewrites instead of keeping throwaway compatibility shims. | `Apply principle-outcome-oriented-execution for this phase boundary.` |
| **Core** | `principle-experience-first` | Choose user delight over implementation convenience; ship fewer polished features over rough ones. | `Weigh this UX tradeoff using principle-experience-first.` |
| **Core** | `principle-exhaust-the-design-space` | Build 2–3 competing prototypes for novel UI or architecture choices and compare side by side. | `Use principle-exhaust-the-design-space to prototype three layouts first.` |
| **Core** | `principle-build-the-lever` | Build a reusable script, codemod, or generator instead of doing non-trivial work by hand. | `Apply principle-build-the-lever and write a verification script instead of manual checks.` |
| **Architecture** | `principle-model-the-domain` | Encode stateful or branching logic into explicit state machines, tables, or typed models. | `Replace these scattered flags using principle-model-the-domain.` |
| **Architecture** | `principle-boundary-discipline` | Concentrate validation and error adapters at system boundaries; keep core logic pure. | `Apply principle-boundary-discipline at the HTTP and CLI edges.` |
| **Architecture** | `principle-type-system-discipline` | Make illegal states unrepresentable, brand primitives, exhaust variants, derive from schemas. | `Tighten these interfaces with principle-type-system-discipline.` |
| **Architecture** | `principle-make-operations-idempotent` | Ensure commands, lifecycle steps, and loops converge cleanly amid crashes and retries. | `Apply principle-make-operations-idempotent to the installer step.` |
| **Architecture** | `principle-migrate-callers-then-delete-legacy-apis` | Migrate every caller and delete the legacy internal API in the same wave. | `Follow principle-migrate-callers-then-delete-legacy-apis for the v2 helper.` |
| **Architecture** | `principle-separate-before-serializing-shared-state` | Eliminate shared mutable files/branches/state among concurrent workers before serializing. | `Apply principle-separate-before-serializing-shared-state to parallel test outputs.` |
| **Verification** | `principle-prove-it-works` | Verify against the real artifact (run, output, UI, stored value), never "it compiles" or mocks alone. | `Apply principle-prove-it-works and show real CLI output.` |
| **Verification** | `principle-fix-root-causes` | Trace symptoms back to the first failure point; add a guard only for legitimate states. | `Use principle-fix-root-causes instead of adding a null fallback here.` |
| **Verification** | `principle-sequence-verifiable-units` | Break sweeps and PR stacks into small units that each end in a passing check before the next. | `Apply principle-sequence-verifiable-units to order this migration.` |
| **Verification** | `principle-test-behavior-not-implementation` | Assert user-observable behavior so tests catch broken behavior and survive internal refactors. | `Rewrite this suite under principle-test-behavior-not-implementation.` |
| **Verification** | `principle-explain-the-number` | Identify what limits a measured speedup/latency/score and verify it measured the intended work. | `Apply principle-explain-the-number before accepting this throughput chart.` |
| **Delegation** | `principle-guard-the-context-window` | Route bulky reads, long transcripts, and fan-out work to subagents; keep tight summaries in main. | `Apply principle-guard-the-context-window when scanning all test logs.` |
| **Delegation** | `principle-never-block-on-the-human` | Proceed on reversible work and present the result rather than asking "should I do X?". | `Follow principle-never-block-on-the-human for these reversible cleanups.` |
| **Meta** | `principle-encode-lessons-in-structure` | Encode recurring rules as lints, types, metadata flags, or tests instead of repeating prose. | `Apply principle-encode-lessons-in-structure and add a test gate.` |

---

## 6. Antigravity Orchestration Model & Native Integrations

`pstack-agy` uses Antigravity's three native orchestration primitives without shipping custom `plugin/agents/` (avoiding 4x custom-agent quota billing):

1. **`swarm` (Primary — `swarm`, `post_message`, `read_board`, `swarm_wait`):**
   - **Sizing & verifier tiers (`native_swarm_sizing` / `native_swarm_coordination`):** The coordinator handles small, sequential, or tightly coupled edits (and final build/test runs on unowned files) directly when faster than cold-starting a worker, avoiding redundant read-only scout waves. Coupled 1–3 file delegated tasks default to `1` worker on `workspace: "inherit"` (no verifier); `2` workers have the coordinator run cross-slice integration/regression checks directly; `3+` workers scale vertical slices on `workspace: "share"` (or `"branch"`) with a dedicated parallel `verifier`, having the entrypoint owner land a runnable `[checkpoint]` early and integrate incrementally.
   - **Warm context, Channels, & board display:** Pass `fork: "<member>"` (or `"coordinator"`) to `swarm(action="add", ...)` for warm-context investigation splits/replacements, end the creation turn with the exact `open_board` line when non-empty, and use Channels (`swarm(action="channel", op="create"|"subscribe"|"archive")`, `@#channel`) on large multi-area swarms (8+ workers) so `main` stays quiet. Members can also self-switch models via `swarm(action="model", ...)` and inspect `quota_resets` / `quota_note` (AI credits).
   - **Worker tool boundary:** `swarm` workers have core tools *minus subagents, direct messaging, plugins, and MCP servers*. Keep MCP-dependent sweeps (such as `/recall` shared records or `/why` issue-tracker history) on the coordinator or read-only `invoke_subagent(TypeName="self")`.
   - **Swarm UI & stall monitor:** `swarm_pane` (`<appData>/brain/<cid>/.system_generated/swarm/plan.json`, kept strictly free of candidate/finding details in `arena`/`interrogate`) replaces `swarm_narrator` — do not add a `narrator` worker unless asked; optionally add a `monitor` worker (`swarm_monitor` + `schedule` with `IsDaemon: true`) on `2+`/long-running swarms.
   - Upstream `skills/swarm` is permanently renamed to `/fanout` to prevent collision with Antigravity's built-in `/swarm`.
2. **`run_workflow` (Structured Batch):** Used for same-model-tier (`inherit`, `flash_lite`, `flash`, `pro`) high-fan-out sweeps (6+ homogeneous items) needing structural isolation and strict JSON `schema` outputs; also supports stateful multi-turn `agent()` (`a = agent(...)`; `await a(prompt, schema)`), `with_budget(...)` / `tokens_used()` (`BudgetExceeded`) to bound token, agent, and wall-clock budgets, `await trajectory(...)` for reading earlier conversation steps, and `call_tool` + `WaitMsBeforeAsync`.
3. **`invoke_subagent` (Supplementary):** Used for built-in `browser` (live UI driving), `image-generator` (diagrams), single-pass read-only `research` (`/how`), and read-only `self` helpers with shell/MCP access (`/why`, `/recall` shared records, `session-pickup`).
4. **Other Antigravity-native bridges:**
   - `/recall` and `session-pickup` query local `ConversationService/ListConversations` first to scope top-level workspace conversations before reading `transcript.jsonl`.
   - `/teach` supports `generative_ui` (`<agent-embed>` <= 450px inline widgets or standalone HTML artifacts) alongside Mermaid and `image-generator`.

---

## 7. Troubleshooting & Maintainer Verification

- **Edits to `~/.gemini/config/pstack-models.md` did not take effect:** Start a **fresh session** so `SessionStart` reloads and injects the updated sheet.
- **Why are `deslop`, `unslop`, or `principle-*` missing from `/` autocomplete?** By design (36 `ONLY_MODEL` skills), internal sub-skills and `principle-*` rules are hidden from `/` via `disable-slash-command: true`. Mention the bare English name in your prompt (e.g. `run deslop` or `apply unslop`) or run `/poteto-mode`, `/babysit`, or `/thermos`.
- **Token usage is higher than expected:** Multi-model panels (`/arena`, `/interrogate`, `/thermos`) and parallel `swarm` workers spend extra quota. Rerun `/setup-pstack` to use `inherit` or lighter models, shorten panel lists, and reserve `/poteto-mode` for non-trivial tasks.
- **Keep model overrides without automatic `poteto-mode` routing:** Set `session hook: off` in `~/.gemini/config/pstack-models.md` or export `PSTACK_SESSION_HOOK=off`.
- **Maintainer verification gates:**
  ```bash
  node --test ./tests/pstack-agy.test.mjs
  agy plugin validate --strict ./plugin
  ```
