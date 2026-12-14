---
name: poteto-help
description: Guides users through pstack setup, /poteto-mode, and picking the skill, playbook, or principle for a task. Type /poteto-help with a question.
disable-model-invocation: true
---

# Poteto help

Answer the user's question about pstack (Antigravity-native), hand them a prompt they can send, and link the file the answer came from. For a help question, don't start the work. The user asked how, and a pstack run spends real tokens, so let them send the prompt.

A message that asks for work, such as "use pstack to fix this bug", is not a help question. Read [`poteto-mode`](../poteto-mode/SKILL.md) and do the work under it.

This file maps questions to the installed skills and playbooks that own the answers. Read the matching source before answering. Its instructions take precedence over this map.

## Find out what they need

Infer the need from the message and the conversation. A named situation, such as "which skill reviews a PR?", goes straight to its section. If the need is still unclear, ask one multiple-choice question with `ask_question` using these options, then answer only the section they pick:

- Get set up
- Start a task with `/poteto-mode`
- Pick a skill for a situation
- Fix a run that went wrong
- Make pstack my own

Check the state that changes the answer, and mention it only when it does:

- For model or routing questions, read [`setup-pstack`](../setup-pstack/SKILL.md) and check the role lines injected at `SessionStart` from `~/.gemini/config/pstack-models.md` before saying whether defaults or overrides apply.
- No project `verify` skill under `.agents/skills/verify/` means agents have no scripted way to drive the app. Mention `/create-verification-skill` when the question is about proving a change works.
- No formal verification skill in the project means no property is checked past what tests reach. Mention `/create-formal-verification-skill` when the question is about a race, an invariant, or another case tests rarely hit. When one exists and the code it covers changed after the commit it records as last in sync, mention `/maintain-formal-verification-skill` if the question touches that code.

When no model overrides are configured and it matters, ask whether the user wants to pick models per role now. It matters when the user is new, the question is about setup or cost, or the answer depends on which models run. Ask at most once per chat. Offer two choices:

- Now: give them `/setup-pstack` to type, and answer their question too.
- Later: answer their question, and add one line saying every role inherits the active session model until they run `/setup-pstack`.

## Get set up

