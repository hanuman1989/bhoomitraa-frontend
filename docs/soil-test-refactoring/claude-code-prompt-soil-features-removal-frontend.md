# Claude Code Prompt — Remove Soil Extraction, Generated Soil Report and Fertilizer Recommendation (Frontend)

**Repo:** `bhoomitraa-frontend` · **Date:** 15 December 2026 · **Type:** code removal only, no replacement
**Depends on:** the backend removal is complete (not yet committed). **Source of truth:** the backend working tree (`bhoomitraa-backend`: `git diff`, `php artisan route:list`, the Resources). If a backend final report is pasted at the end, use it too; if they differ, the working tree wins.

**The uploaded-file download stays:** `farm-crops/{id}/soil-report` (`FarmCropController@currentSoilReport`) downloads the farmer's uploaded report, not the generated one. Keep every frontend call to it.

## 1. Goal

Remove the frontend implementation of:

1. **Soil Extraction:** reading values from an uploaded report.
2. **The generated Soil Health Report:** full view, cards, history cards and PDF download. The one exception is the timeline summary card (section 3).
3. **Fertilizer Recommendation:** the admin module and the farmer dialog content.
4. **Soil test value rating display:** level badges, lights and ranges shown for lab values.

The UI of everything retained stays exactly as it is: no redesign, no replacement feature, no new package.

**Do not commit.**

## 2. Protected: do not touch

- Smart Action definitions, keys, labels, icons, buttons, the registry and translations.
- **Allowed narrow edits in protected files** (nothing else in these files changes):
  - `SmartActionDialog.tsx`: remove only the `soilReportDialog` registration and import (around line 42).
  - `CropTimeline.tsx`: remove only the `onViewSoilReport` wiring (around line 915) and its handler.
  - `smartActionDialogs.ts`: remove only entries for removed dialogs.
- The shared Smart Action dialog infrastructure.
- `AccountDashboardShell`, `AccountSidebar`, `AccountBottomPanel`, `DashboardMap`, and the dashboard state and map helpers.
- The Crop Timeline layout, stages, activity cards, status, notes, scheduling, filters, navigation and statistics.

## 3. Keep: must work exactly as now

- **Soil Assessment dialog:** all seven steps, the draft resume, Finalize, history list and translations. Only the report cards and sections come out (section 4).
- **Soil Test dialog:**
  - the upload screen, file selection and validation, Save Report;
  - **Enter Manually** and its results form, with the same fields, units, method dropdown and validation;
  - correcting saved values (PATCH), adding pages, history, and opening files;
  - the read-only crop state.
- **Admin Soil Test Standards manager:** list, create/edit form, ranges, states, Related nutrients panel, and verify/activate.
- **Admin Soil Problems, Problem Rules, Treatments:** unchanged, unless the backend report says a soil-test part was removed. Then remove only that UI part.
- **The timeline soil report summary card:** keep `SoilReportSummaryCard`, its `SoilReportSummary` type and the `shouldShowSoilReportSummary` guard, **in the same file and folder** (`(protected)/_components/smart-actions/soil-report/`). Do not move it, even though the rest of that folder is deleted. The backend no longer sends `soil_report_summary`, so the card stays hidden.
  - Remove its two buttons and their props: `onView` (opened the full report) and `onCreate` (opened the assessment `screen: "report"`). Both targets are removed. Remove the matching props and handlers in `ActivitySmartActions.tsx`. The card's summary markup stays as it is; the buttons will come back with the rebuilt report.

## 4. Remove

### 4.1 Extraction UI

- The "Reading your report…" loader, polling, start, retry and "Read values from report".
- The review mode of the results form: the prefill from candidates, "please check" marks, Verify & Save through the extraction confirm route, and the `409` reload for attempts.
- Extraction banners such as pending review, reading and failed.
- The extraction API functions, server actions, hooks, types and translation keys.
- Extraction tests.
- **The results form itself stays** for Enter Manually. Remove only the extraction mode and its branches.
- After Save Report, the dialog returns to its normal saved state, with no automatic reading step.

### 4.2 Generated report UI

- The full report view: header, count chips, Listen, update banner, the four sections and the products "more" control.
- The report summary card in the Soil Assessment dialog after saving, and the report card in each history row.
- The report summary shown in the Soil Test dialog after saving, including the "View updated report" button (`SoilTestSmartActionDialog.tsx`, around lines 486–496) and the `initialView: "current"` report mode.
- The whole `smart-actions/soil-report/` folder **except** the summary card file (section 3), including `soilReportDialog` and `SoilReportTechnical.tsx` (the only code that reads `soil_status`).
- PDF download, the report API functions, server actions, hooks, types, state, translation keys and tests.
- **Keep** the timeline summary card (section 3).

