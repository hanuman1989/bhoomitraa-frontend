# Claude Code task (Frontend): Soil Health Report v3 — "क्या करना है?" + complete report

**Repo:** `bhoomitraa-frontend`. **Run this after the backend v3 task.**

**Paste the backend final report below:** the "v3" section of `docs/soil-report/SOIL_REPORT_IMPLEMENTATION.md`. It is the **only** source for API fields and routes.

**Attach for the look only:** `docs/soil-report/v3/soil-health-report-prototype-v5.html`. It shows the style we want: plain words, big touch targets, status lights with words, task cards, a "How to do it" sheet and "See full details". It covers the summary, all 8 sections and five farmer cases. Its standard ranges and fertilizer quantities are **sample values**: real ones come from `config/soil_test_standards.php` and the database. Where it differs from this prompt, **this prompt wins**.

## 0. Goal

Many of our farmers cannot read much. When a farmer opens the report he must first see **"क्या करना है?"**: 4 plain questions and answers about his soil and what to do. Below that come the 8 report sections. The report is complete **with or without a soil lab test**.

## 1. Ground rules (strict)

1. **Read first:**
   - `AGENTS.md`, `SMART_ACTIONS.md`;
   - the existing `_components/smart-actions/soil-report/*` (v1/v2);
   - the Soil Assessment and Soil Test Smart Action adapters and their view stack;
   - `smartActionDialogs.ts`;
   - the Crop Manager / crop report entry, if any;
   - the backend contract below.
2. **Reuse first.** Extend the existing soil-report components: header, problem list, treatment card, information-only/conditional card, Update report, states and `useSoilReport`.
   - Do not create parallel versions.
   - No new libraries, no state package, no form library, no helper or normalization layer.
   - Add a component only for a new job: the summary block, a section, the fertilizer table.
3. **The backend is the truth.** All texts, lights, order, statuses, quantities and reasons come from the API.
   - The browser computes nothing scientific.
   - Show the locale's text from `{en, hi}` with fallback to `en`, one language at a time.
4. **Follow the existing structure:**
   - shared report components stay in `soil-report/`, and they never fetch;
   - the adapters do the calls;
   - API functions, server actions and types go in their existing files.
5. Theme tokens, dark mode, logical properties.
   - Every light has its word beside it.
   - Touch targets ≥ 48 px; mobile first (360 px).
6. Do not change unrelated code. Do not commit.

## 2. Step 0 — plan first

Report back on:
- where the report opens today (timeline panel, Assessment saved summary, History rows, finalize, Crop Manager);
- how the Soil Test confirm result is shown;
- the existing components you will extend;
- the files to change or add;
- any contract gaps.

**Wait for my OK.**

## 3. Screen order (one scrolling screen)

1. **"क्या करना है?" summary** (`summary`), a new component `SoilReportSummary`. It shows four cards, one per question, with the question as a bold heading and the answer below:
   1. **How is my soil?**
      - a big status circle (`!` / `✓` / `?`) in red/yellow/green/grey tokens;
      - the `status_label`;
      - the basis sentence.
   2. **What problems were found?**
      - up to 3 rows: a light dot + name + evidence tag;
      - "+ n more" scrolls to section 4.
   3. **What should I do, and when?**
      - numbered task rows: a timing chip, the treatment name, "for: …" and a **How to do it** button;
      - "+ n more tasks" scrolls to section 5.
   4. **What should I be careful about?**
      - the warning-styled lines from the API (fertilizer warning, "only after a soil test", "ask an expert", old test).

   A **Listen** button sits in the summary header. It uses `speechSynthesis` with `hi-IN`/`en-IN` to speak `summary.listen_text`. It is hidden if speech is not supported, and stops when the dialog closes. Keep it in one small hook file.
2. **The 8 sections** (`sections`), each a titled block, in the API order:
   1. **Header:** farm, crop, variety, season, district, crop area, dates, and "View previous report" if available.
   2. **Basis:** one sentence plus an optional **Add soil test** or **Review soil test** button.
   3. **Soil condition:**
      - the six assessment answers as small cards;
      - the lab parameter tiles: name, light + status word (or "Not tested" / "Waiting for your confirmation" / "Cannot be compared" + reason), and a small value label.
   4. **Soil problems:** problem rows (light, name, evidence tag), expandable to the short explanation and details, plus the "Not confirmed by your soil test" list.
   5. **Soil treatments:** grouped by problem, using the existing treatment card.
      - Conditional treatments use the existing information-only/conditional variant with "Do this only after a soil test confirms it".
      - Expert treatments show "Ask an expert first".
      - Linked products are listed in the card.
   6. **Fertilizer guidance:**
      - the warning box at the top when present;
      - a basis badge per nutrient (General / Soil test). Show soil-test rows first, then General rows as a separate group with the warning. **Never add or merge** the two kinds of quantities;
      - a table of nutrient, recommended amount + unit per area unit, crop-area total only if the API sends it, and status (if lab);
      - an "not available" list with reasons;
      - treatment-related products (name + image + why, marked conditional when needed);
      - the line "Product amount and cost: not available yet".
      - A "Select a crop" state for farm-only reports.
   7. **Next actions:** buttons from the capability flags (Add soil test, Review soil test, New assessment, Update report, Ask an expert text).
   8. **Technical details:** collapsed by default ("Technical details ▾"). It reuses the existing detailed views and adds the lab measurement table and the standards/rules/sources list from the API.

   An empty section shows its `empty_state` text. A section is never hidden.

