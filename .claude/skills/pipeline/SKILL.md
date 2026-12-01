---
description: Run the four-agent feature team (planner, coder, tester, reviewer) on a feature request, ending in a local commit on a feature branch for the user's morning review.
argument-hint: "<feature request>"
disable-model-invocation: true
---

Run the full feature pipeline for: $ARGUMENTS

You are the orchestrator. Run the stages below in order, one at a time. Start each stage with the named subagent (planner, coder, tester, reviewer), and wait for it to finish before you start the next. If it runs in the background, wait for its completion notice; never run two stages at once and never do a stage's work yourself. Confirm each handoff file exists before moving on.

## 0. Preflight

1. Run `git status --porcelain`. If anything is listed, stop and tell the user to commit or stash it first.
2. If the current branch is `main`, run `git pull --ff-only`, then `git switch -c feature/<slug>`. The slug is 2 to 5 lowercase words from the request, joined by hyphens. Add `-2`, `-3` if the branch exists. On any other branch, stay on it.
3. Run `rm -rf .pipeline && mkdir .pipeline`, then write the request above, word for word, to `.pipeline/request.md`.

## 1. Plan

Start the **planner**. Save its reply, unchanged, to `.pipeline/spec.md`. If the spec has an OPEN QUESTIONS section, stop: show the user the questions and the branch name, and commit nothing.

## 2. Code

Start the **coder**: "Implement .pipeline/spec.md." Wait for `.pipeline/changes.md`.

## 3. Test

Start the **tester**. Wait for `.pipeline/test-results.md` and read its first line.
- `RESULT: PASS`: go to step 4.
- `RESULT: FAIL` and no fix round has run: run the fix round with `.pipeline/test-results.md`, then run step 3 again.
- `RESULT: FAIL` after the fix round: stop and go to step 5.

## 4. Review

Start the **reviewer**. Save its reply, unchanged, to `.pipeline/review.md`, and read its first line.
- `VERDICT: SHIP`: go to step 5.
- `VERDICT: NEEDS WORK` and no fix round has run: run the fix round with `.pipeline/review.md`, then run step 3 and step 4 again.
- `VERDICT: NEEDS WORK` after the fix round, or `VERDICT: BLOCK`: go to step 5.

## Fix round (at most one per run)

Start the **coder**: "Fix round: fix only what .pipeline/<file> lists, then add a Fix round section to .pipeline/changes.md." Name the actual file.

## 5. Commit and report

1. If any files changed, stage them by name (never `git add -A`; `.pipeline/` is gitignored and `.env*` must never be staged). Commit on the feature branch with a one-line message saying what the feature does, ending with the usual attribution line. Commit even when the verdict isn't SHIP, so the work is kept on the branch.
2. **Never push, never merge, never switch back to `main`.**
3. Report:
   - the verdict, or where the run stopped and why;
   - the branch name and commit;
   - whether a fix round ran;
   - the paths `.pipeline/review.md`, `spec.md`, `changes.md` and `test-results.md` for the morning review.

   Leave `.pipeline/` in place; the next run's preflight clears it.
