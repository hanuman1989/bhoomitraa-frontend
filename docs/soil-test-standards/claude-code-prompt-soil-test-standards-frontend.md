# Claude Code task (Frontend): Soil Test Standards admin manager

**Repo:** `bhoomitraa-frontend` (Next.js App Router, TypeScript, Tailwind, TailAdmin). Admin UI is English only.

The backend is done. Build the admin pages to **list, create, edit, verify, activate and delete** soil test standards.

**Read first (copy these from the backend repo into `docs/soil-test-standards/` here):**
- `docs/soil-test-standards/SOIL_TEST_STANDARDS.md`: the API contract. It has the routes, request and response examples, validation rules and warnings, and it is the only source for field names.
- The approved UI prototype, "Create soil test standard prototype" (claude.ai artifact). Save it as `docs/soil-test-standards/soil-test-standard-prototype.html` and open it in a browser. Its data is sample only.

## 1. Ground rules (strict)

1. **Follow the existing admin structure exactly.** Copy the **Fertilizer Recommendations** admin module first, and Soil Treatments second.
   - `src/app/[locale]/(admin)/admin/(pages)/<module>/page.tsx` plus a `_components/` folder, using the same create and edit page pattern.
   - No per-module `layout`, `loading` or `error` files.
   - Shared UI only from `src/components/admin/common` (reuse it; add there only something truly shared).
   - Use the existing API client, server actions, types location, toast, confirm dialog, table, pagination, filters, switches and breadcrumbs.
2. **Clean and easy to read:**
   - small components with one job;
   - pages stay thin;
   - explicit types, no `any`;
   - early returns;
   - no new libraries, state packages or form libraries.
3. **The backend is the truth.** The range preview, gap and overlap hints and the "Try a value" check run in the browser **only as a preview**. Save errors and warnings come from the API and are shown next to their fields.
4. Only the soil-test-standards module, plus a menu entry. Do not change other modules. Do not commit.

## 2. Step 0: plan first (no code)

Report back:
- the Fertilizer Recommendation files you will copy patterns from (list, create, edit, components, API functions, types);
- the shared components you will reuse;
- where the admin sidebar menu is configured;
- the exact module folder name, e.g. `soil-test-standards`;
- any field in the contract you cannot map.

**Wait for my OK.**

## 3. Menu

Add **Soil Test Standards** under **Soil Management**, after Soil Treatments, with the same permission check the other Soil Management items use.

## 4. List page `/admin/soil-test-standards`

Use the same layout as the Fertilizer Recommendations list.

**Header:** title "Soil Test Standards", subtitle "How soil test values are rated for each parameter, method and region.", and a **+ Add Standard** button.

**Filters:**
- Parameter (from `options`);
- Region (All India / a state);
- Status (Active / Inactive / Verified / Unverified);
- Search (code).

Filters live in the URL query, like the other admin lists.

**Table columns:**

| Column | Content |
|---|---|
| Standard | Parameter label and `code` (mono, small) |
| Method · Unit | Method label · unit label |
| Region | "All India", or the state names (show 2, then "+n") |
| Levels | Small coloured dots + level names in order (from `ranges`, with the final light) |
| Nutrient link | Codes, or "—" |
| Status | Verified badge and Active badge (same badge style as Fertilizer Recommendations) |
| Actions | Edit, Verify or Unverify, Activate or Deactivate, Delete |

**Actions:**
- Confirm dialogs for Unverify (it also deactivates), Deactivate and Delete.
- **Activate** shows the API's 422 message (the conflicting active code) in the toast.
- **Delete** shows the API reason when it is blocked (the standard is active, or used by a fertilizer recommendation).
- Disable actions that cannot apply:
  - Activate when not verified;
  - Verify when there is no method or no ranges (the API decides; show its error).

**States:** loading skeleton, empty state ("No soil test standards yet" + Add button), error state with retry.

## 5. Create and edit pages

Pages: `/admin/soil-test-standards/create` and `/admin/soil-test-standards/{id}/edit`. Use the same page layout as Create Fertilizer Recommendation: numbered cards on the left, a **Standard Summary** card on the right (sticky on desktop), and **Cancel** + **Save Standard** at the bottom.

Load `GET /admin/soil-test-standards/options` once. Every dropdown comes from it, and there are no hard-coded lists.

### Card 1: Basic Information
- **Parameter*** (select).
  - Changing it resets unit, basis and method to that parameter's allowed values. If only one value is allowed, pick it.
  - Changing it also removes ranges whose level is not allowed for the new parameter, and resets the nutrient link to the parameter's `nutrient_code`.
  - **Read-only on edit** (the API does not allow a change).
- **Code:**
  - on create, a read-only preview line: "Generated on save";
  - on edit, the saved `code` (mono, read-only);
  - helper text: "Made from parameter, method and region. It never changes."
- **Unit***, **Reporting basis***, **Test method**: selects filtered by the parameter.
  - Method helper: "Needed to verify. Lab reports are matched by this method and its aliases."

### Card 2: Applicability
- **Region scope***: two radio cards, **All India** and **Specific states** (same style as Fertilizer Recommendation Region Scope).
- **Specific states:** a multi-select of the state regions from `options` (reuse the region picker Fertilizer Recommendations uses, limited to states). Hint: "A farm uses its state's standard, else the India default."
- Show the API's "active standard covers the same scope" **warning** after save. Before saving, it is only a preview hint.

