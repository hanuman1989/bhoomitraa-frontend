# Claude Code Prompt — Soil Test Options from Standards (Frontend)

**Repo:** `bhoomitraa-frontend` · **Date:** 15 December 2026
**Depends on:** the backend change "Soil Test Options from Standards". Its final report is pasted at the end. If the report and the backend working tree differ, the backend working tree wins.

## 1. Goal

The Soil Test results form reads its parameters and dropdown options from the new endpoint, with the farm's state:

```text
GET /api/account/soil-test/options?state_id={id}
```

Unit, basis and method dropdowns show options **in the order received**. A new entry starts with `default_unit`; basis and method start empty ("Not written"). Saved values always show as saved.

**The form looks exactly as it does today.** No redesign.

## 2. Rules

- The frontend does no sorting, default logic or option lists of its own. Remove any local unit, basis or method list it still has.
- Keep the existing "Not written" and "Written other" handling in the method select.
- `has_standard` is typed but **not shown** in this version.
- No new packages. Keep en/hi translation parity if any text changes.
- Do not change the save, update or add-pages calls, or Smart Action definitions and shared dialog infrastructure.
- **Do not commit.**

## 3. Changes

1. **API client and server action** for the new endpoint. `state_id` is optional: send it when known, omit it when not.
2. **Types:** an option has `{code, label, has_standard}`; a definition keeps its current keys, plus `default_unit: string | null` and the three option lists.
3. **Where the state comes from:** the state of the farm of the current crop or report. Use the state the frontend already has. Step 0 reports where it comes from. If no state is known, call without it.
4. **Loading:** fetch the options when the results form or the dialog opens, **in parallel** with the dialog's own data. Load them once per dialog session. Show the existing loading state; on error show the existing error state with retry.
5. **Initial values:**
   - Saved result: its saved unit, basis and method.
   - New entry: `unit_code = default_unit`, `reporting_basis = ""`, `test_method = ""`.
6. **Stop reading definitions from the Smart Action payload.** The backend removed them (see the pasted report).
7. **Every place the form opens** must use the new options: Enter Manually, Add Test Results on a saved report, and editing saved values. Step 0 lists them.

## 4. Step 0 — investigate and plan (no code)

Report, with file:line:

1. Every place the results form opens, and where it reads definitions today.
2. Where the farm's state id is available in each of those places.
3. Where initial unit, basis and method are set today, for new entries and edits.
4. Any local unit, basis or method lists or sorting in the frontend.
5. Tests that read definitions from the Smart Action payload.
6. The plan, and the test list.

**Wait for my OK.**

## 5. Tests (node --test)

- The options call sends `state_id` when known and omits it when not.
- A new entry starts with `default_unit`, an empty basis and an empty method.
- A saved result shows its saved unit, basis and method, not defaults.
- Options render in the received order, with no sorting.
- A saved unit that has no standard still shows and saves.
- Loading and error states appear; retry calls the endpoint again.
- Definitions are no longer read from the Smart Action payload.

## 6. Verification

- `npx tsc --noEmit`, ESLint and Prettier on the changed files, `node --test` (0 failures), and `npm run build`.
- en/hi parity check if any message file changed.

## 7. Final report

- Changed files with one line each.
- The places that now call the endpoint, and where each one gets the state.
- Test and build results.

---
**Backend final report (paste below):**
