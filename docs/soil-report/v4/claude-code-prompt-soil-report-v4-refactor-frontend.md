# Claude Code task (Frontend): Soil Report v4 — build the farmer report from prototype v7

**Repo:** `bhoomitraa-frontend` (Next.js App Router, TypeScript, Tailwind, next-intl). **The backend v4 refactor is done.**

**These files are already copied into this repo at `docs/soil-report/v4/`. Read them first:**

| File | Put it at | Why |
|---|---|---|
| `soil-report-prototype-v7.html` | `docs/soil-report/v4/` | The approved design. Open it in a browser and try "Soil assessment only", "Soil test only" and "Both" in Hindi and English. Its data is sample only. |
| `SOIL_REPORT_IMPLEMENTATION.md` | `docs/soil-report/v4/` | **The API contract.** Section 5 lists every field, and section 8 lists what was removed. It is the only source for field names. |
| `SOIL_REPORT_READ_FLOW.md` | `docs/soil-report/v4/` | Routes, saved vs live, versions. |
| `examples/*.json` | `docs/soil-report/v4/examples/` | Real responses for the four modes (`report-assessment`, `report-soil-test`, `report-combined`, `report-none`) and their `summary-*`. Use them as fixtures in tests. |

## 0. Goal

Our farmers cannot read much. Replace the current soil report screens with the v7 design. The farmer must see, with **nothing locked**:
- what the report is made from;
- **three counts** (problems, treatments, fertilizers);
- their soil;
- every problem with **its own treatments inside it**;
- which fertilizer to use, under an **"ask an expert"** alert;
- what to do next.

The farmer never chooses the report basis; the API decides it.

## 1. Ground rules (strict)

1. **Read first:**
   - `AGENTS.md` and `SMART_ACTIONS.md`;
   - the files above;
   - the existing `_components/smart-actions/soil-report/*`;
   - the Soil Assessment and Soil Test Smart Action adapters, their view stack and `smartActionDialogs.ts`;
   - the crop timeline activity card where `soil_report_summary` is shown;
   - the existing API functions, server actions and types for soil reports.
2. **Refactor, don't duplicate.**
   - Rework the existing soil-report components to the new contract, and delete the ones that only rendered removed fields: the 4-question summary, the 8 sections, plan, locked/information-only cards, advisory chips, old counts and the "not checked" block.
   - Delete their types and i18n keys too, and list everything you removed.
   - Do not keep two report UIs side by side.
3. **Do not change other features:**
   - the Soil Assessment wizard and its history list (only its report summary row changes);
   - the Soil Test dialog (upload, OCR review, confirm, edit, files, history);
   - other Smart Actions, the timeline layout, admin pages.
4. **The backend is the truth.** Every text, count, colour, order, alert and label comes from the API.
   - The browser calculates nothing: no counts, no sorting, no nutrient or area maths, no deciding alerts.
   - Show the locale's text from `{en, hi}`, with fallback to `en`, one language at a time.
5. **Clean and easy to read:**
   - small presentational components with one job;
   - `soil-report/` components never fetch; the adapters call the API;
   - explicit types and no `any`;
   - flat JSX with early returns;
   - no new libraries, state packages or form libraries.
6. Theme tokens, dark mode, logical properties.
   - Touch targets ≥ 48 px.
   - Mobile first (360 px).
   - Every colour light has its word beside it.
   - Dialogs and sheets trap focus; Esc closes them.
7. Do not change unrelated code. Do not commit.

## 2. Step 0 — plan first (no code)

Report back on:
- every place a soil report or its summary is shown or opened today: the timeline activity card, the Soil Assessment "saved" summary, history rows, finalize, the dialog `latest_report`, Crop Manager, Farm Manager;
- the components, types, API functions and i18n keys you will keep, rewrite or delete;
- how the Soil Test and Soil Assessment dialogs are opened from inside another smart action (view stack);
- any field in this prompt that is missing from the contract.

**Wait for my OK.**

## 3. Which route each place uses

| Opened from | Request |
|---|---|
| Timeline activity card | `GET /api/account/farm-crops/{report_route.crop_cycle_id}/soil-health-report` |
| Farm Manager (no crop) | `GET /api/account/farms/{farm}/soil-health-report` |
| Assessment history row / "Assessment saved" / finalize | `GET …/soil-assessment/history/{assessment}/report` (the base the dialog already uses) |
| "Create report" (`status: missing`, `can_create`) | `POST …/history/{assessment}/report` |
| `actions.update = "update"` (saved) | the matching `POST`: `…/soil-health-report` for crop/farm, `…/history/{assessment}/report/regenerate` for an assessment report |
| `actions.update = "refresh"` (live) | re-run the `GET` |

Handle the standard envelope, and handle 404 (no report yet → show Create report), 422, and 429 ("Please wait a minute and try again").

