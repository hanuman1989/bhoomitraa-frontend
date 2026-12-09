# Claude Code task (Frontend): Soil Health Report v3 — complete report, Soil Test review form, complete fertilizer guidance

**Repo:** `bhoomitraa-frontend`. **Run this after the backend v3 corrections task** ("Soil Health Report v3 Backend Corrections and Complete Fertilizer Guidance" plus section 11, "No-Blockage and Soil Test Classification Compatibility").

**Paste the backend final implementation report below.** Use its "Frontend integration requirements" and the v3 section of `docs/soil-report/SOIL_REPORT_IMPLEMENTATION.md`. They are the **only** source for API fields, routes and states.

**Attach for the look only:** `docs/soil-report/v3/soil-health-report-prototype-v6.html`. It shows the style:
- plain words and big touch targets;
- status lights with words;
- the 4-question summary;
- the 8 sections;
- the "How to do it" sheet.

It also shows the v6 additions: products with approved amounts, "any one" alternatives, application timing, the live/saved report header, the newer-evidence banner, the plan-save confirm, and the Soil Test form with one Confirm & Save and the details expander. **All its ranges, compositions, allocation, amounts and timings are sample values.** The real ones come from the backend. Where the prototype differs from this prompt, **this prompt wins**.

## 0. Goal

Many of our farmers cannot read much. When a farmer opens the report, he must first see **"क्या करना है?"**: 4 plain questions and answers. Below that come the 8 report sections. The report is complete **with or without a soil lab test**, and nothing in it may block the rest.

This task covers four parts:
1. **The report screen:** summary + 8 sections, with all the new backend states.
2. **Complete fertilizer guidance:**
   - nutrient requirements;
   - eligible products and alternatives;
   - validated product quantity;
   - application timing;
   - precautions;
   - treatment-related products;
   - clear "not available" reasons.

   **No cost anywhere.**
3. **The Soil Test review form:** one **Confirm & Save** for the whole reviewed form. It captures the measurement details the backend needs for classification, using farmer-friendly labels.
4. **Live and saved reports:** each is shown correctly.

## 1. Ground rules (strict)

1. **Read first:**
   - `AGENTS.md` and `SMART_ACTIONS.md`;
   - the existing `_components/smart-actions/soil-report/*`;
   - the Soil Assessment and **Soil Test** Smart Action components (upload, extraction review, manual entry, results form, history), their adapters and view stack;
   - `smartActionDialogs.ts`;
   - any Crop Manager report entry;
   - the backend report below.
2. **Reuse first.** Extend the existing components:
   - report: header, problem list, treatment card, conditional card, Update report, states, `useSoilReport`;
   - Soil Test: results form, field component, extraction review, Confirm & Save.

   Do not create parallel versions. Add a component only for a new job, such as the summary block, a section, the fertilizer requirement table or the product guidance list.
3. **The backend is the truth.** All texts, lights, statuses, reasons, quantities, timing, alternatives and availability states come from the API. The browser **calculates nothing scientific**:
   - no classification;
   - no unit or area conversion;
   - no product quantity;
   - no adding of General and Soil-test amounts.

   Show the locale's text from `{en, hi}` with fallback to `en`, one language at a time.
4. **Never show a missing amount as 0.** Show the API's availability state. An explicit zero shows the API's text, for example "No extra nitrogen needed".
5. **Follow the existing structure:**
   - shared report components never fetch; the adapters do the calls;
   - API functions, server actions and types go in their existing files.

   Do not add libraries, a state package, a form library, or any helper/normalization layer.
6. Theme tokens, dark mode, logical properties.
   - Every light and tag has a word.
   - Touch targets ≥ 48 px. Build mobile first (360 px).
7. Do not change unrelated code. Do not commit.

## 2. Step 0 — plan first (no code)

Report back on:
- where the report opens today;
- how the Soil Test results form and extraction review submit today. In particular: does edit mode send only changed fields, and how are unit, basis and method captured now?
- the existing components you will extend;
- the files to change or add;
- any gap between the backend contract and this prompt.

**Wait for my OK.**

## 3. Report screen (one scrolling screen)

### 3.1 Report header line

- **Saved report** (`report_kind` / equivalent from the API):
  - shows "Version n · date";
  - has **Update report** (in Next actions);
  - shows the `newer_evidence_available` banner: "New information is available — update your report".
