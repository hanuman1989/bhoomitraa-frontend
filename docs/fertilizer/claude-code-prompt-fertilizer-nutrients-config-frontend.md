# Claude Code Prompt — Use API Nutrient Vocabulary Only (Frontend)

**Repo:** `bhoomitraa-frontend` · **Date:** 16 December 2026
**Follow:** `AGENTS.md` and the repo's existing guidelines.
**Depends on:** the backend change "Move Fertilizer Nutrient Vocabulary into config/soil_test.php". Its final report is pasted at the end. If it and the backend working tree differ, the working tree wins.

## 1. Goal

The backend now keeps the fertilizer nutrient vocabulary (codes, groups and content units) in one place, and its API responses did not change. The frontend must keep **no copy** of that vocabulary: every nutrient code, group, label and content unit the admin screens show must come from the API.

**The UI must look and behave exactly as today.**

## 2. Rules

- Clean and readable code. No new components, hooks, helpers, contexts or packages unless Step 0 shows one is truly needed.
- Do not redesign any screen. Change only the lines that hold a local copy of the vocabulary.
- Keep en/hi translation parity if any message changes. Do not leave unused message keys.
- **Do not commit.**

## 3. What to change

1. **Remove local lists** of nutrient codes, nutrient groups or content units (constants, enums, string unions used as data, option arrays) and read them from the API response the screen already loads.
   - Fertilizer editor, step 2 "Nutrient Composition": nutrients and groups come from `/admin/nutrients/options`.
   - Content unit options (`percent_ww`, `percent_wv`, `g_per_l`) come from the API, if the backend report shows an endpoint that returns them.
   - **If no endpoint returns content units:** do not invent one. Report it, and leave the local list as it is. I will decide whether the backend adds them to the options response.
2. **TypeScript types:** a type may describe the shape (`{ value: string; label: string; group: string }`). It must not hard-code the list of codes as a union, unless the backend report says the list is fixed and Step 0 shows the union is needed for type safety. Report it either way.
3. Soil Test Standards "Related nutrients" panel: confirm it already reads its nutrients from the API. Change nothing if it does.

## 4. Step 0 — investigate and plan (no code)

Report, with file:line:
1. Every place that hard-codes nutrient codes, groups, group labels or content units.
2. For each one: which API response already carries the same data, or "none".
3. Tests that rely on those local lists.
4. The plan, and anything that needs a backend change (do not make it).

**Wait for my OK.**

## 5. Tests

- Update the tests that relied on local lists so they use API-shaped fixtures.
- Add one test per changed screen proving the options come from the API data (for example, a code that is only in the fixture appears in the dropdown).

## 6. Verification

- `npx tsc --noEmit`, ESLint and Prettier on the changed files, `node --test tests/*.test.cjs` (0 failures), and `npm run build`.
- The en/hi parity check if any message file changed.
- **Manual checks:**
  - Fertilizer editor step 2: nutrients, groups and content units show as before, and saving still works.
  - Soil Test Standards: the Related nutrients panel shows the same nutrients.

## 7. Final report

- The changed files, each with one line on what changed.
- Anything left local because the API does not provide it, with the reason.
- Test and build results, and a commit message suggestion.

---
**Backend final report (paste below):**
