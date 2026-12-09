---
name: no-comments
description: "Spawn the comment-sicko reviewer via Antigravity's swarm tool, fix accepted findings, and offer encodings for claimed constraints."
disable-slash-command: true
---

# No comments

**This skill explicitly instructs you to call Antigravity's `swarm` tool** to spawn `comment-sicko`, audit its edits, and clean up the worker afterward.

Defer to `comment-sicko`'s fresh perspective.

## Scope

Use the caller's files or diff. Otherwise use the current diff against the base branch, default `main`, including the working tree.

## Steps

1. Resolve the model from the `SessionStart`-injected `no-comments reviewer` line (from `~/.gemini/config/pstack-models.md`); omit `model` when absent or set to `inherit`, `inherit-parent`, or `auto`. Resolve the absolute path to `poteto-mode/references/agents/comment-sicko.md` from `poteto-mode`'s directory in `<skills>`.

   Spawn a `swarm` worker with `swarm(action="add", name="comment-sicko", model=..., workspace=..., brief=...)`:
   - Use `workspace: "share"` when auditing a committed branch diff so you can inspect and land only accepted edits cleanly; use `workspace: "inherit"` when the scope includes uncommitted working-tree changes that must be edited in place.
   - In `brief`, pass the scope and tell it to read `poteto-mode/references/agents/comment-sicko.md` in full with `read_file` first and follow it strictly. Do not restate its rules.
   - End your turn to wait for its report.

2. Inspect its report and diff. Reject application-code edits, scope escapes, exception-protected deletions, misstated `MUST KILL` reasons, and flags that treat kept intentional code as guilty. Reshape flags on our-code surprises stay actionable. Do not restore those comments. A keep survives only with proof it is about something we cannot change. Audit missed scoped lint and TypeScript suppressions. Correctness or safety suppressions stay actionable `MUST KILL`s. Restore deletions only with exact exceptions and scoped proof. Before accepting thin `IMPORTANT` or `do not remove` kills or keeps, trace their symbol or run `/why` on it. If a kill is ambiguous, do not restore. If a keep is refuted or still ambiguous, delete it. Revert and rerun one rejected report on a fresh `swarm` worker with the failure named (killing the previous worker first). Reject a second, report it open, and fail `/no-comments` for that report's rejected findings, not for the run.

   A `HOLD` that names a rule of a dependency, platform, vendor, or protocol and where to check it is not an ambiguous keep. Leave it in place and report it open. Any other `HOLD` is an ambiguous keep. Reject a kill of a comment that states such a rule unless the report cites a documentation page or source file that refutes the rule or shows it binds something else. Restore that comment as a `HOLD`, even where an ambiguous kill would otherwise stay deleted. After a second rejection, revert its rejected findings and finish steps 3 to 6 with every finding you accepted.

   Land accepted comment deletions into your working copy if `workspace: "share"` was used, then call `swarm(action="kill", name="comment-sicko")` (plus any orphaned helpers) to reclaim the worker and post `[done] comment-sicko pass complete` with no `@` in it.

3. Fix trivial accepted flags directly by deleting a dead path, dropping a parameter, or using the real API. If any fix needs a shape, run `/architect` once for the accepted set and surrounding code. Stop at the sketch. Architect shapes. Step 4 implements.
4. Implement the smallest root-cause fix in scope. Remove every named workaround. If the root cause is out of scope, land the smallest in-scope fix and report the rest open. The **principle-fix-root-causes** and **principle-redesign-from-first-principles** skills guide intent only. Neither authorizes widening the fence nor fixing instances outside it. Never bolt on symptom guards.
5. Constraint comments say `do not remove`, `do not change wording`, or `talk to X before changing`. Leave keeps about things we cannot change. Offer the cheapest in-scope type, runtime, test, or CI lint. Wait for interactive approval. Unattended and eval require caller pre-approval. If approved, encode then delete. Otherwise delete, report the constraint open, and sketch out-of-scope work.
6. Report the deletion count, restored comments, `HOLD` comments, reruns, architect sketch, fixes, encoding offers, encodings, unenforced constraints, and other open work.

## Models

Configured via `~/.gemini/config/pstack-models.md` (run `/setup-pstack`, which discovers models via `swarm(action="models", all=true)`).

- `no-comments reviewer`: `inherit`