## 4. The report screen (follow prototype v7 top to bottom)

It is one scrolling dialog or page, reusing the existing Smart Action dialog shell.

1. **Header:**
   - the title, then the crop line from `context`, for example "Wheat · Mall 9 Bigha · 1.36 acre";
   - the version line: saved → "Version n · date" (`revision`, `generated_at_label`); live → "Live report";
   - the close button.
2. **Notices (only when present), as banners at the top:**
   - `update_notice` (an old report): button **Update report**;
   - `newer_evidence_notice` (`newer_evidence_available`): **Update report**;
   - `older_notice` with a link to `latest_report`;
   - `soil.old_test_note`.
3. **Basis line:** `basis_line`, with 📝 for `assessment` and 🧪 for `soil_test` / `combined`.
4. **Three count tiles:** `counts` + `counts_labels`. Problems are red, treatments green, fertilizers blue, each with a big number and its word.
5. **Listen button:** `speechSynthesis` with `hi-IN` / `en-IN` speaks `listen_text`. Hide it when the browser cannot speak, and stop it when the screen closes. Keep it in one small hook.
6. **Sticky jump bar:** ① Your soil · ② Problems & treatment · ③ Fertilizer · ④ What next. It scrolls to each section, and the sections leave room for the sticky header.
7. **① Your soil (`soil`):**
   - **Lab tiles:** `label`, then the light dot + `level` (or "Ask expert" for a state that is not classified), then a small `value_label`. Show `reason` only in Technical details.
   - **Answer cards:** `answers` (category label + value).
   - **`tip`** in a soft blue box, when present.
8. **② Problems (`problems`):**
   - Show a line "n problems found. Tap a problem to see its treatment."
   - Each problem is an accordion card, and **the first is open**. The closed card shows:
     - a number circle;
     - a left border in its `colour` (red/amber);
     - the `name` and `meaning`;
     - the `evidence_label` tag and a "n treatments" tag.
   - The open card shows:
     - `message` (when present) in a blue note;
     - `why` chips, 🧪 for lab and 📝 for answers;
     - **"Treatment"**: the problem's `treatments` **in their given order**. `reference: false` → the full treatment card. `reference: true` → one line "Name — explained above". If there are none → `no_treatment_text`.
     - "More about this problem ▾", which expands `details` (causes, crop impact, signs, how to confirm).
   - Do **not** render `not_confirmed` as a second list: those problems are already in `problems`, with their `message`. (The backend keeps both for the record.)
9. **Treatment card** (from `treatments[id]`):
   - `name`, the `timing_label` chip and `short_description`;
   - `alert_text` in a yellow 👨‍🌾 box (when `alert` is set);
   - `fertilizers`: a heading "Fertilizer for this (use any one)" with chips (name + image/swatch);
   - the **How to do it** button.
10. **How to do it sheet:** a bottom sheet on mobile, a dialog on desktop. It contains:
    - the timing chip and the name;
    - `alert_text`;
    - `short_description`;
    - `how_to.guidance` with **its line breaks kept** (`white-space: pre-line`);
    - `how_to.precautions` in a red "Take care" box;
    - images;
    - the fertilizer chips with "Amount: ask expert";
    - **Listen** (it speaks the name + guidance + precautions) and **OK**.
11. **③ Fertilizer (`fertilizer`):**
    - **Always first:** the `expert_alert` box (big yellow, 👨‍🌾, title + text), then `basis_note`.
    - `available: false` → show `reason`. Still show `treatment_products` and `precautions`.
    - **A. What your crop needs:** a `nutrients` list. Each row shows:
      - the name;
      - `basis_label` with 🧪 (soil test) or 📋 (general), and the light dot when present;
      - on the right: `crop_total_label` (big), or "Not needed" for `not_needed`, or `unavailable_label` in grey.
    - **B. Fertilizers that give these nutrients:** `crop_products` groups. Each group has:
      - its `label`, with "— use any one" when it has more than one item;
      - items with name, image/swatch, the `also_gives` line ("Also gives …", from the API label), and the `amount_label` tag.
      - **All fertilizers are in the response, best first.** Show the first `visible_count` items. When `more_label` is set, show a button with that text (for example "See 5 more options ▾"). Tapping it shows the rest in place, and the same button then reads "Show less ▴". Nothing is locked or removed. Missing `visible_count` (older responses) → show all items.

      Never show an amount number.
    - **C. Fertilizers for soil treatment:** `treatment_products` groups, each with the treatment name, "use any one", items, and `alert_text`.
    - **When to apply:** the `timing` rows, or `timing_note`.
    - **Take care:** `precautions` as a list in a red box.