### Card 3: Classification Ranges
- **Table rows:**
  - **Level** (select from the parameter's statuses);
  - **Min op** (— / ≥ / >);
  - **Min value**;
  - **Max op** (— / < / ≤);
  - **Max value**;
  - **Colour** ("Default (light)" / red / amber / green / grey);
  - **Remove**.

  Keep the inputs as typed strings while editing. Send numbers or null on save.
- **Buttons:** **+ Add range**, and **Add all levels for this parameter** (adds the missing levels in the parameter's order).
- **Row errors** under each row (preview):
  - choose a level;
  - enter a min or a max;
  - a value needs its operator and an operator needs its value;
  - min > max;
  - the range is empty;
  - the same level is used twice.
- **Number line preview:** coloured segments, labels on segments that are wide enough, boundary ticks, and stripes for gaps. Hint: "Striped space = no level. A farmer with a value there sees 'Ask expert'."
- **Overlap** = red message; **gap** = amber message (preview). After save, show the API `warnings`.
- **Try a value:**
  - a number input + unit label → a level pill in its colour;
  - "Unclassified: no level (farmer sees 'Ask expert')";
  - "Two levels: ranges overlap".

  This is a preview only.
- Put the range maths in **one small pure helper file** in `_components/` (contains, overlap, gaps, classify), with unit tests.

### Card 4: Fertilizer Link
Copy the **Related Fertilizers** panel style from Create/Edit Soil Treatment, but the list holds **nutrients**, not products:
- **Right panel "Related Nutrients":**
  - search box;
  - "Selected nutrients (n)";
  - a checkbox list from `options.nutrients`, where the parameter's own nutrient is first with a small "Matches this parameter";
  - a note: "Fertilizers are not chosen here. Products that supply a linked nutrient are suggested to farmers automatically from the fertilizer master."
- **Left side:**
  - one sentence on what linking does;
  - for each selected nutrient, a small preview table of the Fertilizer Recommendation columns: General + one column per level.
  - When nothing is linked, a warning: "No nutrient linked. Farmers will always get the General quantity."
  - A nutrient that is not the parameter's own shows the mismatch warning.
- **Parameters with no nutrient (OC, pH, EC):** the list is disabled, with the note "<Parameter> is a soil condition, not a nutrient…".

### Card 5: Scientific Source (optional)
**Knowledge source** (searchable select, like the other admin forms) and **Review notes** (textarea).

### Card 6: Publication Settings
- **Verified** and **Active** switches, shown **disabled** with the same text as Fertilizer Recommendations: "Save the complete form, then verify and activate it from the standards list."
- On edit, show the current state.
- Note: "Changing ranges, method, unit, basis, regions or nutrient links resets Verified and Active."

### Summary card (right)
- **Details:** parameter, code, unit · method, region scope, levels, fertilizer link.
- **Readiness checklist** (✓ / !):
  - parameter, unit and basis;
  - test method;
  - valid ranges;
  - no overlaps;
  - no gaps (warning only);
  - region scope;
  - no active conflict (after save, from the API).
- Info box: "Saved standards start Pending and Inactive…"

### Save
- `POST` (create) or `PUT` (update) with the body from the contract.
- **On success:** a toast; if the API sent `warnings`, show them in the toast or a panel. Then go to the edit page (after create) or stay (after update), showing the returned Verified/Active state, because a scientific edit may have reset them.
- **On 422:** map field errors to their inputs, including `ranges.N.field` to the row and its field. Scroll to the first error.
- Save is disabled while saving. Cancel asks before discarding unsaved changes (use the existing pattern, if there is one).

## 6. Types and API

- **Types:** `SoilTestStandard`, `SoilTestStandardRange`, `SoilTestStandardOptions`, `SoilTestStandardPayload`, `SoilTestStandardWarning`, mirroring `SOIL_TEST_STANDARDS.md`.
- **API functions or server actions** for: list, options, show, store, update, destroy, verify, unverify, activate, deactivate. Use the existing patterns.

## 7. Tests (repo style)

- **Range helper:** contains with each operator at the boundaries (280 with `<` and `>=`); overlap, including a shared inclusive point; gaps (pH 5.5/5.6); classify returns a level, a gap or an overlap.
- **Form:**
  - a parameter change resets the dependent fields and filters the levels;
  - OC, pH and EC disable the nutrient list;
  - "Add all levels" works;
  - row errors show;
  - the payload shape matches the contract (numbers and nulls, `sort_order` by order);
  - 422 errors map to range rows;
  - API warnings are shown.
- **List:** filters in the URL; action buttons enabled or disabled by state; confirm dialogs; API errors shown.

Run `npx tsc --noEmit`, `npm run lint` (changed files), Prettier, the node tests and `npm run build`. **Report real results only.**

## 8. Final report

- Step 0 answers; files added and changed.
- Screenshots: list, create (Nitrogen All India), a Tamil Nadu state standard, pH with gaps, the Fertilizer Link panel, a 422 error on a range row.
- Test results; deviations.
