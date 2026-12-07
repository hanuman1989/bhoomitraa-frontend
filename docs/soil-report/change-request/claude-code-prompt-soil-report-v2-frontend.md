# Claude Code task (Frontend): Soil Report v2 — information-only treatments, Update report, working soil-test button

**Repo:** `bhoomitraa-frontend`. **Run after the backend v2 task.** Paste the backend final report (section "v2" of `docs/soil-report/SOIL_REPORT_IMPLEMENTATION.md`) below; it is the only source for API fields.
This updates the **already built** Soil Report UI (`_components/smart-actions/soil-report/`). Read it before changing anything.

## 0. Goal

1. **Information-only treatments.** Replace the bare locked card with a full, clearly warned card: the farmer can read everything about the treatment but is told not to use it without a soil test.
2. **Update report.** A small button on the report rebuilds it with the latest verified guidance (same answers).
3. **Upload soil test report works.** The button opens the existing Soil Test Smart Action; texts no longer promise to "unlock" treatments.

## 1. Ground rules

1. Read `AGENTS.md`, `SMART_ACTIONS.md`, the current soil-report components, the Soil Assessment dialog adapter (view stack), the Soil Test Smart Action registration in `smartActionDialogs.ts`, and the backend contract below.
2. **Clean, reusable code:** change the existing components; keep them presentational (no fetching inside `soil-report/`). The adapter does the calls. Small components, readable names, no new libraries.
3. Theme tokens only (warning / gray / success…), dark mode, logical properties; status never shown by colour alone.
4. Labels and texts come from the API (`{en, hi}`); add UI-only keys under `farmerCropTimeline.smartActions.soilReport.*`.
5. Don't change unrelated code. Do not commit.

## 2. Step 0 — plan first

Report: current treatment card variants; how the dialog adapter switches views; how another Smart Action (Soil Test) can be opened from inside a Smart Action dialog today; files to change; contract gaps. **Wait for my OK.**

## 3. Changes

### 3.1 `SoilReportTreatmentCard` — variant by `advisory`
- **`recommended`:** unchanged.
- **`information_only`** (replaces the locked card):
  - Top **warning box** (warning tokens, icon + text from `warning`): "Do not use this without a soil test…" in en + hi. Always visible.
  - Chips: `advisory_label` ("Information only"), timing chip, type chip, expert chip when present.
  - Short description visible.
  - Collapsed toggle titled from `details_title` ("For information — after a soil test"). Expanded: Benefits, How to apply, Precautions, Expected improvement, images, and products under `fertilizer_title` ("Possible products after a soil test") with `products_note`. No quantities.
  - Actions: **Upload soil test report** (3.3).
  - Never shown in the plan (the API already excludes it; do not add it client-side).
- **v1 fallback** (`details_unavailable: true`): warning box, short description, text "Full details are available in the updated report." and an **Update report** link that triggers 3.2.
- Reference rows unchanged.

### 3.2 Update report
- In `SoilReportHeader`, next to "Based on your assessment of …", show a small secondary button **Update report** (refresh icon) only when `can_regenerate` is true. Show `updated_label` ("Updated on … · version 2") under the strip when present.
- Click → existing confirm dialog with `regenerate.confirm_title` / `confirm_text` (from API or lang) → call `regenerateSoilReport(…)` (new server action + API function using the backend route) → show the existing **Preparing** state → render the returned report.
- Toast with the API message: "Your report has been updated." or "Your report is already up to date."
- 429 (throttle): show "Please wait a minute and try again." Keep the current report on screen. Other errors: error toast, keep the current report.
- After success, refresh the timeline panel summary and history rows the same way `onSaved`/refresh works today (no full page reload).

### 3.3 Upload soil test report
- Every **Upload soil test report** button (information-only cards and the "Not checked" block) opens the **Soil Test Smart Action** for the same activity through the existing dialog mechanism. Push it onto the dialog's view stack (or switch dialogs, whichever the existing pattern supports) so **Back/Close** returns the farmer to the report.
- If the activity has no Soil Test action configured, hide the button.
- Texts: use `not_checked.text` and `soil_test_cta.text` from the API; remove any client text that says uploading "unlocks" treatments.

### 3.4 Counts
- Third tile uses the API label "Need a soil test first".

## 4. Server action / API
- `regenerateSoilReport(activityId | farmId, assessmentId)` in the existing account crop-timeline actions + API files, both prefixes as with `generateSoilReport`.
- Types: add `advisory`, `advisory_label`, `warning`, `details_title`, `fertilizer_title`, `details_unavailable` to the treatment type; `revision`, `updated_label`, `can_regenerate`, `regenerate_hint` to the report type. Keep `locked` optional (deprecated).

## 5. Tests (extend the existing soil-report tests)
1. Information-only card: warning visible, details collapsed then expanded with all sections and products, no quantities, not in plan.
2. v1 fallback card shows the Update report link.
3. Update report: hidden when `can_regenerate` false; confirm → preparing → updated report + toast; unchanged message; 429 message; error keeps report; timeline/history refreshed.
4. Upload soil test opens the Soil Test Smart Action and Back returns to the report; hidden when not configured.
5. Shared components still have no fetch/server-action imports.
6. Regressions: soil report, soil assessment, timeline.

Run `npx tsc --noEmit`, `npm run lint`, Prettier check, `node --test tests/*.test.cjs`, `npm run build`. **Report real results only.**

## 6. Acceptance
- [ ] Aluminium Toxicity-type findings show the full Agricultural Liming information with a clear "don't use without a soil test" warning and possible products, not a bare lock.
- [ ] Update report rebuilds the report and shows the new version label; unchanged reports say so.
- [ ] Upload soil test report opens the Soil Test dialog and returns to the report.
- [ ] No "unlocks" promise anywhere; en + hi texts; mobile and dark mode fine.

## 7. Final report
Files changed, new server action, types, navigation between report and Soil Test, screenshots (information-only card collapsed/expanded, updated header), test results, deviations.

---
**Backend v2 contract (paste below):**