- **Live report:**
  - shows the API label, for example "Live report — uses your latest information";
  - **no version number, no version history, no "already up to date" message**;
  - the "update" action is a simple **Refresh** that just reloads.
- Older v1/v2 saved reports: show the API's fallback texts, for example "Update the report to see fertilizer guidance", or lab "Not tested".

### 3.2 "क्या करना है?" summary (`summary`)

Keep the agreed design: four numbered question cards and a **Listen** button.
1. **How is my soil?**
   - status circle (`!` / `✓` / `?`) in red/yellow/green/grey;
   - `status_label`;
   - the basis sentence.
2. **What problems were found?** Up to 3 rows (light, name, evidence tag), then "+ n more" → section 4.
3. **What should I do, and when?**
   - numbered tasks: timing chip, name, "for: …", **How to do it**;
   - then "+ n more" → section 5.
4. **What should I be careful about?** The warning lines from the API: the fertilizer warning (naming the nutrients when partial), conditional treatments, "ask an expert", an old soil test, a soil test that could not be used.

Listen: `speechSynthesis` with `hi-IN`/`en-IN` speaks `summary.listen_text`. It is hidden if unsupported, and stops on close. Keep it in one small hook.

### 3.3 The 8 sections (`sections`, API order; an empty section shows its `empty_state` and is never hidden)

1. **Header:** farm, crop, variety, season, district, crop area (with unit), report date, evidence dates, the test's area (crop area / whole farm).
2. **Basis:**
   - the badge (Assessment only / Soil test only / Assessment + soil test / Limited) and one sentence;
   - **the API's lab-usage line**, which separates "report uploaded", "values confirmed", "values usable" and "used in this report". For example: "Your soil test was saved, but some values could not be compared." Never show an unusable test as a successful lab analysis.
   - Plus **Add soil test** (optional) or **Review soil test**.
3. **Soil condition:**
   - the six assessment answers, or "Not done";
   - the lab tiles, one per parameter, from the API state:

     | API state | Tile shows |
     |---|---|
     | classified | light + status word (low, medium, high, very high, deficient, sufficient, excess or another API status), plus the value |
     | pending | "Waiting for your confirmation" |
     | unclassified | "Could not be compared" + the API's plain reason (unit, basis, method, standard not available, more than one standard, outside the ranges, qualifier) |
     | not_tested | "Not tested" |

     One parameter's state never hides another's.
4. **Soil problems:**
   - rows with light, name and evidence tag: You told us / Possible / Confirmed by soil test / **Needs confirmation**;
   - each row expands to the short explanation and details;
   - the API's **contextual not-confirmed messages**, for example "This problem was indicated by your soil assessment. The available laboratory test does not provide enough information to confirm or rule it out." **Remove any client text like "No action needed for now."**
   - One card per problem, even if several rules matched.
5. **Soil treatments:**
   - grouped by problem, using the existing treatment card;
   - a conditional treatment shows its prerequisite ("Only after a soil test confirms it" or "Ask an expert first") and is never shown as a task to do now;
   - related products appear in the card **as names only**; their quantities belong to section 6;
   - no duplicate cards.
6. **Fertilizer guidance** (section 4 below).
7. **Next actions:** buttons from the API capability flags: Add soil test (optional), Review soil test, Do / New assessment, Update report (saved) or Refresh (live), and the Ask-an-expert text. Show "Save as my fertilizer plan" **only if** the API exposes the existing plan action for this report (section 6).
8. **Technical details:** collapsed by default. It contains:
   - measurements (value, unit, basis, method, qualifier, confirmation);
   - the standard code and status;
   - matched rules;
   - the recommendation and nutrient-record references;
   - the allocation/timing evidence references;
   - sources.

## 4. Fertilizer guidance section (new layout)

Show the parts in this order. Every block comes from the API; skip a block only if the API sends nothing for it.

1. **Warning box** (top, when present): the API text.
   - No compatible test: "No compatible soil laboratory test is available. This fertilizer guidance is based on general crop recommendations…" / Hindi.
   - Partial test: the API version naming the nutrients that use General guidance.
2. **Recommendation line:** the crop, the scope and the source, from the API.
   - A **conflicting recommendations** state shows the API reason, and the farmer is told to ask an expert. Nothing is selected.
   - Farm-only: "Select a crop to see fertilizer guidance".
