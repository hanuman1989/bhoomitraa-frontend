# Claude Code task (Frontend): Seed module — admin cleanup, calculator-ready chips, Crop Details seed removal — Next.js

**Repo:** `bhoomitraa-frontend` (Next.js App Router, React, TypeScript, Tailwind; admin = TailAdmin, English UI; farmer portal = en/hi).
**Run after the backend task "Seed module — admin cleanup"** (backend final report of 20 Dec 2026). That report is the only API contract; the essentials are repeated in §3.
**Requirement:** "Bhoomitraa — Seed Calculator & Seed Record Requirements v1.0" (20 Dec 2026).

## 0. Goal

1. Bring the admin Seeds screens in line with the simplified backend:
   - no slug;
   - no image alt text;
   - permanent delete;
   - no `seed_sources`.
2. Show a **Calculator ready** status in the admin Seeds list and Field Layout list, and on their detail and review screens, from the backend fields.
3. Remove the leftover "seed" kind from the Crop Stage Timeline relation selector.
4. Remove the farmer-side seed block that the backend no longer sends: `CropDetailsSeed`, the farm crop `seed` type, and the seed references in the crop list and review step.

**Not in this task:** the Seed Calculator UI, the Seed Record UI, and the "informational" Smart Action chip logic. Their Smart Actions stay "under progress" exactly as today.

**The most important rule: no existing feature may break.** These must keep working:
- Dashboard, Farm Manager, Crop Manager, Add / Edit Crop, Crop Timeline (dialog and page);
- every built Smart Action (Crop Details, Sowing / Planting Method, Field Layout & Spacing, Soil Assessment, Soil Test);
- Irrigation Manager;
- every admin master.

## 1. Ground rules

1. **Read first:**
   - `AGENTS.md`, `SMART_ACTIONS.md`;
   - the backend final report;
   - `docs/seeds-changes/seed-refactor-layout-density-frontend-final-report.md`.
2. **Inspect before changing.** Never assume a file, route, component or type name. Use the real ones and say where they differ from this prompt.
3. **Follow existing patterns:**
   - admin module folders `src/app/[locale]/(admin)/admin/(pages)/<module>/` with `_components/`;
   - `src/actions/admin/`, `src/lib/apis/admin/`, `src/types/`;
   - shared admin components only in `src/components/admin/common`;
   - react-hook-form where a form already uses it;
   - the existing badge, chip and tooltip components and the message namespaces.
4. **The backend owns readiness.** Render `calculator_ready`, `calculator_issues` and `calculator_issue_labels` as returned; never work out readiness in the browser.
5. **Remove shared code only when nothing else uses it.** Check every import first.
6. Accessible controls, loading / empty / error states, responsive layouts.
7. **Do not commit.**

## 2. Step 0 — investigate and post a plan (no code yet)

Report, with paths:
1. Every use of these, with what each does:
   - seed `slug` (form field, validation, auto-fill, `seedOption` fallback);
   - seed image alt text (`alt_texts` in `actions/admin/seeds.ts`, gallery props, types);
   - `seed_sources` (types, options usage);
   - soft-delete or "deactivate/archive" wording in seed delete dialogs.
2. The Crop Stage Timeline "seed" kind:
   - `TimelineRelationSelect.tsx`, `src/lib/apis/admin/cropStageTimelines.ts`, `src/types/admin/cropStageTimeline.ts`;
   - whether anything passes that kind.
3. The farmer seed block:
   - `CropDetailsSeed.tsx` and its use in `CropDetailsContent.tsx`;
   - the farm crop `seed` type;
   - seed references in `CropListItem.tsx`, `CropReviewStep.tsx`, `CropDetailsDialog.tsx`, and any other crop or timeline component;
   - the related tests and messages.
4. The admin Seeds list, details and edit components, and the Field Layout list, details and review components where the readiness chip will go.
5. How the Field Layout wizard's "Seed Calculator: Ready / Not available" status chip in the Seed Density card is decided today (backend field or browser logic).
6. The current test baseline: run the frontend test suite and `tsc`, and record the failing test names.

**The plan must list:** files to delete, change and add; risks to existing features; open questions. **Wait for my OK.**

## 3. Backend contract (from the backend final report)

| Area | Change |
|---|---|
| Seed create / update / images | `slug` and `alt_texts` are rejected with 422 as unknown fields. Do not send them. |
| Seed list / show | No `slug`, `deleted_at` or `images[].alt_text`. New: `calculator_ready` (bool), `calculator_issues` (string[]), `calculator_issue_labels` (`{code: label}`). Show images are `[{id, image_url, sort_order}]`. |
| Seed readiness codes | `inactive`, `crop_unpublished` (crop, its category or its variety is inactive), `weight_missing` (weight material without 1000-unit weight) block readiness. `viability_missing` is a warning only, so the seed is still ready. |
| Seed delete | Permanent: the seed, its translations, image rows and files. An active seed gets 409 with the generic message "Conflict.". |
| Seed options (admin and account) | Keys: `material_types`, `treatment_statuses`, `quantity_units`, `supported_locales`, `default_locale`. No `seed_sources`. |
| Admin Field Layout list / show | New: `calculator_ready`, `calculator_issues`, `calculator_issue_labels`. Codes: `inactive`, `not_supported`, `density_missing`. |
| Farm crop list / detail, Crop Details, timeline presenter | No `seed` key. |
| `/account/seeds` | No `slug`. Kept for the future Seed Calculator; no UI uses it yet. |
| Crop wizard | Seed inputs are still rejected with 422; the wizard does not send them today. |
| Field Layout bed layouts | If the backend bed-density change is approved, `flat_bed`, `raised_bed_single_row` and `raised_bed_multi_row` may return an extra `units_per_metre` field in their registry `fields[]`. The wizard renders registry fields dynamically, so confirm it appears with no hard-coded change. |