12. **④ What next:**
    - `next_steps` in the given order: number, timing chip, name, "👨‍🌾 ask expert first" when `ask_expert`, and a ▶ button that opens the How to do it sheet.
    - The `actions` buttons:
      - `soil_test` → "Add soil test (optional)" or "View soil test". Both open the existing Soil Test Smart Action on the view stack; Back returns to the report.
      - `assessment` → "Do soil assessment" or "New assessment". This opens the Soil Assessment Smart Action.
      - `update` → **Update report** (confirm, then the preparing state, then the new report and a toast) or **Refresh**.
13. **Technical details:** a collapsed row at the bottom with `technical` (measurements with reasons, standards, matched rules, recommendation rows and reasons, engine/snapshot version).
14. **Treatment order:** JavaScript reorders integer object keys, so never iterate `treatments` directly. Use `problems[].treatments` and `next_steps` for order.

## 5. The summary card (`soil_report_summary` and the other summary places)

Build one component, `SoilReportSummaryCard`, and use it everywhere the summary shape appears.

- **Timeline activity card:** `soil_assessment` and `soil_test` carry the **same** summary. Show it **once** per activity, under the Smart Actions, taken from whichever entry has it.
- **Card content:**
  - the title "Your soil report";
  - `basis_line`;
  - the three count tiles;
  - up to 3 `top_problems` chips, each a colour dot + name;
  - a "● New information is available" line when `newer_evidence_available`;
  - the full-width button **See full report →**.
- **`status: "none"`:** the same card (counts may be 0 except fertilizers); the button still opens the live report.
- **`status: "missing"`:** "No report yet" + **Create report** (`POST` with `assessment_id`); it opens the report after creation.
- Soil Assessment "saved" summary, dialog `latest_report`, history rows and the finalize result use the same component, in a compact variant without top problems. The button opens that assessment's report.

## 6. Types, API and i18n

- **Types:** `SoilReport` (the full v4 contract), `SoilReportSummary`, `SoilReportTreatment`, `SoilReportProblem`, `SoilReportFertilizer`, and so on, mirroring section 5 of the implementation doc. Delete the v1–v3 report types.
- **API functions and server actions:** keep the existing ones for the assessment routes, and add or adjust `getSoilHealthReport` / `updateSoilHealthReport` for the crop and farm routes. Use the existing patterns.
- **UI-only strings** (jump bar, "Tap a problem…", "Treatment", "More about this problem", "explained above", "use any one", "See full report", "Live report", "Version", headings A/B/C, "Show less", "When to apply", "Take care", button labels) go under the existing `farmerCropTimeline.smartActions.soilReport.*` namespace, in en and hi. Everything else comes from the API.

## 7. Tests

1. Render each `docs/soil-report/v4/examples/report-*.json` and check:
   - basis line, counts, sections ①–④;
   - nested treatments with `reference` lines;
   - alerts;
   - the fertilizer A/B/C blocks;
   - no amount numbers;
   - nothing shows as locked.
2. **Problem accordion:** the first is open; one tap toggles; "More about this problem" works.
3. **How to do it sheet:** line breaks are kept; precautions; fertilizer chips; focus trap and Esc; Listen.
4. **Fertilizer:**
   - a group with 5 items and `visible_count: 3` shows 3, then "See 2 more options" shows all 5 and "Show less" folds them again; a group without `more_label` has no button;
   - `available: false` shows the reason, with treatment products and precautions still visible;
   - `not_needed`, unavailable and general vs soil-test labels render.
5. **Summary card** in all three statuses (`ready`, `none`, `missing`). It shows once when both smart actions carry it, and Create report calls `POST` and then opens the report.
6. **Actions:**
   - Update report (saved) → `POST`, preparing, new version, toast;
   - Refresh (live) → `GET`;
   - 429 message;
   - Add/View soil test opens the Soil Test dialog, and Back returns.
7. **Notices:** `update_notice`, `newer_evidence_notice` and `older_notice` banners.
8. **Language:** one language with `en` fallback; works at 360 px and in dark mode.
9. **Clean code:** no fetch or server-action imports inside `soil-report/`; no leftover old components, types or keys.
10. **Regressions:** soil assessment, soil test, timeline, crop details.

Run `npx tsc --noEmit`, `npm run lint`, the Prettier check, `node --test tests/*.test.cjs` and `npm run build`. **Report real results only.**

## 8. Acceptance

- [ ] A farmer who reads Hindi slowly can see within 10 seconds how many problems there are, what to do first, and that a fertilizer needs expert advice.
- [ ] Every problem, treatment and fertilizer is visible; there are no locks, only alerts.
- [ ] The timeline card, the summary rows and the report show the same three counts.
- [ ] The screens look like prototype v7 on mobile and desktop.

## 9. Final report

Include:
- the files added, changed and deleted;
- the removed types and i18n keys;
- the new i18n keys (en/hi);
- how each entry point opens the report;
- mobile screenshots: the timeline card, report top (counts), an open problem with treatments, the How to do it sheet, the fertilizer section, What next;
- test results;
- deviations and contract gaps.
