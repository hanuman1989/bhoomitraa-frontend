# Seed refactor and Field Layout density frontend completion

Date: 3 December 2026. Repository: bhoomitraa-frontend.

The existing partial frontend refactor has been retained and completed for the API contract that the backend currently exposes. The seed list, create, edit and detail pages use plain CRUD. Verification/setup/SKU controls and retired module links are absent from seed runtime code. Admin and farmer Field Layout density controls use backend metadata and calculations.

The production build, independent type check, focused lint and 36 seed/layout tests passed. The complete repository suite is not green: 743 tests passed and 14 failed. Those same 14 failure identifiers were present in the initial run before this completion work. The browser check was blocked; no manual save/delete/image workflow is claimed.

## Completed screens and integration

| Area | Final behavior |
| --- | --- |
| Seeds list | Image, resolved name, crop/variety, material, brand/producer, 1,000-unit weight, status, sort order, updated date and actions. Search and server filters/pagination. No verification or setup filters/columns. |
| Seed create/edit | One page with Basic Information, Seed Properties, configured-language translations, image gallery and publication. One save through CRUD. No old Next Step call or stepper. |
| Material changes | Registry quantity basis limits units; count materials hide and clear weight; inapplicable viability is cleared. Obsolete validation errors are cleared so the user can retry. |
| Images | Existing shared gallery stages uploads/removals/reordering locally; an existing-image removal requires the existing confirmation. The record and complete gallery plan are submitted together. |
| Seed details | Retained fields, saved translations, images and publication, with the current edit link. |
| Seeds Manager | Keeps Seeds. Removed lots, prices and crop-rate pages/clients/actions/types/menu entries remain removed. |
| Crop Details/list/review | Existing new shared seed block displays name, source, actual quantity/unit and notes, including unavailable values. |
| Crop wizard | Current backend is the three-step crop selection/boundary/review flow. No retired seed/sowing wizard step or new seed write action was introduced. Existing draft behavior is retained. |
| Admin Field Layout | Registry density fields, optional gap filling, debounced backend calculation check, source note and review density. Pole plants-per-support is entered once. Sowing-method labels and localized density units are preserved. Missing configuration values say Not set. |
| Farmer Field Layout | Editable per-position/site/structure values, usable-area slider/input, read-only master density, server estimates and warnings. Reset preserves accepted read-only values when the master later changes. Revision, stale, read-only, usage and timeline handling are retained. |
| Unreleased actions | Seed Calculator, Choose Seed and Seed Record remain under progress. |

## Fixes made in this completion

1. Seed server components fetch inside try/catch and render after it, fixing React error-boundary lint failures. IDs are validated before a show request.
2. Seed submit handling reads the duplicate-submit ref only from the submit event. It preserves the returned promise and server field/image errors.
3. A material change clears errors for the affected properties and unit field.
4. Admin saved-layout forms/details use the backend's sowing-method-specific field metadata instead of replacing it with generic options.
5. Density types match count/m and count/m2. The UI displays the backend's localized unit labels.
6. The optional density card includes the requested quantity explanation using backend help text; the browser computes no agricultural values.
7. Farmer reset preserves master-only values from the accepted plan. The percentage minimum reports its actual lower bound, and the decrement control displays a minus symbol.
8. Added regressions for accepted density after master updates, percentage bounds, density unit labels and retained sowing-method labels. Fixed the seed test harness's module-variable lint issue.

Files changed during this completion, beyond the earlier partial implementation:

- `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedEditor.tsx`
- `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedsContent.tsx`
- `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedForm.tsx`
- `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/FieldLayoutEditor.tsx`
- `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/configuration.ts`
- `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/FieldLayoutPreview.tsx`
- `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/SeedDensityCard.tsx`
- `src/types/admin/cropFieldLayout.ts`
- `src/types/account/cropTimeline.ts`
- `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/field-layout-spacing/FieldLayoutConfigForm.tsx`
- `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/field-layout-spacing/fieldLayoutForm.ts`
- `src/app/[locale]/(account)/account/(protected)/crop-timeline/_components/smart-actions/field-layout-spacing/useFieldLayout.ts`
- `src/messages/en.json`
- `src/messages/hi.json`
- `tests/fieldLayout.test.cjs`
- `tests/cropFieldLayouts.test.cjs`
- `tests/seeds.test.cjs`

## Routes and API calls

The frontend keeps the server action -> feature client -> existing apiRequest() architecture. Authentication, sessions, protected layouts, shared request behavior and dependencies were not changed.

| Operation | API |
| --- | --- |
| Seed list/create | GET/POST /api/admin/seeds |
| Seed registry | GET /api/admin/seeds/options |
| Seed detail/update/delete | GET/PATCH/DELETE /api/admin/seeds/{id}; multipart updates POST with _method=PATCH |
| Seed status | PATCH /api/admin/seeds/{id}/status |
| Admin density preview | POST /api/admin/crop-field-layouts/preview |
| Layout wizard | Existing step-1, step-2, step-3, review and finalize endpoints retained |
| Farmer layout | Existing GET/POST preview/PUT field-layout-spacing action retained |