## 4. Changes

### 4.1 Admin Seeds
- **Form:**
  - remove the Slug field, its validation and any auto-generation;
  - remove the alt-text inputs and the `alt_texts` payload;
  - keep every other field and rule unchanged.
- **Details page:**
  - remove slug and alt text;
  - add a **Calculator readiness** panel at the top:
    - **Ready:** a green chip;
    - **Not ready:** an amber chip, with the blocking issue labels as a short list;
    - **Ready with a warning:** a green chip, plus the `viability_missing` label as a small warning line.
- **List:**
  - add a **Calculator** column;
  - "Ready" (green) or "Not ready" (amber) chip, with a tooltip listing `calculator_issue_labels`;
  - a ready seed with `viability_missing` shows "Ready" plus a small warning icon and tooltip;
  - no new filter (the backend has none).
- **Delete:**
  - confirmation text: "This permanently deletes the seed, its translations and its images. This cannot be undone.";
  - keep hiding or disabling Delete for active seeds as today;
  - on 409, show "Deactivate the seed before deleting it." in place of the generic "Conflict.".
- **Types:** remove `slug`, `deleted_at`, `alt_text` and `seed_sources`; add the three readiness fields.

### 4.2 Admin Field Layout
- **List:** add the same **Calculator** column (Ready / Not ready + tooltip with the issue labels).
- **Details and Review & Save:** add a readiness line or panel from the backend fields, for saved layouts.
- **Wizard Seed Density card:**
  - if its status chip is computed in the browser today, switch it to backend data. For an unsaved draft, use the existing backend `preview` result: `planting_units` present means "Ready", otherwise "Not available";
  - for saved layouts, use `calculator_ready`;
  - report what you changed.
- **Types:** add the readiness fields to the layout types.

### 4.3 Crop Stage Timelines
- Remove the "seed" relation kind and its option builder (`seedOption`, the `seed.slug` fallback) from `TimelineRelationSelect.tsx`, `cropStageTimelines.ts` and `cropStageTimeline.ts`.
- Every other relation kind is unchanged.

### 4.4 Farmer side
- Delete `CropDetailsSeed.tsx` and remove its use in `CropDetailsContent.tsx`.
- Remove the farm crop `seed` type and every reference to it, keeping the layouts tidy with no empty gaps:
  - `CropListItem.tsx`, `CropReviewStep.tsx`, `CropDetailsDialog.tsx`;
  - timeline types.
- Remove the matching en/hi message keys, but only where no other component uses them.
- Do not add a Seed Record summary yet. It comes with the Seed Record task.

### 4.5 Messages
- **Admin labels:** English, from the backend labels where provided.
- **Farmer messages:** remove only the keys that are now unused.

## 5. Checks

1. Run `tsc --noEmit`, lint and `next build`; all must pass. Report the real output.
2. Run the frontend test suite and compare it with the Step 0 baseline by test name. There must be no new failures, and no unrelated test may be deleted or skipped.
3. Search the runtime code; nothing should be left of:
   - seed `slug`;
   - seed image `alt_text` / `alt_texts`;
   - `seed_sources`;
   - `CropDetailsSeed`;
   - the farm crop `seed` type;
   - the Crop Stage Timeline "seed" kind.
4. Manual checks (list what you actually did):
   - **Seeds:** create, edit and view with English and Hindi; images; material switch;
   - **Readiness chips:** a ready seed, a seed with `weight_missing`, a seed with only `viability_missing`, and an inactive seed;
   - **Delete:** an inactive seed (files gone), and an active seed (friendly 409 message);
   - **Field Layout list and review:** readiness for a continuous-row layout with and without seeds per metre, and for layout 3 (raised bed);
   - **Crop Stage Timeline:** the relation selector still works for every other kind;
   - **Farmer:** crop list, Add / Edit Crop review step, Crop Details Smart Action, and the Crop Timeline dialog and page all render without the seed block;
   - **Regression pass:** Dashboard, Farm Manager, Sowing Method, Field Layout, Soil Assessment, Soil Test, Irrigation.

## 6. Final report

1. Files deleted, changed and added.
2. Screens updated, with short notes.
3. API usage removed or changed.
4. Features regression-checked, and how.
5. Type-check, lint, build and test results (real output), compared with the baseline.
6. Open issues and follow-ups.

Clearly separate completed work from pending work. Never claim a check passed unless it actually ran.