3. **Nutrient requirements.** Two separate groups, never merged:
   - **Based on your soil test:** nutrient, status word, amount per area unit, **total for your crop area** (from the API, with the crop-area label), standard code (small).
   - **General advice:** the same columns, a tinted background, the "General" tag and the reason (not tested, waiting for confirmation, could not compare, standard not available).

   Then:
   - **Not available:** the nutrient + reason, for example "No recommendation for 'very high' level" or "Recommendation not available". A known status with no matching row is shown here; **it is not replaced by the General amount**.
   - Explicit zero: the API text, for example "No extra P needed".
4. **Products to use.** For each product entry, show:
   - the name, an image/swatch, the nutrients it supplies (from the API), and why it applies;
   - the **availability tag** from the API: Approved amount / Product information only / Amount not available / Timing not available / Soil test needed first / Ask an expert / Conflicting guidance;
   - **the amount** only when the API marks it approved, for example "About 65 kg for your 1.36 acre crop", with the API's unit label;
   - **alternatives** as one group with the heading "Use **any one** of these". They are never listed as products to buy together.
   - multi-nutrient products show "also gives: P, S" (from the API), so the farmer does not double up.
5. **When to apply.** Timing rows from the API:
   - stage or timing label (before sowing / at sowing / N days after sowing / a crop stage name);
   - a date label when the API anchors it;
   - an application amount per stage when approved;
   - otherwise "Timing needs confirmation".

   The client never splits amounts or creates dates. The report **never** creates or changes timeline activities.
6. **Already applied** (only if the API sends it): confirmed applications counted, or the API limitation text (for example "Your recorded applications could not be counted").
7. **Precautions:** the API lines in a red "Take care" box.
8. **Treatment-related products:** a separate small list:
   - name, for which treatment, and the "Only after a soil test" / "Can be used" tag;
   - **no duplicate** of a product already shown in point 4: when the API marks it as shared, show "also listed above".
9. **No cost.** Do not show any price, cost, budget or "cost later" text.

## 5. "How to do it" sheet

Open it from a summary task or a treatment card. It is a bottom sheet on mobile and a dialog on desktop. It contains:
- the timing chip and the name;
- the conditional warning (if any);
- `short_description`;
- `application_guidance` with its line breaks kept (`white-space: pre-line`);
- the `precautions` "Take care" box;
- images;
- the related products ("Use any one of these", or "Possible products after a soil test");
- the amount line **exactly as the API sends it**: an approved amount, or "Amount: ask your soil test card or an expert";
- **Listen** and **OK**.

Focus is trapped, and Esc and the backdrop close it.

## 6. Fertilizer plan (only if it already exists)

If the backend contract exposes the **existing** `farm_crop_fertilizer_plans` save action for this report, add one button: "Save as my fertilizer plan". It reuses the existing API and validation, and these rules apply:
- The button shows only for entries the API marks as plan-ready.
- Show a confirm step listing the selected products, amounts and timing.
- Prevent double submit.
- Show the API's duplicate message.

Viewing the report never saves anything. If the contract has no plan action, do not add the button.

## 7. Soil Test review form (Smart Action)

### 7.1 Confirm & Save

- One primary button, **Confirm & Save** / **पुष्टि करें और सहेजें**, for manual entry, extraction review and corrections. There are **no per-value confirm buttons, checkboxes or APIs**.
- Above the button: "Please check all values with your report before saving." / "सहेजने से पहले सभी मान अपनी रिपोर्ट से मिलाकर देखें।"
- The request sends **the whole reviewed collection**:
  - every displayed parameter that has a value, including values inside an expanded or collapsed "More parameters" area that the form holds;
  - their measurement details.

  This **replaces** any "send only changed fields" behaviour for this button; follow the backend contract.
- Blank fields are **never sent and never sent as 0**. Missing parameters stay Not tested.
- Clearing a saved value uses the backend's existing removal rule, after a small confirm.
- After success:
  - show the toast;
  - refresh the timeline;
  - if the API returns a report reference or `newer_evidence_available`, show **View updated report**.

### 7.2 Measurement details (farmer-friendly)

Each value row shows **Value** + **Unit**. Under it there is a small **"More details from your report"** expander with:
- **Reporting basis:** a select with plain labels from the API, for example "Available phosphorus", "P₂O₅ (phosphate)", "Not written on report".
- **Test method:** a select with the API's plain method labels, plus "Not written on report". Only if the API allows it, also a free-text field "Method as written on report".

