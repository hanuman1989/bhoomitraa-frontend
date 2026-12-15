# Claude Code task (Frontend): Fertilizer Recommendation levels + Soil Test Standard impact (v2)

**Repo:** `bhoomitraa-frontend` (admin, TailAdmin).
- **Language:** the admin screens are shown in English, but every new UI key goes into **both `en.json` and `hi.json`** (repo rule).
- **Names from the API:** API names are `{en, hi}`. Show `name[locale]` and fall back to `en`.

**Backend:** finished in the backend working tree (not merged yet). Confirm that `docs/soil-test-standards/SOIL_TEST_STANDARDS.md` here matches the backend copy, and read its Fertilizer Recommendation levels and impact sections.

## Goal

1. **Create/Edit Fertilizer Recommendation:** each nutrient shows **one quantity input per level of its linked soil test standard** (`soil_test.levels`: 3 for N/P2O5/K2O, 6 for S/Zn/Fe/Cu/Mn/B), plus the General quantity.
2. **Soil Test Standards (list and edit page):** the admin sees how many recommendations a change affects **before** confirming it.

## 1. Ground rules

- Follow the existing Fertilizer Recommendation and Soil Test Standards code. Change only what is needed. Clean, typed, small components, no `any`, no new libraries.
- The backend is the truth: levels, availability reasons, stale flags and impact all come from the API.
- Do not commit. Report real results only. 14 tests in other modules already fail at baseline; report only new failures.

## 2. Step 0: plan first (no code)

Report, with file:line:
- How `NutrientRecommendations` builds the status inputs today from `standard.soil_statuses` (today around lines 131, 200, 266, 574), and exactly what `soil_test.levels` / `nutrient_groups` will replace. Find and remove any fixed level lists or `soil_statuses` logic that the new data replaces.
- How the payload is built for soil-test rows today.
- The per-row **standard dropdown** in `NutrientRecommendations` and everything that depends on it (types, payload, tests).
- Where the "Recommendation Coverage" category (both / general only / soil only / none) is computed and used, including the list filter.
- Where `SoilTestStandardRowActions` calls Unverify, Deactivate and Delete, and its confirm dialog.
- Whether removing a stale row from a recommendation **that farmers already use** returns 409 in the backend today (read the backend controller and model). Report this; do not change the backend.
- Whether the backend allows a different unit or area unit within one nutrient (General vs levels), and whether any saved recommendation in the local DB has them (a read-only query or tinker count). Report it. If none exist and the backend requires one unit, say so; the mixed-unit warning in §3 stays as a safety net either way.

**Wait for my OK.**

## 3. Fertilizer Recommendation form: nutrient card

Data:
- **Create:** `resolved_standard_by_nutrient[code]` (with `.soil_test` and the parent `unavailable_reason_code` / `unavailable_reason`).
- **Edit:** `nutrient_groups` (its `levels` and `soil_test`). If it ever differs from the configuration, **`nutrient_groups` wins**, because it matches the saved rows.

**When `soil_test.available` is true:**
- **"Soil Test Based" line:** parameter label · method · unit, e.g. "Zinc (Zn) — DTPA · mg/kg".
- **Inputs:** a **General** quantity, then **one input per level** in the API order. Each level shows:
  - a coloured dot (`light`);
  - the level name (`name[locale]`, falling back to `en`);
  - a small `range_label` under the name.
- **Layout:** a responsive grid (2–4 per row on desktop, 1–2 on mobile). Six levels fit without horizontal page scroll.
- **Help text:** "Leave a level empty to use the General quantity for it. 0 means not needed."
- **Unit / Area unit:** **one unit and one area unit per nutrient**, used for General and every level.
  - Remove the per-status units (`status_units`) UI and logic.
  - In the payload, send the nutrient's unit and area unit on every row of that nutrient (General and levels), so the backend shape is unchanged.
  - **Never overwrite a different saved unit silently** (no conversion happens). If the saved rows of one nutrient use a different **unit or area unit** (from the API, on edit):
    - show an amber warning on that nutrient, **built from the saved rows** (row names and units come from the data; the text in brackets is only an example), e.g. "These rows use different units (General: kg/ha, Deficient: g/plant). Quantities are not converted. Choose the unit and re-check every quantity.";
    - add a required checkbox: "I re-checked all quantities in {unit}" (`{unit}` is a message placeholder in en.json/hi.json);
    - **block Save** until that checkbox is ticked;
    - nutrients with one unit are not affected.

**When it is false:**
- Show only the General input, plus an info note with the API `unavailable_reason` text (do not write your own sentence), and a link "Open Soil Test Standards" to `/admin/soil-test-standards`.
- It works the same for every reason code (`no_association`, `ambiguous_association`, `not_verified`, `inactive`).

**Remove the per-row standard dropdown.** The backend links one All India standard per nutrient and fills `soil_test_standard_code` when it is left out. Remove the dropdown, its types and its tests, and stop sending the code.