Current seed UI routes are /admin/seeds, /admin/seeds/create, /admin/seeds/{id} and /admin/seeds/{id}/edit. Old /admin/seeds/{id}/step/{step} bookmarks are retired; navigate from the current list to edit. Retired seed-lots, seed-prices and crop-seed-rates routes/menu links are absent.

The six backend migrations were already applied when inspected in this turn. The local database still contained two seeds. This frontend work did not apply migrations or change persistent records. The supplied backend handoff is a historical contract artifact; its original pending-migration note predates that inspection.

## Verification

| Check | Actual result |
| --- | --- |
| node node_modules/typescript/bin/tsc --noEmit --incremental false | Passed |
| Focused ESLint: seed/layout clients, actions, components, types, shared gallery/dialog, crop-details content and three test files | Passed, zero warnings/errors |
| Seed, admin layout and farmer layout tests | 36 passed, zero failures/skips |
| Complete node test suite | 743 passed, 14 failed, zero skipped, 757 total |
| Complete ESLint | Seven remaining existing errors outside the seed/layout implementation: SidebarContext, ThemeContext, AppSidebar and three other test harnesses |
| Next.js production build | Passed, exit 0; compiled, type checked and generated 228 pages |
| Prettier | Changed application files formatted; seed test harness subsequently received a local variable rename |
| git diff --check | Passed |
| Removed seed fields/routes scan | No runtime seed references to the removed features; unrelated fertilizer/knowledge-source verification remains |
| Browser check | Blocked by computer-use URL verification on Windows; no browser interaction or manual CRUD save was completed |

Initial complete-suite result was 740 passed / 14 failed / 754 total. The three added tests account for the increase to 757. Comparing normalized failure names confirmed the same 14 before/after failures.

Existing failed test groups: accountAuth (2), activityCategories (1), adminFormState (6), cropStages (1), farmerIrrigation (3), farmerSmartTimeline (1). They include stale test dependencies/expectations, missing next/image stubs and a district page-size mismatch. No unrelated tests were removed or skipped.

Regression coverage was automated across the existing suite, including dashboard, Farm/Crop Manager, timeline, Sowing Method, Soil Assessment/Test/extraction, irrigation and admin masters. Passing tests do not substitute for the blocked manual screen checks.

## Remaining limitations and manual checks

- The current seed list API returns a resolved name only, without alternate translations. Showing a second-language subtitle in each list row needs backend list support. Edit/detail still show configured translations. No response fields or per-row show requests were invented to hide that contract gap.
- Manually verify seed create/edit with English/Hindi, image upload/reorder/removal, material switching, validation retry, status and confirmed deletion from /admin/seeds. No persistent test records were created by this turn.
- Manually verify admin density for broadcast, continuous rows, individual rows and poles; then farmer usable area/counts, save/reopen and stale/revision behavior, on desktop/mobile and light/dark themes. Automated fixtures cover the API values and editability.
- The seven existing global lint errors and 14 existing full-suite failures remain; the complete repository is not green.
- No commit was created. Existing unrelated Farm Manager, Soil Test and irrigation work was preserved.

## Combined task file inventory

This inventory includes the earlier partial refactor already present at the start of this turn. It is filtered to the original impact plan and the completion files above; it does not attribute unrelated working-tree changes to this task.

