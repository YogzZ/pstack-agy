---
name: thermos
description: "Launch both thermo-nuclear review passes in parallel via Antigravity's swarm tool, then synthesize their findings. Use for thermos, double thermo review, or combined bug/security and code-quality branch audits."
disable-model-invocation: true
---

# Thermos

**This skill explicitly instructs you to call Antigravity's `swarm` tool** to launch both thermo-nuclear review passes in parallel, keep them independent, and clean up both workers afterward.

## Workflow

1. Determine the review scope from the user request, PR, current branch, or relevant changed files.
2. Gather the diff and any file/context excerpts needed for reviewers to evaluate the change without guessing.
3. Resolve the reviewer model from the `SessionStart`-injected `thermos reviewers` line (from `~/.gemini/config/pstack-models.md`). Leave `model` unset when absent or set to `inherit`, `inherit-parent`, or `auto`. If `swarm(action="add", ...)` rejects a model, fall back to a valid model from `swarm(action="models", all=true)` or omit `model`, and say so.
4. Launch both read-only review workers in the same turn via `swarm(action="add", ...)` with `workspace: "inherit"` (tell both not to edit files):
   - `name: "thermo-review"` — tell it in `brief` to read `thermo-nuclear-review/SKILL.md` (resolve the absolute path from `<skills>`) in full with `read_file` first, then audit bugs, breakages, security, devex regressions, feature-flag leaks, and branch-audit risks.
   - `name: "thermo-quality"` — tell it in `brief` to read `thermo-nuclear-code-quality-review/SKILL.md` (resolve the absolute path from `<skills>`) in full with `read_file` first, then audit maintainability, structure, file-size growth, spaghetti, abstractions, and codebase-health risks.
5. Pass each worker the same scoped diff/file pointers and instruct both to review **independently** (do not wait on or echo the other reviewer's board posts) and return prioritized findings with file references and evidence. End your turn to wait for both results.
6. After both finish, call `swarm(action="kill", name="thermo-review")` and `swarm(action="kill", name="thermo-quality")` (plus any orphaned helpers they added) to reclaim both workers, and post `[done] thermos review complete` with no `@` in it.
7. Synthesize the results with findings first, deduplicated across reviewers. Weight overlapping findings more heavily, resolve disagreements with your own judgment, and keep summaries brief.

If individual summaries are already visible to the user, do not restate them wholesale. Surface the unified verdict, the highest-signal findings, and any remaining uncertainty.

## Models

Configured via `~/.gemini/config/pstack-models.md` (run `/setup-pstack`, which discovers models via `swarm(action="models", all=true)`).

- `thermos reviewers`: `inherit`
