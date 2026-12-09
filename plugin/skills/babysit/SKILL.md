---
name: babysit
description: Watch an open PR — fix failing CI, handle straightforward review comments, and drive it to a mergeable state. Use after opening a PR when the user wants the agent to shepherd it without re-prompting.
---

# Babysit a PR

A loop over `gh` CLI (via `run_command`) plus Antigravity's `schedule` tool for pacing re-checks.

Inside `poteto-mode`, the **Babysit** playbook ([`../poteto-mode/playbooks/babysit.md`](../poteto-mode/playbooks/babysit.md)) supersedes this skill: it owns mode declaration, the merge frontier, stack safety, and the `watch-pr` watcher. This skill stays the standalone `/babysit` entry point for a single PR outside a `poteto-mode` run.

## When to use

- There's an open PR and the user explicitly wants it kept green, and you are not already inside a `poteto-mode` run (the playbook owns that case).
- The user invokes `/babysit` directly.
- A worker or subagent that opens a PR does NOT babysit — return to the coordinator and let the coordinator decide.

## Steps

1. **Fetch PR state.**

   ```bash
   gh pr view <number> --json number,title,state,mergeable,reviewDecision,statusCheckRollup,mergeStateStatus,comments,reviews
   ```

   When `gh pr view` fails with a GraphQL refusal, take status from the watcher at `skills/poteto-mode/scripts/watch-pr/watch-pr` under the installed plugin, with `--owner <owner> --repo <repo> --pr <number> --status-only`. It reads the PR over REST there. In the row of its JSON, a conflict is `facts.mergeable` `CONFLICTING`, failing checks are listed in `ci.failed`, and unresolved review threads are in `threads`. Read comments, reviews, and CI logs with the REST commands in [REST PR reads](../poteto-mode/references/cloud-session-pr-reads.md).

2. **Triage in priority order.**
   - Merge conflicts (`mergeStateStatus == DIRTY`): run the **fix-merge-conflicts** skill. Force-push only if the branch is yours and not shared.
   - Failing checks (`statusCheckRollup` entries with `conclusion: FAILURE`): run the **fix-ci** skill. Root-cause the failure; fix the underlying code or test; commit; push.
   - Review comments: run the **get-pr-comments** skill for the summary, then act only on feedback you actually agree with. When a comment has a single mechanical answer — a rename, a guard clause, a formatting nit — make the edit and quote the comment in the commit message. When it hinges on a judgement call, or you can't tell what's being asked, don't guess: leave it and reply with what you would have done.
   - Review-bot comments (Bugbot and similar automation): classify fix/dismiss/ask before acting, per [`bugbot-triage.md`](../poteto-mode/references/bugbot-triage.md). Ask by default on security, data, and high-severity findings.

3. **Loop.** Use Antigravity's `schedule` tool (`DurationSeconds` for one-shot wait or `CronExpression` for recurring checks) to pace re-checks, and end your turn to wait for notifications (never `sleep` in shell). Pick the interval from what you're watching:
   - Active CI run: poll `gh pr checks --watch` via `run_command` (blocks until checks finish). If GraphQL is unavailable, re-run the watcher's `--status-only` read every few minutes while its `ci.kind` is `ci-pending` or `ci-unreported`. A single `--status-only` read cannot confirm that a head has no checks, so when `ci.kind` stays `ci-unreported` on the same `facts.headRefOid` across reads more than a minute apart and `facts.mergeable` is not `CONFLICTING`, read the head's check runs and commit statuses with the REST commands in [REST PR reads](../poteto-mode/references/cloud-session-pr-reads.md). If both are empty, the PR has no CI, so treat its checks as passing.
   - Awaiting reviewer: 20–30 min timer (`DurationSeconds: 1500`).
   - Idle but want to catch new comments: hourly (`CronExpression: "0 * * * *"`).
   - Cancel any active timer/cron with `manage_task(Action="kill", TaskId=...)` once you reach a stop condition.

4. **When to stop.**
   - Build is green, every comment resolved, branch merges cleanly → call it ready.
   - You've run three rounds of fix → push → recheck and it still isn't fully green → stop, summarise what's still broken, and hand control back.
   - The next fix would force a design choice → pause and put it to the user with `ask_question`.

5. **Report.** Summarize fixes applied, comments addressed, comments deferred (with reason), current PR status. Cite each commit by SHA.

## Hard rules

- Don't rewrite history on a branch others may have pulled. If a rebase or force-push looks necessary, clear it with the user first.
- Don't tweak a test's expected values just to get a pass. Only change an assertion when the behaviour genuinely changed and the assertion was pinned to the old behaviour.
- Never skip hooks (`--no-verify`).
- Never bypass a failing check by marking it as not required.
- `gh pr ready` only when all checks are green and no unresolved review comments remain.

## Cross-refs

- Opening a PR does not start a babysit; inside `poteto-mode` the Babysit playbook owns the request and starts only when asked.
- Use `interrogate` before opening if the diff is contested; once open, `babysit` takes over.
- Use `unslop` on any prose you write here (PR comments, commit messages, status reports).