### 4.3 Fertilizer Recommendation

- **Admin:**
  - the module `src/app/[locale]/(admin)/admin/(pages)/<fertilizer-recommendation module>/` with its `_components/`;
  - its sidebar or menu entry;
  - its API functions, server actions, types, translations and tests;
  - `RecommendationSummary.tsx`, `FertilizerRecommendationDetails.tsx` and every other component used only by this module.
- **Standards manager:** any UI that calls the removed impact endpoint, such as an impact preview or warning. Remove only that part.
- **Farmer:**
  - any code that calls the removed `account.fertilizer-recommendations.list` route, and any component used only by it.
  - **Keep the Smart Action button and dialog.** The backend audit found no dialog registered for this key, so `SmartActionDialog` already shows its heading-only placeholder. That stays as it is; confirm it in Step 0. Do not create a new placeholder.

### 4.4 Rating display

The backend audit found that Soil Test results carry **no rating fields**; ratings existed only inside the generated report (removed in 4.2). There is no admin Soil Test Reports module. Remove only rating types or helpers that become unused once 4.2 is gone.

### 4.5 Required change: Fertilizer master editor

`FertilizerEditor.tsx` (step 2) reads nutrient codes and groups from `GET /admin/fertilizer-recommendations/options`, which the backend removes. Switch it to `GET /admin/nutrients/options`, which returns the same data. Change only the API call (and its type, if needed). The editor's UI and behaviour stay identical.

### 4.6 Standards manager warnings

The backend no longer returns `data.impact` (update, unverify, deactivate, delete) or the "levels removed" / "level usage" warnings in `data.warnings`. Remove only the UI that shows them. A delete now returns `data: null`.

- **Edit-page save confirm:** keep the confirm with the sentence that saving resets Verified and Active (the reset still happens). Remove only the counts and usage lines that came from impact.
- **Delete button:** keep it disabled for an **active** standard with "Deactivate it first" (known from the standard itself). Remove only the in-use check that needed impact. If the backend delete guard refuses an in-use standard, show its error message as the existing error handling does.
- **`ProductConfirmDialog`:** keep its `children` and `confirmDisabled` props and their tests, even if they lose callers.

## 5. How to remove

- Classify every hit as **KEEP**, **REMOVE**, **PARTIAL** (remove only the branch or block), **SHARED** or **PROTECTED**. Never decide by file name. "Add Soil Report" is the upload and stays.
- Delete files used only by removed features.
- Clean up imports, state variables, props, types and dead branches. Leave no commented-out code.
- Remove translation keys from `en` and `hi` together, keeping the two in parity.
- Every call to a removed backend route must be gone (check against the backend working tree, which wins over any pasted report).
- Shared components stay in `src/components/admin/common`. Do not move or restructure anything.

## 6. Step 0: audit and plan (no code yet)

Post the following, then **wait for my OK**:

1. **An inventory table:** file · component/function · what it does · category · reason.
2. **Every frontend call** to the routes and fields the backend removed, with file:line.
3. **The Fertilizer Recommendation Smart Action:** how it opens today, and confirm it keeps the existing heading-only placeholder.
4. **The timeline summary card:** confirm it hides when `soil_report_summary` is missing.
5. **The Soil Test results form:** which branches belong to extraction, and which to manual entry.
6. **Risks,** and the tests that guard retained features.
7. **The test baseline before any change:** the known baseline is 14 failures.

## 7. Verification

- Run `npx tsc --noEmit`, `npm run lint`, the Prettier check, `node --test tests/*.test.cjs` and `npm run build`. Report the real results: **no new failures** compared with the baseline of 14.
- A repo-wide search finds no reference to removed routes, components, types or translation keys.
- **Manual checks** on desktop and mobile, in en and hi:
  - assessment draft → finalize → history works, with no report card;
  - Soil Test upload, Enter Manually, edit values and add pages work, with no reading step;
  - the timeline loads, the soil summary card is hidden, and every Smart Action opens (Fertilizer Recommendation shows its heading-only placeholder, as today);
  - downloading the uploaded soil report (`farm-crops/{id}/soil-report`) still works;
  - the admin Standards manager (create, edit, verify, activate, delete and the delete-guard error) and the Problems/Rules/Treatments screens work, and Fertilizer Recommendation is gone from the menu;
  - the Fertilizer master editor step 2 loads nutrient codes and groups from `/admin/nutrients/options` and saves exactly as before.

## 8. Final report

- Deleted files and modified files, each with one line on what changed.
- The removed translation keys.
- Test and build results compared with the baseline.
- Remaining dependencies or risks.
- Confirmation that the Smart Actions, the Soil Assessment form, the Soil Test upload and manual form, and the timeline are unchanged.

---
**Backend final report (paste below):**