1. Install the plugin with `agy plugin install <path-to-pstack-agy>/plugin` (which places it under `~/.gemini/config/plugins/pstack`), manage or toggle it live at [pstack](customization://pstack), and start a new session so the `SessionStart` hook takes effect.
2. Read [`/setup-pstack`](../setup-pstack/SKILL.md) before explaining model choices, sheet loading, or automatic routing. `~/.gemini/config/pstack-models.md` configures per-role models for `swarm` workers (discovered via `swarm(action="models", all=true)`) and `session hook: off` to disable automatic routing while keeping saved model lines. `PSTACK_SESSION_HOOK=off` in the environment also turns off the routing mandate. After the model sheet, `/setup-pstack` offers once each to generate a verification skill and a formal verification skill for the project.
3. Offer a first task prompt with a goal and a check that can pass or fail, per [`references/prompting.md`](references/prompting.md).

If cost is the worry, say where the tokens go and how to spend fewer. pstack spends extra tokens on `swarm` workers and multi-model panels. Rerun `/setup-pstack` and pick cheaper models or `inherit` (so workers run on the chat's active model). A shorter panel list runs fewer workers, one for each entry. Save `/poteto-mode` for work that needs rigor.

## Start a task with `/poteto-mode`

`/poteto-mode` matches the task to a playbook, copies the playbook's steps into `todo.md` and `update_steps`, and runs the other skills as the steps need them. A good prompt states the goal and how to tell it's done. It doesn't list skills, because a hand-written sequence tends to drop or reorder steps the playbook would keep. Read [`references/prompting.md`](references/prompting.md) before you help word one.

Mid-chat, "new task" makes the mode match a fresh playbook. For delegation rules (`swarm` as primary, `invoke_subagent` as supplementary), read [poteto-mode's Subagents section](../poteto-mode/SKILL.md#subagents).

## Pick a skill

The default answer is `/poteto-mode`, which runs most of the others when its steps need them. Name a skill directly when the user wants more or less of something than the playbook gives. Read the skill before you recommend it, and give one example prompt.

| The user wants to | Skill |
|---|---|
| Do any non-trivial task with rigor | [`/poteto-mode`](../poteto-mode/SKILL.md) |
| Check that the agent understood their goal and the problem before it starts | [`/in-your-own-words`](../in-your-own-words/SKILL.md) |
| Get a prompt rewritten deeper, not bigger, before sending it | [`/sharpen`](../sharpen/SKILL.md) |
| Learn the expert words for what they're building and rewrite their description | [`/reframe`](../reframe/SKILL.md) |
| Know how code works now, or where new code should live | [`/how`](../how/SKILL.md) |
| Know why code is shaped this way, or where a number came from | [`/why`](../why/SKILL.md) |
| Understand a change or subsystem, explained plainly | [`/teach`](../teach/SKILL.md) |
| Catch up on their own recent work on a topic | [`/recall`](../recall/SKILL.md) |
| Catch up on what changed in this chat since their last message | [`/ketchup`](../ketchup/SKILL.md) |
| Catch up like `/ketchup`, in a short subtitled video of slides | [`/ketchup-video`](../ketchup-video/SKILL.md) |
| Know what a small diff could break outside itself | [`/blast-radius`](../blast-radius/SKILL.md) |
| Settle types and module shape before code that crosses a function boundary | [`/architect`](../architect/SKILL.md) |
| Get several multi-model attempts at one brief, blind-judged and grafted into the best one | [`/arena`](../arena/SKILL.md) |
| Run parallel checks over slices, or race workers via Antigravity's native `swarm` tool | [`/fanout`](../fanout/SKILL.md) |
| Have different models review a diff and try to break it with proven runs | [`/interrogate`](../interrogate/SKILL.md) |
| Fix a bug test-first when a cheap local test exists | [`/tdd`](../tdd/SKILL.md) |
| Apply TypeScript rules to `.ts` or `.tsx` work | [`typescript-best-practices`](../typescript-best-practices/SKILL.md) |
| Strip comments before review, using an independent reviewer | [`no-comments`](../no-comments/SKILL.md) |
| Clean AI tells out of prose | [`unslop`](../unslop/SKILL.md) |
| Write docs, an RFC, a README, a PR description, or a commit message to a standard | [`technical-writing`](../technical-writing/SKILL.md) |
| Hear the last reply again in plain words | [`/bro`](../bro/SKILL.md) |
| Give agents a scripted way to drive the app and prove behavior | [`/create-verification-skill`](../create-verification-skill/SKILL.md) |
| Bring a verification skill and its feature map back in line with the app | [`/maintain-verification-skill`](../maintain-verification-skill/SKILL.md) |
| Formally verify a race, invariant, or other property that tests rarely reach | [`/create-formal-verification-skill`](../create-formal-verification-skill/SKILL.md) |
| Bring a formal verification back in line after covered code changed | [`/maintain-formal-verification-skill`](../maintain-formal-verification-skill/SKILL.md) |
| Show a TLA+ model or a Lean 4 proof as Mermaid charts | [`/statechart`](../statechart/SKILL.md) |
| Vet a performance number before reporting or acting on it | [`benchmark-checklist`](../benchmark-checklist/SKILL.md) |
| Run a large or cross-cutting change, or one to review after stepping away | [`/figure-it-out`](../figure-it-out/SKILL.md) |
| Keep a decision log during a run, and cross-model review it afterward | [`show-me-your-work`](../show-me-your-work/SKILL.md) |
| Discover available `swarm` models and configure per-role overrides | [`/setup-pstack`](../setup-pstack/SKILL.md) |
| Turn their own working habits into a personal mode skill | [`/automate-me`](../automate-me/SKILL.md) |
| Turn what a finished task taught into skill edits | [`/reflect`](../reflect/SKILL.md) |
| Stop agents from repeating the same mistakes in this repo | [`/correct`](../correct/SKILL.md) |
| Audit agent-facing prose, replace enforceable rules with checks, and prune by blinded ablation | [`/no-prose`](../no-prose/SKILL.md) |
| Find their way around pstack | `/poteto-help` |

If a skill directory next to this one is missing from the table, read its frontmatter and route by its description. The `principle-*` directories are covered under principles below. Rows listed without a leading `/` are `ONLY_MODEL` skills (`disable-slash-command: true`): workflows invoke them automatically, or users can trigger them by bare name in prose.

Close calls:

- `/how` explains what the code does. `/why` explains the reasons. `/teach` runs one or both and explains the result plainly.
- `/arena` gives every worker the same brief, blind-judges them, and grafts the best parts. `/fanout` splits work into slices or a race and returns one report.
- `/interrogate` reviews the diff adversarially. `/blast-radius` looks for breakage outside the diff and proves the one fact that makes the change safe.
- `/recall` rebuilds context across recent chats. `/ketchup` covers only this chat since the user's last message. Resuming one specific chat or branch is the Session pickup playbook.
- `/figure-it-out` designs one rigorous run. The Autonomous run playbook drives one task to a finish condition.
- `/correct` starts from recurring agent mistakes and encodes fixes. `/no-prose` audits existing docs, rules, and skills top-down and deletes prose that fails blinded ablation.

## Pairing with Antigravity built-in slash commands

Antigravity ships built-in runtime commands that pair cleanly with `pstack` rather than competing with it:

| Antigravity command | Pair or split with `pstack` |
|---|---|
| `/grill-me` | Run `/grill-me` first to settle ambiguous product/edge-case decisions one question at a time, then hand off to `/architect` or `/poteto-mode`. |
| `/plan` | `/plan` produces a reviewable `Implementation Plan` artifact and Plan-Execute gates; `/poteto-mode` supplies execution playbooks, `todo.md`, principles, and verification bars. |
| `/btw` | Ask `/btw` for quick, zero-pollution read-only side facts while a main task runs; use `/how`, `/why`, or `/teach` for deep subsystem walkthroughs or history archaeology. |
| `/learn` | Use `/learn` to capture a single quick session correction into a rule or skill; use `/reflect` for full-transcript mining with `Accepted`/`Rejected`/`Backlog` triage and safe plugin overrides, and `/correct` to prevent repeat bugs via architecture, types, and lints. |
| `/goal` | Pair `/goal` (runtime Stop-interception until evidence-backed completion) with `/poteto-mode`'s Autonomous run playbook (verifiable exit predicate and `show-me-your-work` decision trail). |
| `/schedule` & `/automation` | Use `schedule` / `/schedule` for in-session timers (used by `/babysit`) and Antigravity's built-in `automation` skill for standing cross-session cron jobs (supports `--reuse-conversation` for stateful recurring `/maintain-verification-skill` audits and delivery verification). |
| `/boost` & `/teamwork` | Paid-plan black-box multi-agent pipelines; use `/poteto-mode`, `/fanout`, `/arena`, and `/interrogate` for free, configurable, cross-family blind panels and transparent playbooks. |

## Playbooks and principles

Playbooks are step lists inside `/poteto-mode`, not skills, so they have no slash command. Inside `/poteto-mode`, describing the task picks one, and these phrases name one directly:

- "babysit this pr" or "check on pr 123" runs Babysit. It drives the PR to merge-ready and stops there. It doesn't merge unless the user asks to merge, land, or ship.
- "land the stack" runs Shipping.
- "take over this branch" runs Session pickup.
- "pause safely" runs Pause safely.
- "full autopilot on this queue" runs [Autopilot-full](../poteto-mode/playbooks/autopilot-full.md). "stack them, don't ship" runs [Autopilot-stack](../poteto-mode/playbooks/autopilot-stack.md). Read the selected playbook's merge rules before explaining what runs unattended.
- "run the eval playbook" runs Eval.

Without `/poteto-mode`, a phrase such as "babysit this pr" can start pstack's standalone [`/babysit`](../babysit/SKILL.md) skill instead. The [Playbooks section](../poteto-mode/SKILL.md#playbooks) lists every playbook and when it applies. Read [Babysit](../poteto-mode/playbooks/babysit.md) or [Shipping](../poteto-mode/playbooks/shipping.md) for the PR workflow.

For work that spans phases or stacked PRs, asking `/poteto-mode` for a plan runs the [Multi-phase plan playbook](../poteto-mode/playbooks/multi-phase-plan.md), which writes the plan and doesn't implement it. For a design question, the Prototype playbook or `/architect` settles it in code first.

Principles are one-rule skills that `/poteto-mode` reads and cites in its replies. The user rarely invokes one directly; they steer with the names instead, as in "apply prove it works. show me the real output." The [Principles index](../poteto-mode/SKILL.md#principles) lists them.

## Fix a run that went wrong

| Symptom | Fix |
|---|---|
| The mode stopped applying after a few turns | Check that `pstack` is enabled (`agy plugin list`) and `session hook: off` is not set in `~/.gemini/config/pstack-models.md`. Invoke `poteto-mode` explicitly if needed. |
| A question got treated as the next step of the last task | Say "new task", or say the turn doesn't need the mode. |
| A new model choice had no effect | Start a fresh session so `SessionStart` re-reads `~/.gemini/config/pstack-models.md`, and check whether the hook reported any ignored role lines. |
| Runs cost more than expected | See the cost paragraph under Get set up. |
| Parallel workers overwrote each other | Use `workspace: "share"` or `"branch"` on `swarm(action="add", ...)` for writing workers. |
| Leftover `swarm` workers stayed around | Check `swarm(action="status")` and `swarm(action="kill", name=...)` finished workers after landing their edits. |
| An overnight run moved but finished nothing | Read [Autonomous run](../poteto-mode/playbooks/autonomous-run.md) and give the run a check that can pass or fail. |
| The reply claims success from a green build | Ask for the real command, flow, stored value, or profile. That's the prove-it-works principle. |

For a run that drifts, [`references/prompting.md`](references/prompting.md) has one-line steers, and [`references/recipes.md`](references/recipes.md) has prompts to adapt.

## Make pstack my own

- [`/automate-me`](../automate-me/SKILL.md) drafts a personal mode skill from the user's own history, to use alongside `/poteto-mode`.
- [`/reflect`](../reflect/SKILL.md) after a session turns its lessons into skill edits the user approves.
- `/poteto-mode write a skill for <workflow>` runs the authoring playbook. The eval playbook tests a skill change blind.
- Fix a misbehaving skill in its own PR, not inside the feature work where it went wrong.

## Reply

Lead with the answer. Give at most one example prompt in a code block, adapted from [`references/recipes.md`](references/recipes.md) when one fits, then the link to that file. Keep it short unless the user asked for the whole map.
