# Claude Code task (Frontend): Farmer Soil Report — Next.js

**Repo:** `bhoomitraa-frontend` (Next.js App Router, TypeScript, Tailwind, next-intl).
**Run after the backend task.** Paste the backend **final report / API contract** under this prompt. It is the only source for API fields.

## 0. Goal

Show the Soil Report that the backend builds for each saved Soil Assessment, in three places:

1. **Crop Timeline → Soil and Field Assessment → Smart Actions:** a **Soil report** panel for the **latest** assessment, directly **below** the Soil Assessment / Soil Test tiles.
2. **Assessment saved** summary (Soil Assessment dialog): a report banner and a **View report** button.
3. **Soil Assessment History:** a **View report** button (or **Create report** for older assessments) at the end of every assessment section, plus a count chip in each section header.

Plus: after **Save** on Step 7 the dialog shows **Preparing your soil report…**, then the report (or a failure state with **Try again** — the assessment is already saved).

Reference (read it if present; this prompt is complete without it):
- `docs/soil-report/soil-report-prototype.html` — clickable prototype of all screens, states and navigation. Read its source for behaviour and layout. **Its colours, sample data and engine are not to be copied**: the backend computes everything, and colours come from the existing theme.

## 1. Ground rules (read first)

1. **Read before coding:** `AGENTS.md`, `SMART_ACTIONS.md` (all of it), the backend final report below, and the **finished Soil Assessment Smart Action** frontend end to end (shared components, timeline adapter, server actions, reducer, tests).
2. **Inspect and reuse:** `SmartActionDialog`, `SmartActionShell`, `TimelineDialogShell`, the Soil Assessment shared components (`SoilAssessmentReview` read-only mode, `SoilAssessmentHistory`), `soilAssessmentImages.ts`, `CropNotice`, `cropButton`, `cropPrimary`, `IconTile`, `@/icons`, the server action `run()` helper, the existing skeleton, error box with Retry, toasts.
3. **Clean, reusable code is required:**
   - The report UI is a **shared, presentational feature**: typed props and callbacks only; it does not fetch, call server actions, import timeline types or render a dialog frame. It must be reusable later from Farm Manager and Soil Test.
   - Small components, one job each; readable names; comments only where a rule is not obvious.
   - One small hook for loading/generating a report (stale-response safe). No new libraries or state packages.
   - No duplicated markup between the timeline panel, summary banner and history rows: one `SoilReportSummaryCard` with a `variant` prop.
4. **The backend is the truth.** Findings, evidence, treatments, grouping, deduplication, plan, comparison, labels (en + hi) and dates come from the API. **The frontend never evaluates rules or decides eligibility.**
5. **Theme tokens only** (`success`, `warning`, `gray`, `blue-light`, etc.) with dark-mode variants. No hex colours. Static Tailwind classes, logical CSS properties.
6. **Never invent API fields.** If something is missing from the contract, stop and report it.
7. **Don't change unrelated code.** Don't redesign the timeline or the assessment wizard. Never auto-complete the activity or add timeline activities. Do not commit.

## 2. Step 0 — investigate and post a plan (no code yet)

Report: components you will reuse; where the timeline renders the Smart Action tiles (to place the panel); how the Soil Assessment dialog switches views today; files to add/change; types; server actions; contract gaps. **Wait for my OK.**

## 3. Folder layout (per `SMART_ACTIONS.md`)

