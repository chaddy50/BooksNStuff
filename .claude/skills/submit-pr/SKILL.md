---
name: submit-pr
description: Use whenever asked to submit, open, or create a pull request for this project (BooksNStuff/Media Tracker) — e.g. "submit a PR", "open a PR for this", "create the PR". Pushes the branch, guarantees the PR satisfies this repo's PR Policy CI checks (no AI attribution, a linked issue — creating one if none fits), watches CI to completion, patches DeepSource findings caused by this PR's own diff, and sends one terse notification once the PR is ready to merge or needs the user.
---

# Submit PR

Drives a feature branch from "done locally" to "ready to merge," enforcing this repo's
`.github/workflows/pr-policy.yml` checks before they ever run, then babysits CI.

## 0. Preconditions

- Refuse to run directly on `master`/`main` — there must be a feature branch with commits
  ahead of it.
- If there are uncommitted changes, stop and ask whether to commit them first; this skill
  does not decide what belongs in the commit.

## 1. Local verification first

Before pushing, run what CI (`test.yml`) will run, so a failure is caught here instead of
burning a CI cycle:

```
npm run typecheck
npm run check
npm test
```

If any fail, stop and report — do not push broken code. Don't run `npm run build` or the
integration suite unless they're cheap to run here too; CI will catch them regardless.

## 2. Strip AI attribution

This is CI's `no-ai-attribution` job, checked ahead of time. Check the PR's own commits —
not `master`'s history:

```
git log origin/master..HEAD --format='%H%n%B%n---'
```

Match (case-insensitively) against the same pattern the CI job uses:

```
(co-authored-by:.*(claude|gpt|copilot|gemini|cursor)|generated with.*(claude|gpt|copilot|gemini|cursor|ai)|claude code|anthropic|chatgpt|openai|github copilot|cursor ai|🤖)
```

- If it only appears on the tip commit: `git commit --amend` with a cleaned-up message.
- If it appears on an older commit: don't attempt a `-i` rebase (interactive rebases can't
  run non-interactively). Instead squash the branch onto a single clean commit —
  `git reset --soft origin/master` followed by a fresh `git commit` — unless the user
  clearly wants the individual commits preserved, in which case ask first.
- If the branch was already pushed before this rewrite, force-pushing it is required to
  land the fix — confirm with the user before doing that.

The PR title and body you write in step 4 must also be clean of any of the above, by
construction — don't mention Claude, Claude Code, or any assistant anywhere in them.

## 3. Guarantee a linked issue

This is CI's `linked-issue-required` job: the PR body must contain
`Fixes/Closes/Resolves #<number>` pointing at a real issue.

1. Search for an existing issue this PR actually addresses:
   `gh issue list --state all --search "<keywords from the change>"`.
2. If one is a genuine match (not just loosely related), use it.
3. Otherwise create one — don't skip this. Pick the template that fits:
   - Something was broken → `gh issue create --label bug --title "..." --body "..."`
     (Description / Steps to reproduce / Expected / Actual, matching
     `.github/ISSUE_TEMPLATE/bug_report.yml`)
   - Something new was added → `gh issue create --label enhancement --title "..." --body
     "..."` (Problem/motivation, Proposed solution, matching
     `.github/ISSUE_TEMPLATE/feature_request.yml`)
   Base the body on what the branch's commits actually did, not on the PR description you
   haven't written yet.
4. Record the issue number for step 4.

## 4. Write and open the PR

Follow `.github/PULL_REQUEST_TEMPLATE.md`: a `## Summary` with bullets on what changed and
why, `Closes #<issue>` (or `Fixes #`), and the checklist. Title under ~70 characters.

```
git push -u origin <branch>   # or a plain push if upstream already tracks it
gh pr create --title "..." --body "$(cat <<'EOF'
...
EOF
)" --base master
```

## 5. Watch CI to completion

```
gh pr checks <number> --watch --interval 30
```

This blocks until every check finishes. If `--watch` isn't available in the installed
`gh`, poll `gh pr checks <number>` in a loop with a ~30s sleep between checks instead.

## 6. On failure, triage by check name

- **`no-ai-attribution` / `linked-issue-required` failing**: shouldn't happen since steps
  2–3 pre-empt them. If they do, something in the PR body/commits changed after step 4 —
  fix it directly (it's the same class of fix as step 2/3) and re-push.
- **`test` / `test-integration` (typecheck, lint, unit/integration tests, build)**: out of
  this skill's auto-fix scope. Stop and escalate — don't guess at app-logic or test fixes
  autonomously here.
- **`DeepSource: *` failing**: this is the one category to auto-fix, and only the part of
  it caused by this PR's own diff.
  1. Get the head commit's check runs:
     `gh api repos/{owner}/{repo}/commits/<head-sha>/check-runs --jq '.check_runs[] |
     select(.name | startswith("DeepSource")) | {id, name, conclusion}'`
  2. For each failing run, pull its annotations:
     `gh api repos/{owner}/{repo}/check-runs/<id>/annotations`
     — each has a `path` and line range.
  3. Get this PR's actual changed-line ranges:
     `git diff origin/master...HEAD --unified=0 -- <path>`
  4. Only act on an annotation whose line falls inside a range this PR added or modified.
     An annotation on an untouched line in a file the PR happens to also touch elsewhere is
     pre-existing — leave it, and name it in the final notification as the user's call, not
     something you fixed or broke.
  5. For each in-scope annotation: make the minimal fix, re-run `npm run check`/`typecheck`
     if relevant, commit with a plain description of the fix (no AI attribution), push.
  6. Go back to step 5 — a new push re-triggers CI.
  7. If the same annotation is still there after one fix attempt, stop auto-fixing it and
     escalate instead of looping forever.

## 7. Notify — once, and tersely

When every check is green: send exactly one short, factual sentence via the PushNotification
tool (`status: "proactive"`) saying the PR is ready to merge. Mirror that same sentence as
your final chat reply — nothing longer.

When something needs the user (a non-DeepSource CI failure, a DeepSource finding outside
this PR's diff, an ambiguous linked-issue call, a needed force-push): send one terse
sentence naming the specific blocker, the same way.

Don't send progress notifications for intermediate CI runs or intermediate fix commits —
only the final outcome.