Rules:
- Show **API labels only**, never internal codes like `available_k`.
- "Not written on report" sends nothing. It is **never** guessed from the nutrient or the unit.
- Extracted metadata arrives prefilled and can be edited.
- A small line under the expander (from the API): "These details help us compare your values. If your report doesn't show them, leave them as 'Not written'."
- After saving, a value whose details are missing still saves. The report then shows it as "Could not be compared" with the reason, and the rest of the report keeps working.

Keep the existing layout, Main / More parameters, 422 per-field errors, and keep values on failure.

## 8. Entry points and timeline card

- Every **View report** opens this screen: the timeline panel, Assessment saved summary, History rows, finalize, Crop Manager (if routed), and Soil Test Confirm & Save → **View updated report**.
- The timeline card shows only:
  - the title;
  - two chips: ✓/○ Soil Assessment, ✓/○ Soil Test (optional);
  - the status circle + `status_label`;
  - the basis sentence;
  - **See what to do →**.
- **Add / Review soil test** opens the existing Soil Test Smart Action on the view stack. Back returns to the report.

## 9. Types / API

- Extend the report types from the backend contract: `summary`, the 8 `sections`, the lab parameter states and reasons, the evidence states (including needs-confirmation), the not-confirmed messages, the live/saved kind, and `newer_evidence_available`.
- Fertilizer types: nutrient requirement (basis, per-area, crop total, reason), product entry (nutrients, availability state, amount, alternatives group, shared-with-treatment flag), timing rows, applied-nutrients info, precautions, treatment products.
- Soil Test payload: results with value, unit, basis, method (and free text only if allowed). Plus the plan action, only if it exists.
- Reuse the existing API functions and server actions; add only what the contract adds.

## 10. Tests

1. **All report modes from the backend examples render the summary and all 8 sections:** assessment only, soil test only, combined, limited, fully compatible, partially compatible, missing metadata, unsupported measurement.
2. **Lab tiles:** each state and reason renders; one parameter's error does not hide the others.
3. **Problems:** the needs-confirmation tag; the contextual not-confirmed message; no "No action needed" text anywhere.
4. **Fertilizer:**
   - the warning (full and partial);
   - the soil-test and General groups are separate;
   - a known status with no row shows "not available", not General;
   - explicit zero;
   - the conflicting state;
   - alternatives show "any one of";
   - an amount appears only when approved;
   - an unavailable amount never shows 0;
   - timing rows or "needs confirmation";
   - treatment products are not duplicated;
   - **no cost text**.
5. **Live vs saved:** live has no version, history or "up to date"; saved shows the version and the newer-evidence banner → update.
6. **Soil Test form:**
   - one Confirm & Save sends the whole reviewed collection with the details;
   - blanks are not sent;
   - "Not written on report" sends nothing;
   - extracted details are prefilled and editable;
   - 422 per field;
   - View updated report after save.
7. **How-to sheet, Listen and Technical details** (collapsed) work as before.
8. **Plan button** only when the API exposes it; it confirms; it cannot be double submitted.
9. **Language:** one language with `en` fallback; 360 px; dark mode. `soil-report/` has no fetch or server-action imports. Regressions: soil report, soil assessment, soil test (upload, extraction, manual, history), timeline.

Run `npx tsc --noEmit`, `npm run lint`, the Prettier check, `node --test tests/*.test.cjs` and `npm run build`. **Report real results only.**

## 11. Acceptance

- [ ] A farmer who reads Hindi slowly can tell what to do first within 10 seconds.
- [ ] The report opens in every mode; a value that can't be compared never blocks the rest.
- [ ] Fertilizer guidance shows requirements, products (alternatives as "any one"), approved amounts and timing, or a clear reason. There are no invented numbers, no merged General + soil-test amounts and no cost.
- [ ] Soil Test: one Confirm & Save with farmer-friendly measurement details, and no internal codes shown.
- [ ] Live and saved reports are shown honestly.

## 12. Final report

Include:
- the files changed and added;
- the types;
- how Confirm & Save now sends data;
- screenshots on mobile: the summary (assessment only), lab tiles with mixed states, the fertilizer section (soil-test + General + not available + products + timing), the How-to sheet, the Soil Test form with the details expander, a live report and a saved report with the banner;
- the test results;
- deviations and contract gaps.

---
**Backend corrections — final implementation report (paste below):**
