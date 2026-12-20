# Claude Code Prompt — Fix the 14 Known Frontend Test Failures

**Repo:** `bhoomitraa-frontend` · **Date:** 15 December 2026

## 1. Goal

`node --test tests/*.test.cjs` has 14 failures that existed before the soil feature removal: 873 tests, 859 pass, 14 fail. Make the suite fully green **without weakening any test and without changing app behaviour I have not approved**.

The failures are in these test files:

| Test file | Failures | What they test |
|---|---|---|
| `adminFormState.test.cjs` | 6 | Crop Variety (1), Growth stages (3), Stage timeline create/edit (2) |
| `farmerIrrigation.test.cjs` | 3 | list rows, summary cards, map layer |
| `accountAuth.test.cjs` | 2 | login allowed fields, identifier trimming |
| `cropStages.test.cjs` | 1 | stage list order and columns |
| `activityCategories.test.cjs` | 1 | icon registry |
| `farmerSmartTimeline.test.cjs` | 1 | district options (`per_page` 20 vs 30) |

## 2. Rules

1. **Diagnose before fixing.** For each failure, decide which kind it is:
   - **Stale test:** the code changed on purpose (for example a renamed prop, a moved file, new wording, a new API shape) and the test still expects the old version.
   - **Real bug:** the test is correct and the app code is wrong.
   - **Test harness problem:** for example a mock, fixture, path, `module =` usage, or something in the test environment (CRLF line endings on this Windows checkout, time zone, environment variables). A fix must pass on both CRLF and LF checkouts, and must not convert files' line endings.
   - **Backend contract:** for a failure about request or response fields (for example `per_page`), read the backend working tree (`bhoomitraa-backend`), read only, as the AGENTS.md blocking rule requires. Report what it accepts and returns; do not guess which side is right.
2. **Never weaken a test.** Do not delete assertions, loosen a match to make it pass, add `skip`/`todo`, or delete a test file. If a test checks something that no longer exists on purpose, rewrite it so it checks the current intended behaviour at the same strength.
3. **App code changes need my OK.** For a real bug, describe the bug and the smallest fix in Step 0 and wait. Do not redesign or refactor.
4. **Stay in scope.** Do not touch the soil removal work (soil test, soil assessment, timeline smart actions, standards, fertilizers), Smart Action definitions or shared dialog infrastructure, unless a failure is truly there. If one is, report it first.
5. **No new packages.** No change to config files (`tsconfig`, ESLint, Next config, `package.json`) unless the cause is there; if so, report it in Step 0.
6. Keep code clean and readable: no commented-out code, and follow the existing test style in each file.
7. **Do not commit.** If the soil removal work is still uncommitted, do not revert, stash or modify it.
8. **Translations:** if a fix changes user-facing text, change `en.json` and `hi.json` together and keep the same key set.

## 3. Step 0: diagnose (no code changes)

First save `git status`, `git diff --stat` and the full `git diff` of the current tree to the scratchpad. After the fixes, compare against them: only the approved files may differ.

Run the suite and post **one row per cause**, listing every test that cause covers:

| # | Test file · test names | Error (short) | Cause, with file:line | Kind (stale test / real bug / harness / backend contract) | Proposed fix | Changes app code? |
|---|---|---|---|---|---|---|

Then post:
- **The git history evidence for each stale test:** the commit or change that made it stale, so I can see the change was intended.
- **Real bugs,** described in plain words: what the user would see, and the smallest fix.
- Any failures that share one cause.
- **Open questions.**

**Wait for my OK.**

## 4. After my OK

- Apply only the approved fixes.
- Run:
  - `node --test tests/*.test.cjs`: **0 failures**, and the same total test count as before (873) unless I approve a change.
  - `npx tsc --noEmit`
  - ESLint and Prettier on the changed files
  - `npm run build`
  - the en/hi key parity check, if any message file changed
  - the diff comparison with the saved Step 0 diff

## 5. Final report

- Each failure, with its kind, the fix and the files changed.
- Any app code change, with its reason and a before/after description.
- The test counts before and after, and the tsc, lint and build results.
- Each rewritten assertion as **old versus new**, so its strength can be checked.
- Confirmation, with the diff comparison, that the soil removal changes were not touched.

## 6. Optional, separate item: lint

`npm run lint` has 8 known errors: contexts, `AppSidebar.tsx:347`, and `module =` in 4 test files. **List them** in Step 0 with their causes and proposed fixes, but do not fix them until I approve. The test fixes come first. Errors in files the uncommitted removal changed (`AppSidebar.tsx`, `tests/farmerCropTimeline.test.cjs`) wait until the removal is committed.
