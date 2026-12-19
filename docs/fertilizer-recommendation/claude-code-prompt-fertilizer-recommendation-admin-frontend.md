# Claude Code Prompt — Fertilizer Recommendation Admin (Frontend)

**Repo:** `bhoomitraa-frontend` (admin, TailAdmin) · **Date:** 16 December 2026 (updated 17 December 2026)
**Follow:** `AGENTS.md` and the repo's existing guidelines.
**Depends on:** the backend "Fertilizer Recommendation Admin". Its final report is pasted at the end. If it and the backend working tree differ, the working tree wins.
**Design reference:** Design canvas "Create Fertilizer Recommendation (new)" — artboards "Create Fertilizer Recommendation", "Nutrient card: other states" and "Add Nutrient: what happens on click".
**Prototype (behaviour reference):** `claude/fertilizer-recommendation-create-prototype.html` (also attached, if given). Open it in a browser: "New form" and "Edit example" show the create and edit flows. Its data is sample data. Copy its behaviour, not its data, colours or code: the API is the truth.

## 1. Goal

Rebuild the admin Fertilizer Recommendation screens: list, create, edit and view, with verify, activate, duplicate and delete. Phase 1 is admin only.

## 2. Rules

- **Clean, readable code.** Small typed components, no `any`, no new packages.
- **Folder:** `src/app/[locale]/(admin)/admin/(pages)/fertilizer-recommendations/` with `page.tsx` files and `_components/`. No per-module layout, loading or error files. Shared UI only in `src/components/admin/common`; reuse what is there (selects, dialogs, confirm dialogs, badges, the applicability components used by other admin forms).
- **`light` (`red`, `amber`, `green`) is the only local mapping:** one small map from `light` to a dot colour class. Nothing else is listed locally.
- **The backend is the truth.** Nutrients, groups, labels, levels, colours (`light`), range labels, reasons, units, coverage and stale flags all come from the API. No local nutrient, level, unit or status lists.
- Admin screens are English. Every new UI key goes into both `en.json` and `hi.json`.
- **Do not commit.**

## 3. Screens

### 3.1 Create and edit form (as in the design and the prototype)

- **Basic Information:** crop (required), irrigation condition.
- **Applicability:** varieties (All, or specific), seasons (All, or specific), regions (**All India or specific states**), and an optional knowledge source. Choosing "specific" needs at least one pick.
- **Nutrient Recommendations:**
  - Group chips, one row per group (from `group` and `group_label`), in API order. An added nutrient's chip is filled and jumps to its card; a dashed chip adds that nutrient at once.
  - "+ Add Nutrient" in the section header and as a dashed row after the cards ("· N more available"). It opens a dialog: search, all dose nutrients by group (14 today), added ones shown as "Added" and disabled, each with its standard status ("3 levels", "6 levels" or the API `reason`), multi-select, and "Add N nutrients".
  - Each nutrient card:
    - header with label, group, coverage badge and Remove;
    - **General quantity (required)**, with the unit shown as a fixed suffix built from `unit_label` and `area_unit_label` ("kg/ha"). There are **no unit or per-area selects**: the backend allows kg per hectare only. Every row sends the unit and area unit codes from the API options;
    - when `soil_test.available`: the standard line (parameter · method · unit · All India · Verified) and one input per level, with the `light` dot, level label and `range_label`. Placeholder "Uses General ({value})". Help text: "Leave a level empty to use the General quantity. 0 means not needed.";
    - when not available: only General, plus the API `reason`. No link: the API does not say whether a standard exists but is inactive.
  - New cards: added in group order, the page scrolls to the first new card and puts the cursor in its General quantity.
  - When every nutrient is added, both Add Nutrient buttons are hidden.
- **Edit:**
  - Stale rows show a red line "{level}: {quantity} kg/ha. This level is no longer in the standard." with "Remove row".
  - The backend resets Verified and Active on update when the crop, any scope or selected item, irrigation, or any quantity changes, or a nutrient is added or removed. A change to the knowledge source only, or removing stale rows only, does not reset them. When such a change is made on a verified or active record, the Publication note turns amber: "Saving resets Verified and Active." After save, show the flags the API returns.
  - Update sends the whole form. Always send `knowledge_source_id` (null when none): leaving it out clears the source.
- **Publication:** Verified and Active are shown disabled on create, with "Changing crop, applicability or any quantity later resets Verified and Active."
- **Summary panel:** crop, varieties, seasons, regions, irrigation, knowledge source, and per-nutrient coverage ("General + 2/3", "General only", "Quantity missing").
- **Save:** blocked while any nutrient has no valid General quantity (up to 4 decimals). An empty level sends no row; `0` is sent as 0. Field errors from 422 show next to the field.

### 3.2 List

- Columns: crop, applicability summary, nutrients, coverage, verified, active, updated.
- Filters: crop, verified, active, coverage.
- Row actions: view, edit, duplicate, verify or unverify, activate or deactivate, delete (with confirm).
- On activate, show the backend `warnings` (partial overlaps) after success, and its error for an exact duplicate or an unverified record.
- Delete: show the backend's refusal when the recommendation is active or used by a farmer plan.

### 3.3 View

A read-only page with the same sections, reusing the form's display parts where possible.

### 3.4 Menu

Add "Fertilizer Recommendations" under Fertilizers Manager in the admin sidebar.

## 4. Step 0 — investigate and plan (no code)

Report, with file:line:
1. Existing admin patterns to follow: a recent list page with filters and row actions, and a create and edit form with applicability (for example crop stage timelines or activity templates).
2. Shared components available in `src/components/admin/common` for selects, multi-select, dialogs, confirm and badges.
3. How the old module was structured (removed on 15 Dec 2026, in git history), only to reuse good parts. Do not restore it wholesale.
4. The API functions and server actions pattern for admin modules.
5. Any place where the backend report differs from this prompt or the prototype (fields, units, reset rule, knowledge source options).
6. The plan: the component tree, types, API functions, message keys, and the test list.

**Wait for my OK.**

## 5. Tests (node --test)

- **Form:**
  - nutrients, groups, levels, labels, `light`, `range_label` and units come from the options fixture;
  - a nutrient without a standard shows only General and the API reason;
  - General is required;
  - an empty level sends no row and `0` is sent as 0;
  - every row carries the unit and area unit codes from the options.
- **Add Nutrient:** added ones are disabled; a dashed chip adds one nutrient; multi-select adds cards in group order; the buttons hide when all are added.
- **Edit:** stale rows show and can be removed.
- **List:** filters and actions call the right API functions; activate shows warnings and errors.
- **Summary:** coverage text follows the API.

## 6. Verification

- `npx tsc --noEmit`, ESLint and Prettier on the changed files, `node --test tests/*.test.cjs` (0 failures), `npm run build`, and the en/hi parity check.
- **Manual (desktop and mobile), compared with the prototype:**
  - create a recommendation with N (3 levels), a nutrient with no active standard and Mo (General only);
  - edit it, verify, activate, duplicate and delete;
  - try an exact duplicate activate (refused);
  - the list filters.

## 7. Final report

- The component tree and the changed files.
- API functions and server actions.
- Message keys added.
- Screenshots (desktop and mobile) of the list, the create form, the Add Nutrient dialog and the view page.
- Any difference from the prototype, and why.
- Test and build results, and a commit message suggestion.

---
**Backend final report (paste below):**