## 4. "How to do it" sheet

Opened from a summary task or a treatment card. It is a bottom sheet on mobile and a dialog on desktop. It contains:
- the timing chip and the treatment name;
- `short_description`;
- `application_guidance` with its line breaks kept (`white-space: pre-line`, no parsing);
- `precautions` in a red "Take care" box;
- images;
- linked products: "You can use any one of these", or "Possible products after a soil test" when conditional;
- the conditional warning at the top when the treatment is conditional;
- the line "Amount: ask your soil test card or an expert" (from the API);
- **Listen** and **OK**.

Focus is trapped, and Esc and the backdrop close it. Reuse the existing dialog primitives.

## 5. Entry points and updates

- Every **View report** opens this screen: timeline panel, Assessment saved summary, History rows, finalize, Crop Manager (if the route exists), Soil Test confirm result ("View updated report").
- The timeline card shows only:
  - the title;
  - two small chips: ✓/○ Soil Assessment and ✓/○ Soil Test (optional);
  - the status circle + `status_label`;
  - the basis sentence;
  - **See what to do →**.
- When `newer_evidence_available` is true, the report shows a top banner "New information is available — update your report", with the existing **Update report** flow (confirm → preparing → new revision, toast, timeline refresh).
- After the Soil Test confirm, **View updated report** calls the same update, then shows the report.
- **Add soil test / Review soil test** opens the existing Soil Test Smart Action on the view stack, so Back returns to the report.

## 5a. Match the prototype

Recreate the prototype screens with the existing components and theme. Do not copy its HTML or script.
- Summary cards have numbered question badges.
- Section headings have a small number badge (1–8).
- Fertilizer: soil-test rows first, then a separate tinted **General** group.
- Product rows: a colour/image swatch, name, "For: …", and a "Can be used" / "Only after a soil test" tag.
- Technical details: one collapsed row at the bottom.

Check all five prototype cases on a 360 px screen.

## 6. Types / API

- Add `SoilReportSummary` (questions, tasks, take-care lines, listen text).
- Add `SoilReportSections` (the eight section types, including the fertilizer rows and unavailable items, lab parameter states, next-action flags) and `newer_evidence_available`.
- Reuse the existing API functions and server actions. Add only what the backend contract adds.

## 7. Tests

1. **Each of the four backend examples** (assessment only, lab only, combined, neither) renders the summary and all 8 sections, with empty states where needed.
2. **Assessment only:**
   - the fertilizer warning is visible;
   - general rows are shown;
   - conditional treatments are not in the tasks, but are visible in section 5;
   - the report never asks for a lab test to open.
3. **Summary limits:** 3 problems and 4 tasks; "+ n more" scrolls to the section.
4. **How-to sheet:** line breaks are kept; precautions box; products; focus trap/Esc; no quantity text added by the client.
5. **Listen:** hidden without `speechSynthesis`; speaks `listen_text`; stops on close.
6. **Technical details** start collapsed.
7. **Updates:** the newer-evidence banner → update → new revision; Soil Test confirm → view updated report; Back from Soil Test returns to the report.
8. **Language and fallback:** one language shown, with fallback to `en`. Mobile at 360 px and dark mode.
9. **Clean code:** `soil-report/` has no fetch or server-action imports. Regressions: soil report, soil assessment, soil test, timeline.

Run `npx tsc --noEmit`, `npm run lint`, the Prettier check, `node --test tests/*.test.cjs` and `npm run build`. **Report real results only.**

## 8. Acceptance

- [ ] A farmer who reads Hindi slowly can tell what to do first within 10 seconds.
- [ ] The report is complete with no lab test; the fertilizer warning is shown; no lab gate anywhere.
- [ ] All 8 sections are visible in order; Technical details is collapsed.
- [ ] No new fields or invented numbers; every light has a word.

## 9. Final report

Include:
- the files changed and added;
- the types;
- screenshots on mobile: assessment-only summary, fertilizer section with warning, How-to sheet, timeline card, newer-evidence banner;
- the test results;
- deviations.

---
**Backend v3 contract (paste below):**