```text
src/app/[locale]/(account)/account/(protected)/
├── _components/smart-actions/soil-report/            # shared, reusable (no fetching, no dialog frame)
│   ├── SoilReportView.tsx             # whole report: header, comparison, overview, plan, problems, not-checked
│   ├── SoilReportHeader.tsx           # saved strip, older-report notice, title, count tiles, View answers toggle
│   ├── SoilReportComparison.tsx       # New / No longer found / Still found
│   ├── SoilReportProblemList.tsx      # overview rows that scroll to a problem
│   ├── SoilReportPlan.tsx             # plan by time columns
│   ├── SoilReportProblemSection.tsx   # one finding: why, causes, impact, signs, confirm, treatment groups
│   ├── SoilReportTreatmentCard.tsx    # full card / locked card / reference row; details toggle; product options
│   ├── SoilReportSummaryCard.tsx      # variant: "timeline" | "banner" | "history"
│   ├── SoilReportStates.tsx           # Preparing (skeleton), Failed (Try again), No problems found
│   └── useSoilReport.ts               # load / generate a report by assessment id; stale-response guard
├── _components/smart-actions/soil-assessment/       # existing — small changes only
│   ├── SoilAssessmentReview.tsx       # read-only summary: add report banner slot
│   └── SoilAssessmentHistory.tsx      # add count chip + View report / Create report per section
└── crop-timeline/_components/
    ├── …existing Smart Actions block… # render <SoilReportSummaryCard variant="timeline"> below the tiles
    └── smart-actions/soil-assessment/SoilAssessmentSmartActionDialog.tsx  # adapter: views + back stack
```

- **Types** in `src/types/account/cropTimeline.ts` (or the file the Soil Assessment types already use), matching the backend Resources exactly: `SoilReport`, `SoilReportSummary`, `SoilReportFinding`, `SoilReportTreatment`, `SoilReportTreatmentEntry` (full | reference), `SoilReportPlanColumn`, `SoilReportComparison`.
- **API calls** in the existing account crop-timeline API file; **server actions** in the existing account actions file: `getSoilReport(activityId, assessmentId)`, `generateSoilReport(activityId, assessmentId)`.
- Leave out a file if it stays tiny (e.g. merge Comparison into Header) and say so in the report.

## 4. Behaviour

### 4.1 Timeline panel (below the Smart Action tiles)
- Shown only when the activity has `soil_report_summary`.
- Content: "Soil report · मिट्टी की रिपोर्ट", "From your assessment on {date} · {area}", **Latest** chip, count chip ("2 problems found" / "No problems found"), up to 3 finding chips (image, name, evidence badge) + "+n more", the changes line ("Since 3 Dec: new …, no longer found …") when present.
- Buttons: **View report** (opens the Soil Assessment dialog directly on the report view) and **All assessments & reports** (opens it on History).
- If `can_create`: text "This assessment has no report yet." and **Create report**.
- Opening uses the existing `SmartActionDialog` mechanism with an initial view parameter; no separate dialog component.

### 4.2 Assessment saved summary
- A report banner above the answers: count text + finding names + **View report** (or **Create report**).
- Footer: History · New Assessment · **View report** (primary) · Close.

### 4.3 History
- Each section header: date, source/area, **Latest** chip on the first, and a count chip (problems found / No problems found / No report yet).
- Each section ends with a footer row: finding names (or "Nothing you reported points to a known problem.") and **View report**; for older assessments without a report: "Saved before soil reports were available." and **Create report**.

### 4.4 After Save on Step 7
- Existing finalize flow stays. Then read `report.status` from the finalize response:
  - `ready` → show the report view (`onSaved(result)` is still called exactly as today).
  - `failed` → Failed state: "We could not prepare the report" + "Your assessment is saved. Nothing is lost." + **Try again** (calls generate) and Close.
- While generating (Try again / Create report): Preparing state with skeleton and "Your answers are saved." Block double clicks.

### 4.5 Report view (`SoilReportView`)
In this order (match the prototype):
1. **Older-report notice** when `is_latest = false`: "Older report from your assessment on {date}…" + **Open latest report**.
2. **Based on** strip: assessment date/time + area + **View answers** toggle (shows the read-only answers using the existing Review rows).
3. Title "Your soil report / आपकी मिट्टी की रिपोर्ट", the basis sentence, and three count tiles (Problems found · Treatments · Locked until soil test).
4. **Comparison** (if present): New / No longer found / Still found.
5. **Missing notice** (if present).
6. **No findings** → the "No problems found from your answers" block (never "healthy soil").
7. **Problems found** overview: image, en + hi name, priority chip, evidence chip, treatment count; clicking scrolls to and opens that problem.
8. **Your plan by time**: columns from `plan`, each item with "For: …" and timing; note "Nothing is added to your timeline unless you choose to."
9. **Problem sections**: collapsible; the first open by default. Inside: short description; "Why we show this — you told us:" chips; causes / effect on crop / signs / how to confirm (2 columns, 1 on mobile); then **Treatments for {problem}** grouped by the API group labels in API order.
10. **Treatment card** (`SoilReportTreatmentCard`):
    - **Full:** image (first image; "{n} photos" caption; tap opens the existing image viewer if one exists, otherwise skip), en + hi name, timing chip, type chip, "Ask an expert first" chip, short description, **How to apply, precautions and products** toggle → Benefits / How to apply / Precautions (danger label) / Expected improvement / Product options with the "not all are needed" heading and the quantity note.
    - **Locked:** muted card, "Needs soil test" chip, short description, "How to apply is shown after a soil test confirms this problem." + **Upload soil test report** (opens the existing Soil Test Smart Action through the same dialog mechanism, if available; otherwise hide the button).
    - **Reference:** one row "{name} — full details under {problem}" that scrolls to the owner problem.
