# Claude Code Prompt — Soil Test Extraction with Tesseract (Frontend)

**Repo:** `bhoomitraa-frontend` (farmer portal) · **Date:** 19 December 2026
**Follow:** `AGENTS.md`, `SMART_ACTIONS.md` and the repo's existing guidelines.
**Depends on:** the backend "Soil Test Extraction with Tesseract". Its final report is pasted at the end. If it and the backend working tree differ, the working tree wins.

## 1. Goal

After the farmer saves a soil test report, read the values from it and open the existing **Add or Update Results** form already filled in. The farmer checks the values and taps **Confirm & Save**.

**No new screens.** Reuse the three existing parts:
1. the **Upload Soil Test Report** dialog (Camera / Select File, Save Report);
2. the existing **full-screen loading dialog** (leaf logo, "Loading…", dots);
3. the **Add or Update Results** dialog (all 12 parameters, unit selects, "More details from your report", Confirm & Save).

## 2. Rules

- **Clean, readable code.** Small typed changes inside the existing Soil Test components, adapters and server actions. No new state library, no new package, no parallel versions of the dialogs.
- **The backend is the truth.** Statuses, labels, reasons, error messages and warning messages come from the API's `extraction` block. No local copies of codes or texts, except the few UI keys in §5.
- **Do not touch:** Smart Action definitions and the registry, the shared Smart Action dialog infrastructure, the Crop Timeline, Soil Assessment, the dashboard shell and the map.
- Every new UI key goes into both `en.json` and `hi.json`. Farmer screens keep the existing English / Hindi pairs.
- **Do not commit.**

## 3. Flow

| Step | What the farmer sees | What the code does |
|---|---|---|
| 1 | Upload dialog, taps **Save Report** | The existing save call, unchanged. |
| 2 | — | If `data.report.extraction.available` is true, call the new read action at once (`POST …/reports/{soilTest}/extraction`). If false, keep today's behaviour. |
| 3 | The existing loading dialog, with text "Reading your report… / आपकी रिपोर्ट पढ़ी जा रही है…" | Wait for the read response. The farmer cannot close the loader. The client timeout is a little above the backend limit (about 100 s). |
| 4 | **Add or Update Results**, filled in | Prefill from `extraction.candidates`: value, unit (`unit_code`), method (`test_method`), basis (`reporting_basis`). Parameters in `not_reported`, or with no candidate, stay blank. Open "More parameters" if any prefilled value is outside the main group. |
| 5 | Checks and corrects the values, taps **Confirm & Save** | The existing results save (`PATCH …/results`), plus `extraction_attempt_id` from the extraction block. `expected_updated_at` and `confirm_shared_correction` work as today. |
| 6 | The normal saved state | As today. |

### 3.1 Inside the filled form

- **Top banner:** "We read {n} values from your report. Check each one with your report before saving. / रिपोर्ट से {n} मान पढ़े गए। सहेजने से पहले हर मान अपनी रिपोर्ट से मिलाएँ।"
- **Fields to check:** a field whose candidate has `reading_status: ambiguous`, or a warning for its parameter, shows the warning's API `message` under the field in amber. Never only a colour.
- **Field changes:** a field the farmer changes loses its "read from report" hint. No other tracking is needed, because the backend works out provenance.

### 3.2 Other cases

| Case | Behaviour |
|---|---|
| Read returns `status: failed` | Close the loader. Open the same form **empty**, with the API `error_message` at the top as an info banner (not red), and the line "You can fill the values yourself. / आप मान खुद भर सकते हैं।" |
| Network error or client timeout | The same as failed, with the local message "We could not read the report. / रिपोर्ट नहीं पढ़ी जा सकी।" The report is already saved. |
| 409 `extraction_busy` | Fetch the report once (report GET). If it has candidates, open the filled form. Otherwise treat it as failed. |
| 409 `read_only` | Show the existing read-only crop message. |
| 422 (not eligible) | Keep today's behaviour after save. If the `reason` is not `disabled`, show its `reason_label` once in the form banner. |
| Reopening a report later | If the report GET has `extraction.status = review_required` with candidates, **Add or Update Results** opens filled in, with the same banner. It never reads again. |
| 409 `stale_extraction` on Confirm & Save | Reload the report and reopen the form with the latest data, using the existing reload pattern for 409. |

## 4. Step 0 — investigate and plan (no code)

Report with file:line, then **wait for my OK**:
1. The Soil Test dialog files:
   - the upload screen and Save Report handler;
   - the results form and its field component;
   - the adapter that builds the PATCH payload;
   - the view stack;
   - the history and reopen path.
2. The existing loading dialog component: where it lives, and how it is shown and hidden.
3. The Soil Test API functions and server actions, and their types.
4. How the form takes initial values today (for editing saved results), so the prefill reuses it.
5. The plan: the changed files, types, new API function and server action, message keys, and the test list.

## 5. Types, API and keys

- **Types:** add the `extraction` block from the backend report:
  - `available`, `status`, `status_label`, `reason`, `reason_label`
  - `error`, `error_message`
  - `attempt_id`, `candidates`, `not_reported`, `metadata`
  - `warnings` with `message`
- **API:** one new function and one server action for the read endpoint. The results save gains the optional `extraction_attempt_id`.
- **New UI keys only:** the loader text, the banner, the "fill yourself" line and the network error message. Everything else comes from the API.

## 6. Tests (node --test)

- **Save Report with `available: true`:** the read action is called, the loader shows, and the form opens filled in.
- **Save Report with `available: false`:** no read call; today's behaviour.
- **Prefill:**
  - values, units, method and basis come from the candidates;
  - `not_reported` stays blank;
  - an ambiguous or warned field shows the API message.
- **Confirm & Save** sends `extraction_attempt_id` with the existing fields.
- **Failed, network error and timeout:** an empty form with the right banner, and the report stays saved.
- **409 `extraction_busy`:** the report GET is used.
- **Reopen with `review_required`:** the form is filled in and no read call is made.
- **Regression:** manual Enter values, correcting saved values, adding pages, history and the read-only crop still work as before.

## 7. Verification

- `npx tsc --noEmit`, ESLint and Prettier on the changed files, `node --test tests/*.test.cjs` (0 failures), `npm run build`, and the en/hi parity check.
- **Manual,** with `SOIL_TEST_OCR_ENABLED=true` on the backend:
  - upload `Rajasthan_Soil_Health_Card_Traditional_Layout.pdf`: the loader shows, then the form opens with all 12 values;
  - correct one value and Confirm & Save;
  - reopen the report;
  - upload a WebP image: no reading, and the reason shows;
  - test on mobile width.

## 8. Final report

- Changed files, types, API functions, server actions and message keys.
- Test and build results.
- Screenshots (desktop and mobile) of the loader, the filled form with a warning, and the failed case.
- A commit message suggestion.

---
**Backend final report (paste below):**