**Payload:**
- send soil-test rows only for levels with a value;
- empty means no row;
- `0` is sent as 0;
- keep the rest of the payload shape.

**Stale rows (edit):** each row from the API with `stale: true` shows, under the nutrient, in an amber box:
- the level code;
- the saved quantity;
- `stale_message`;
- the line "This row will be removed when you save."

**No Remove button.** Stale rows are never sent, so saving removes them. If saving returns **409** (a recommendation farmers already use), show the existing 409 message unchanged. Mention it in your final report if Step 0 found that stale removal causes 409; we will handle that in the backend.

**Errors:** map 422 errors for a level to that level's input. Keep the existing 409 handling.

**Coverage:** keep the existing category (both / general only / soil only / none) and the list filter unchanged.
- **Add** a count next to the category per nutrient, e.g. "Zn: 4 of 6 levels + General".
- Where: in the **form summary card** (`RecommendationSummary.tsx`) and the **details view** (`FertilizerRecommendationDetails.tsx`), **not in the list**.

## 4. Soil Test Standards: impact (list row actions only)

Change only `SoilTestStandardRowActions`. Do **not** add actions to the edit page; `StandardPublication` stays read-only.

1. **Before confirming Unverify, Deactivate or Delete:**
   - call `GET /admin/soil-test-standards/{id}/impact` when the dialog opens;
   - show it in the existing confirm dialog, e.g. "This affects 4 fertilizer recommendations (3 active): Wheat (N, P2O5), Mustard (N)…";
   - show at most 5 items. "+n more" uses `n = recommendations − shown` (the API lists at most 20 items but returns the full count);
   - for no impact: "No fertilizer recommendation uses this standard.";
   - show a loading state. If the call fails, still allow the action, with the note "Could not load impact."
2. **Delete:** when the standard is active, or impact shows it is used (`recommendations > 0`):
   - show the reason in the dialog ("Deactivate it first" or "Used by N recommendations");
   - disable the confirm button.

   The API 422 remains the final check; show its reason if it still comes.

## 5. Soil Test Standards edit page: save confirm

- **Show a confirm only when:**
  1. the standard is **currently verified or active**, and
  2. the form changed a scientific field: ranges (values, operators, level, **light**), method, unit, basis, regions or nutrient links.
- **Fetch impact when Save is clicked** (only in that case), then show: "Saving resets Verified and Active. N recommendations use this standard; farmers will get General quantities until it is verified and activated again."
  - With 0 recommendations, show only the first sentence.
  - If the impact call fails, still show the confirm with the first sentence and "Could not load impact."
- A notes-only or source-only save shows no confirm.
- After save, show the API `warnings`, including "Levels removed that recommendations still use…", in the existing warnings panel.

## 6. Types and i18n

- Types: `SoilTestLevel`, `NutrientSoilTest`, `NutrientGroup`, `StaleRow` and `StandardImpact`, mirroring the backend doc. Remove the types and keys that the dropdown and the old status logic no longer need.
- New strings go into `en.json` and `hi.json`, with real Hindi.

## 7. Tests (node tests may render components via `vm`, as existing tests do)

- **Fertilizer Recommendation form:**
  - Zn renders 6 level inputs in order, with names (and the locale fallback), dots and range labels; N renders 3;
  - an unavailable nutrient shows General + the API reason + the link, for each reason code;
  - there is no standard dropdown, and the payload holds no standard code;
  - the payload holds only filled levels, with 0 kept;
  - stale rows show the "removed when you save" line and are not sent;
  - a 422 maps to the right level input;
  - one unit per nutrient is sent on every row, and there is no per-status unit UI;
  - a nutrient whose saved rows use a different unit or area unit shows the warning and blocks Save until the checkbox is ticked;
  - on edit, `nutrient_groups` levels are used;
  - the coverage count shows next to the unchanged category in the summary card and details view.
- **Standards row actions:**
  - impact loads, then shows the list, "+n more" from the totals, and the empty and error states;
  - delete is disabled when active or in use.
- **Standards edit save:**
  - a confirm appears only for a verified or active standard with a scientific change (light included);
  - no confirm for notes-only saves or for unverified, inactive standards;
  - when impact fails, the confirm shows the first sentence and "Could not load impact.";
  - warnings show after save.
- Existing Fertilizer Recommendation and Soil Test Standards tests still pass (update the ones for the removed dropdown).

Run `npx tsc --noEmit`, lint (changed files), Prettier, the node tests and `npm run build`.

## 8. Final report

- Step 0 answers; files changed; test results; deviations.
- **Do not create admin tokens or take logged-in screenshots.** Instead, list the screens I should check myself and how to reach each one:
  - N with 3 levels;
  - Zn with 6 levels (after activating `zinc_in`);
  - an unavailable nutrient;
  - a stale row;
  - the impact dialogs (unverify, deactivate, blocked delete);
  - the save confirm.