11. **Not checked in this report** block + **Upload soil test report**; then the disclaimer text.
- Footer: **All assessments & reports** · **Done**.

### 4.6 Navigation inside the Soil Assessment dialog
- Add views `report`, `reportPreparing`, `reportFailed` to the existing view handling. Keep a small **back stack** (e.g. summary → history → report) so **← Back** returns to the previous view with its scroll position; Close closes everything.
- Opening from the timeline panel starts the stack at `report` or `history`.
- Late responses must not overwrite a newer view (reuse the existing stale-response guard pattern).

## 5. Accessibility, mobile, images
- Collapsible sections use `button` + `aria-expanded`; the overview rows are links/buttons that move focus to the problem heading.
- Status is never colour-only (always text).
- Mobile: the existing near-full-screen dialog; sticky footer; tiles stay 3 across with smaller numbers; 2-column grids become 1 column; treatment image goes full width above the text; touch targets ≥ 44 px; no horizontal overflow.
- Images: API URLs for problems/treatments/fertilizers; answer images use `soilAssessmentImages.ts`; missing images show the existing placeholder.

## 6. Translations
Add UI-only keys under `farmerCropTimeline.smartActions.soilReport.*` in `en.json` and `hi.json`: section titles, buttons (View report, Create report, Try again, All assessments & reports, Open latest report, View answers / Hide answers, Done, Back, Upload soil test report), preparing/failed texts, toggle texts. All agricultural text, labels and dates come from the API.

## 7. Tests
Extend `tests/farmerCropTimeline.test.cjs` in the existing style, plus focused tests:
1. Timeline panel renders from `soil_report_summary` (chips, +n more, changes line, can_create) and opens the dialog on report / history.
2. Summary banner and footer View report; history count chips and per-section View report / Create report.
3. Finalize `ready` → report view; `failed` → failed state → Try again → Preparing → report.
4. Report view: older notice, comparison, missing notice, no-findings block, overview scroll, plan columns, first problem open, treatment full / locked / reference variants, details toggle, product options.
5. Back stack (summary → history → report → Back) and Close; stale responses ignored.
6. Shared components have no fetch/server-action/timeline imports (static check like the existing smart-action tests).
7. Regressions: Soil Assessment wizard, Crop Details and timeline tests pass.

**Run:** `npx tsc --noEmit`, `npm run lint`, the Prettier check, `node --test tests/*.test.cjs`, `npm run build`. **Report real results only.**

## 8. Acceptance checklist
- [ ] Timeline shows the latest report panel under Smart Actions; View report and All assessments & reports work.
- [ ] Assessment saved summary has the banner and View report.
- [ ] Every history section has a count chip and View report / Create report.
- [ ] Save → Preparing → report; failure keeps the assessment and Try again works.
- [ ] Report shows problems with their own grouped treatments, locked and reference treatments, plan by time, comparison and not-checked block; en + hi visible.
- [ ] Back returns to the previous view; Close closes all; no activity is auto-completed or created.
- [ ] Shared report components are presentational and reusable; theme tokens only; desktop, mobile and dark mode work.

## 9. Final report
Files created/changed and the component tree; server actions and backend fields used; navigation/back-stack design; translation keys; screenshots (desktop + mobile) if possible; test results; deviations and blockers.

---
**Backend API contract (paste the backend final report below):**
