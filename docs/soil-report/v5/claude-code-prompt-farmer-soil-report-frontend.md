# Claude Code Prompt — Farmer Soil Report (Frontend)

**Repo:** `bhoomitraa-frontend` (farmer portal) · **Date:** 19 December 2026
**Follow:** `AGENTS.md`, `SMART_ACTIONS.md` and the repo's existing guidelines.
**Depends on:** the backend "Farmer Soil Report". Its final report is pasted at the end. If it and the backend working tree differ, the working tree wins.

**Read first:**
- the example responses in `docs/soil-report/v5/examples/` (`both`, `test`, `assessment`, `none`, `no_recommendation`, `timeline_activity`);
- the prototype `docs/soil-report/v5/` (or the attached `crop-timeline-soil-report-prototype.html`).

The prototype shows the **look and the behaviour**. All its values are sample data. Where it differs from the API, **the API wins**.

## 1. Goal

1. **Timeline summary:** on every activity whose payload has `soil_report_summary`, show the small soil report card **below the Smart Actions** (D8). Activities without the field show nothing new.
2. **Full report:** the card's **"पूरी रिपोर्ट देखें / View full report"** button opens the full report in a dialog, loaded from `GET …/crop-activities/{activity}/soil-report`.

## 2. Rules

- **Clean, readable code.** Small typed components, no `any`, no new package, no new state library.
- **Reuse first:**
  - the kept `SoilReportSummaryCard` (`smart-actions/soil-report/`), with its type and the `shouldShowSoilReportSummary` guard. Update it to the new fields; do not build a second card;
  - the shared Smart Action dialog infrastructure and view stack for the report dialog;
  - existing badges, buttons, loading, error and empty states.
- **Allowed narrow edits in protected files:**
  - `smartActionDialogs.ts` and `SmartActionDialog.tsx`: register the report dialog only;
  - `ActivitySmartActions.tsx` / `CropTimeline.tsx`: render the card and its open handler only.

  Nothing else changes in the Crop Timeline, the Smart Action definitions, the dashboard shell or the map.
- **The backend is the truth.** Every label, level, light, reason, sentence, count, quantity, `todo` item and state comes from the API. **No local agricultural numbers or rules.** The only local mapping is `light` (`red` / `amber` / `green`) to a colour **plus a shape**, so meaning never depends on colour alone.
- **Local text:** only the section headings and button texts. Each new key goes into both `en.json` and `hi.json`, following the farmer portal's English / Hindi pattern.
- **Do not commit.**

## 3. Timeline summary card (as in the prototype)

From `soil_report_summary`:
- **Header:** icon, title, and `updated_at.label`.
- **Two evidence chips:**
  - done → green with ✓ and the label;
  - pending → muted with a dashed ring;
  - when `date_source` is `uploaded`, the chip says it is the upload date.
- **`sentence`:** one line.
- **Four counts:** problems, treatments, fertilizer nutrients and test values. `null` shows "—".
- **`first_action`:** the title, in an amber box after "सबसे पहले: / First:". Hidden when null.
- **The button "पूरी रिपोर्ट देखें / View full report"** opens §4.

**Refresh:** after Soil Assessment finalize, a Soil Test save or a results confirm, the activity returned by the backend already carries the new summary. Update the activity from the response, as other smart-action saves do. No extra request.

## 4. Full report dialog (as in the prototype)

- **Shell:** the shared dialog with icon, title, the context subtitle (crop · place · area) and close. Full screen on mobile.
- **Loading:** a skeleton or the existing loader.
- **Errors:**
  - an error state with Retry;
  - a 404 closes the dialog with the existing "not available" message.
- **Sections, in this order, each from its API block:**
  1. **Context and basis:** crop, variety, season, place and area; the basis sentence in a green (`both`) or amber (other) banner.
  2. **What to do (`todo`):** a numbered list with title and subtitle.
  3. **What you told us (`assessment`):** the six answers with the date. When null: an empty state with a button that opens the Soil Assessment smart action.
  4. **Your soil test (`soil_test.parameters`):** tiles with value and unit, a level badge (`light` colour + shape + label) and `range_label`. Other states show the API `reason_label` (for example "Could not compare"). When null: an empty state with a button that opens the Soil Test smart action.
  5. **Soil problems and fixes (`problems`):**
     - name, evidence chips, "from" line and reason;
     - treatments with timing and, when present, the `amount_note` text;
     - a ruled-out problem shows its reason and no treatments.
  6. **Fertilizer (`fertilizer`):**
     - `no_recommendation`: an empty state with the API message;
     - otherwise one card per nutrient: name and basis chip (from soil test / general); the basis label; per hectare and for your field (`for_field` null → hide it and show the area reason);
     - products as "any one of these" with "or" between them. A solid shows kg for the field and kg/ha; `ask_expert` shows the API text in place of a number; `also[]` shows "Also has N (18 %)";
     - `no_product`: the API message;
     - the footnote that other nutrients are not subtracted (API text if provided, else a local key).
  7. **What next:** buttons to open Soil Test or Soil Assessment (view or add, by evidence), from the existing smart-action openers. "Talk to an expert" only if an existing action exists; otherwise leave it out.
  8. **Technical details:** collapsed. A table of parameter, value, method, standard and quantity basis. On mobile it stacks per row.
- **Back from the smart actions:** opening Soil Test or Soil Assessment from the report uses the view stack, and Back returns to the report, which reloads.

## 5. Step 0 — investigate and plan (no code)

Report with file:line, then **wait for my OK**:
1. The kept `SoilReportSummaryCard`, its type and guard, and where the timeline renders smart actions per activity.
2. How smart-action dialogs are registered and opened, the view stack, and how a save response updates the activity.
3. The API client and server-action pattern for `account` endpoints; the types file for the crop timeline.
4. The existing UI parts to reuse: badges, empty states, the loader, collapsible sections and the stacked table.
5. The plan:
   - the component tree (card, dialog and section components);
   - types from the example JSONs;
   - the API function and server action;
   - message keys;
   - the test list.

## 6. Tests (node --test)

- **Card:**
  - renders only when `soil_report_summary` exists;
  - chips for done, pending and `uploaded`;
  - counts with null → "—";
  - `first_action` shown or hidden;
  - the button opens the dialog.
- **Dialog:**
  - each example (`both`, `test`, `assessment`, `none`, `no_recommendation`) renders every section in order with its empty states;
  - level badges have colour + shape + label;
  - `not_comparable` / `gap` show the API reason;
  - a ruled-out problem has no treatments;
  - `ask_expert` products show no number;
  - `also[]` shows;
  - `for_field` null hides the field amount.
- **Refresh:** a save response with a new summary updates the card.
- **Errors:** loading, Retry and the 404 close.
- **Regression:**
  - Soil Assessment, Soil Test (with reading and prefill) and the other smart actions still open and save;
  - the timeline renders as before for activities without the summary.

## 7. Verification

- `npx tsc --noEmit`, ESLint and Prettier on the changed files, `node --test tests/*.test.cjs` (0 failures), `npm run build`, and the en/hi parity check.
- **Manual:**
  - the Soil Suitability Assessment activity shows the card;
  - open the report;
  - switch Hindi / English;
  - mobile width;
  - add a soil test or finalize an assessment and see the card update;
  - an activity without soil smart actions shows no card.

## 8. Final report

- Changed files, the component tree, types, the API function and server action, and message keys.
- Test and build results.
- Screenshots (desktop and mobile): the card in two states, and the dialog with `both` and with `none`.
- A commit message suggestion.

---
**Backend final report (paste below):**
