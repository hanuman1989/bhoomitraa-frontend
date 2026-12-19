Removed on 15 Dec 2026; kept as reference for the rebuild.

# Soil Health Report v3 — backend changes the frontend is waiting for

Status on 2026-12-09, after the frontend corrections. The frontend never fills these gaps by itself: where a value is missing it shows the API's own "not available" text, or nothing. Contract: [BACKEND_SOIL_REPORT_IMPLEMENTATION.md](BACKEND_SOIL_REPORT_IMPLEMENTATION.md) §13.

## 1. Timeline report summary (status, basis, soil test)

`GET /account/farm-crops/{id}/timeline` → each `soil_assessment` smart action's `soil_report_summary` (`SoilReportPresenter::summary`) has counts and top findings only. It is `null` before the first saved assessment.

**Needed:** add these fields, built from the same `SoilReportSummary` and `SoilReportSections` as the full report:

- `soil_status: { light, status_label }`;
- `basis: { basis, label, sentence }`;
- `soil_test: { state, label }` (the `sections.basis.soil_test` block).

Also return a summary for a crop without a saved assessment: a live summary, with `assessment_id: null`.

**Until then:** the card shows counts and findings for a saved assessment. Without one, it shows "View soil report", which opens the crop's current report (`GET …/soil-health-report`) in any mode.

## 2. Fertilizer product images

`sections.fertilizer.nutrient_products[].image` is a storage path (`Fertilizer::primaryImage->image_path`), not a URL. **Needed:** `image_url` and `image_missing`, as `products[]` and `treatments[].fertilizer_options[]` already send them (`SoilReportPresenter::image`, disk `filesystems.fertilizer_images_disk`).

**Until then:** the product shows the shared image placeholder.

## 3. Product amounts, timing split and precautions

These are already listed in §13.9: no approved allocation rule (`product_quantity.state: "unavailable"`), and no per-nutrient timing data (`timing.state` is `timeline` with `no_split`, or `requires_confirmation`).

**Also needed for the SRS fertilizer view:**

- per-product availability (in stock / not sold locally) and precautions on `nutrient_products[]`, from approved data;
- the recommendation's crop, scope and source next to `recommendation_id`.

**Until then:** the frontend shows the API notes ("Product amounts are not calculated…", "Timing requires confirmation…") and never calculates a quantity.

## 4. Save as My Fertilizer Plan

No farmer route writes `farm_crop_fertilizer_plans` (`routes/api.php` has only the read inside the report: `existing_plans`). §13.9 item 4 notes that `fertilizer_record` has no write API either. So the button is not shown.

**Needed** (one option):

- `POST /account/farm-crops/{id}/fertilizer-plans` with `{ source_report_id, items: [{ fertilizer_id, planned_quantity, quantity_unit_code, activity_id? }] }`, using existing validation and duplicate checks;
- a plan-ready flag per product in the report, set only for products with an approved quantity.

Nothing is saved automatically, and no unsupported quantity is offered.

## 5. Treatments of findings that need confirmation

`SoilTreatmentRecommender` marks a treatment `information_only` only when it requires a soil test and no finding using it has lab support. A treatment linked only to a `requires_confirmation` finding stays `recommended`. It then appears in "What should I do, and when?" (`SoilReportSummary::tasks`) as something to do now.

**Needed:** treat such a treatment as conditional (`conditional: true`, with its `conditional_label`), or leave it out of `summary.tasks`.

**Until then:** Section 5 shows the finding's `lab_note` above its treatments.

## 6. Soil Test save → report reference

The Soil Test save responses (POST, PATCH results, confirm reading) carry three things: the activity change, the Soil Test payload and the lab report (`report`, a `SoilTestDetailResource`). They have no soil health report reference and no `newer_evidence_available`. The frontend therefore offers "View updated report" after every save of values. That button opens the crop's current report: a live report is rebuilt, and a saved report shows the API's newer-evidence notice with Update report.

An optional `soil_report: { kind: "live" | "saved", newer_evidence_available }` in those responses would let the button say exactly what changed. It is not required.