| Change | File |
| --- | --- |
| Changed | `src/actions/admin/cropFieldLayouts.ts` |
| Deleted | `src/actions/admin/cropSeedRates.ts` |
| Deleted | `src/actions/admin/seedLots.ts` |
| Deleted | `src/actions/admin/seedPrices.ts` |
| Changed | `src/actions/admin/seeds.ts` |
| Changed | `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/crop-details/CropDetailsContent.tsx` |
| Added | `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/crop-details/CropDetailsSeed.tsx` |
| Changed | `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/field-layout-spacing/FieldLayoutConfigForm.tsx` |
| Changed | `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/field-layout-spacing/FieldLayoutContent.tsx` |
| Changed | `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/field-layout-spacing/FieldLayoutPreview.tsx` |
| Changed | `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/field-layout-spacing/FieldLayoutSchematic.tsx` |
| Changed | `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/field-layout-spacing/fieldLayoutForm.ts` |
| Changed | `src/app/[locale]/(account)/account/(protected)/_components/smart-actions/field-layout-spacing/layoutUnits.ts` |
| Changed | `src/app/[locale]/(account)/account/(protected)/crop-timeline/_components/smart-actions/field-layout-spacing/FieldLayoutSmartActionDialog.tsx` |
| Changed | `src/app/[locale]/(account)/account/(protected)/crop-timeline/_components/smart-actions/field-layout-spacing/useFieldLayout.ts` |
| Changed | `src/app/[locale]/(account)/account/(protected)/crops/_components/CropDetailsDialog.tsx` |
| Changed | `src/app/[locale]/(account)/account/(protected)/crops/_components/CropReviewStep.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/ConfigurationStep.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/CropFieldLayoutRowActions.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/FieldLayoutEditor.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/FieldLayoutForm.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/FieldLayoutPreview.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/FieldLayoutReview.tsx` |
| Added | `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/SeedDensityCard.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/configuration.ts` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/[id]/edit/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/[id]/not-found.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/[id]/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/_components/CropSeedRateDetails.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/_components/CropSeedRateEditor.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/_components/CropSeedRateForm.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/_components/CropSeedRateHeader.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/_components/CropSeedRateRowActions.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/_components/CropSeedRatesContent.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/_components/CropSeedRatesFilters.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/_components/CropSeedRatesList.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/create/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/error.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/loading.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/crop-seed-rates/page.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/crop-yield-benchmarks/_components/CropYieldBenchmarkRowActions.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/fertilizer-recommendations/_components/FertilizerRecommendationForm.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/fertilizer-recommendations/_components/FertilizerRecommendationRowActions.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/fertilizers/_components/FertilizerForm.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/fertilizers/_components/FertilizerRowActions.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/fertilizers/_components/Step2NutrientComposition.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/fertilizers/_components/Step3Translations.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/fertilizers/_components/Step4MediaSource.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/[id]/edit/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/[id]/not-found.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/[id]/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/[id]/report/route.ts` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/_components/SeedLotDetails.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/_components/SeedLotEditor.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/_components/SeedLotForm.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/_components/SeedLotHeader.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/_components/SeedLotRowActions.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/_components/SeedLotsContent.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/_components/SeedLotsFilters.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/_components/SeedLotsList.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/create/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/error.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/loading.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-lots/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/[id]/edit/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/[id]/not-found.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/[id]/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/_components/SeedPriceDetails.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/_components/SeedPriceEditor.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/_components/SeedPriceForm.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/_components/SeedPriceHeader.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/_components/SeedPriceRowActions.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/_components/SeedPricesContent.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/_components/SeedPricesFilters.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/_components/SeedPricesList.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/create/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/error.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/loading.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seed-prices/page.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/[id]/edit/page.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/[id]/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seeds/[id]/step/[step]/page.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedConfirmDialog.tsx` |
| Added | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedDetails.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedEditor.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedForm.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedHeader.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedRowActions.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedsContent.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedsFilters.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/SeedsList.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/Step1BasicDetails.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/Step2Translations.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/Step3MediaSource.tsx` |
| Deleted | `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/Step4ReviewSave.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/seeds/error.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/sowing-methods/_components/MethodImagesStep.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/sowing-methods/_components/MethodRowActions.tsx` |
| Changed | `src/app/[locale]/(admin)/admin/(pages)/sowing-methods/_components/SowingMethodForm.tsx` |
| Added | `src/components/admin/common/ProductConfirmDialog.tsx` |
| Added | `src/components/admin/common/ProductImageGallery.tsx` |
| Changed | `src/layout/AppSidebar.tsx` |
| Changed | `src/lib/apis/admin/cropFieldLayouts.ts` |
| Deleted | `src/lib/apis/admin/cropSeedRates.ts` |
| Changed | `src/lib/apis/admin/cropStageTimelines.ts` |
| Deleted | `src/lib/apis/admin/seedLots.ts` |
| Deleted | `src/lib/apis/admin/seedPrices.ts` |
| Changed | `src/lib/apis/admin/seeds.ts` |
| Changed | `src/messages/en.json` |
| Changed | `src/messages/hi.json` |
| Changed | `src/types/account/cropTimeline.ts` |
| Changed | `src/types/account/farmCrop.ts` |
| Changed | `src/types/admin/cropFieldLayout.ts` |
| Deleted | `src/types/admin/cropSeedRate.ts` |
| Changed | `src/types/admin/cropStageTimeline.ts` |
| Changed | `src/types/admin/cropYieldBenchmark.ts` |
| Changed | `src/types/admin/fertilizer.ts` |
| Changed | `src/types/admin/fertilizerRecommendation.ts` |
| Added | `src/types/admin/product.ts` |
| Changed | `src/types/admin/seed.ts` |
| Deleted | `src/types/admin/seedLot.ts` |
| Deleted | `src/types/admin/seedPrice.ts` |
| Changed | `tests/cropFieldLayouts.test.cjs` |
| Changed | `tests/cropStageTimelines.test.cjs` |
| Changed | `tests/cropYieldBenchmarks.test.cjs` |
| Changed | `tests/farmerCropTimeline.test.cjs` |
| Changed | `tests/farmerCrops.test.cjs` |
| Changed | `tests/fertilizerRecommendations.test.cjs` |
| Changed | `tests/fertilizers.test.cjs` |
| Changed | `tests/fieldLayout.test.cjs` |
| Changed | `tests/seeds.test.cjs` |
| Added | `docs/seeds-changes/seed-refactor-layout-density-frontend-final-report.md` |
| Updated | `docs/seeds-changes/frontend-impact-inventory.json` (completion status; original audit evidence retained) |
