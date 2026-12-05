# Soil Problems Frontend Implementation

Implemented the Soil Problems admin module against the supplied implementation brief, the relevant Soil Problem sections of `Bhoomitraa_Soil_Problem_Treatment_SRS_v1.1.docx`, the two listing/create PNG references, and the actual adjacent Laravel implementation. Scope is Soil Problems only; rules, treatments, farmer analysis and backend changes are excluded.

## Delivered behavior

- Listing with exactly seven columns: bilingual problem/thumbnail, problem type, default priority, verification, active toggle, sort order and action menu.
- Backend search across configured-language names and slug; combined type/verification/active filters, Clear and URL pagination. Search is debounced by 350 ms. Filters reset page, retain inactive `0` and synchronize with URL navigation through React Hook Form values.
- Create/edit share one typed form with the referenced main-content/sidebar layout, four basic fields and seven explicitly declared fields per configured language. Both name and description are required under the current backend language contract.
- One shared image uploader with existing preview, replacement, discard replacement, confirmed staged removal and Undo. Images and record content save in one create/update mutation. Cancellation and failed saves preserve the stored image.
- Defaults are medium priority, sort order zero, pending verification and inactive publication. Duplicate sort-order values remain valid.
- Activation stays unavailable for unverified records; deactivation remains allowed. Status mutations use the dedicated API, prevent repeated requests, show feedback and retain the previous state on failure. Successful revalidation supplies the authoritative record rather than optimistic status.
- Verification options/labels and reviewer permission come from backend configuration. Nonreviewer forms omit verification changes. The backend owns authorization and material-change re-verification.
- Edit and eligible Delete appear only in the action menu. Delete requires the shared confirmation dialog, record name and permanent-removal explanation. Active/verified records do not expose Delete; unknown reference conflicts remain authoritative backend failures.
- Loading, empty/no-results, retry, not-found, nested validation, unsaved-cancel confirmation, pending controls, English/Hindi interface text and established light/dark/responsive classes are included.

## Frontend routes

| Route                            | Purpose                                           |
| -------------------------------- | ------------------------------------------------- |
| `/admin/soil-problems`           | Searchable, filtered and paginated listing        |
| `/admin/soil-problems/create`    | Create form                                       |
| `/admin/soil-problems/{id}/edit` | Shared edit form with persisted content and image |

The existing Soil Management menu now contains Soil Problems after Soil Assessment Types. The existing prefix-based active-menu behavior includes create/edit routes. No Rules or Treatments navigation was added.

## Backend verification and integration

Executed `D:\xampp\php\php.exe artisan route:list --path=soil-problems` in the adjacent backend: all ten declared routes were present. Inspected `SoilProblemController`, all six Soil Problem request classes, `SoilProblemResource`, `SoilProblemManager`, the model, configuration, gate definitions and relevant controller/image tests. This verifies route registration and source behavior; authenticated browser mutations and the backend test suite were not run for this frontend task.

Paths below are relative to the configured API base.

| Integrated method/path                                | Purpose and contract                                                                                                               |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| GET `/admin/soil-problems/options`                    | Localized enums, active labels, required language metadata, `can_verify` and image limits                                          |
| GET `/admin/soil-problems`                            | `search`, `problem_type`, `verification_status`, `is_active`, `page`, `per_page`; lightweight name translations and full paginator |
| GET `/admin/soil-problems/{id}`                       | Complete editable translations and image URL                                                                                       |
| POST `/admin/soil-problems`                           | JSON or multipart record creation; 201 success                                                                                     |
| PATCH `/admin/soil-problems/{id}`                     | JSON update, including explicit `remove_image: true`; 200 success                                                                  |
| POST `/admin/soil-problems/{id}` with `_method=PATCH` | Multipart update with one replacement file and all writable record fields                                                          |
| PATCH `/admin/soil-problems/{id}/status`              | Boolean `is_active`; complete authoritative updated resource                                                                       |
| DELETE `/admin/soil-problems/{id}`                    | Guarded removal; prohibited published/reference deletion returns 409                                                               |

Laravel also exposes dedicated verification and image upload/removal routes. The form uses the verified general create/update operation, which already accepts authorized `verification_status`, an uploaded `image` or explicit `remove_image`. This keeps the complete form/image save atomic and avoids unnecessary separate requests. No endpoints or response fields were invented.

Important backend-owned rules reflected in the UI:

- Slugs are immutable after any creation, including inactive records. Edit therefore shows the saved slug read-only.
- An existing nonpending problem returns to Pending and Inactive after changes to scientific translations, type, default priority or saved image. The form explains this and uses the returned state.
- Changing verification away from Verified deactivates the problem. A status-only activation requires verified, complete content.
- Review requires `verify-soil-problems`, currently an active super administrator; management requires an active administrator through `manage-soil-problems` and existing auth/ability middleware.
- List responses include English/Hindi names and name-only translations. Full scientific descriptions load only for editing.
- Optional translation values are nullable; backend normalization and validation remain authoritative. Updates merge configured-language content without deleting omitted stored translations.

## Form validation

| Input                                    | Implemented client behavior and backend boundary                                                                                                                                                    |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Slug                                     | Required; maximum 150; lowercase ASCII letters/digits with single hyphen separators; backend uniqueness and immutability                                                                            |
| Problem type / priority                  | Required; choices use backend options                                                                                                                                                               |
| Sort order                               | Integer from 0 to 65535; default 0; duplicates allowed                                                                                                                                              |
| Name                                     | Required for backend-required configured languages; maximum 255                                                                                                                                     |
| Short description                        | Optional; maximum 500                                                                                                                                                                               |
| Description                              | Required for backend-required configured languages; maximum 16000                                                                                                                                   |
| Causes, crop impact, signs, confirmation | Optional plain text; maximum 16000 each                                                                                                                                                             |
| Translated text                          | Unicode preserved; whitespace-only required values and HTML tags rejected; server field errors map to configured-language paths                                                                     |
| Image                                    | One nonempty JPEG/PNG/WebP; extension/type and configured byte limit checked before submission. Current backend limit is 5 MiB; backend also validates decodability and a 16-million-pixel maximum. |

All seven translation fields are declared individually inside the shared language loop. Create/edit defaults, writable payloads, field-error matching and successful-create resets use the same language catalogue. Mismatched required backend/form language configuration blocks saves rather than silently losing a language.

## Files and reuse

New application files:

- `src/types/admin/soilProblem.ts`
- `src/lib/apis/admin/soilProblems.ts`
- `src/actions/admin/soilProblems.ts`
- `soil-problems/page.tsx`, `create/page.tsx`, `[id]/edit/page.tsx`, `loading.tsx`, `error.tsx` and `[id]/not-found.tsx` under the existing protected admin route group.
- Route `_components/`: `SoilProblemsHeader`, `SoilProblemsContent`, `SoilProblemList`, `SoilProblemFilters`, `SoilProblemStatus`, `SoilProblemActions`, `SoilProblemEditor`, `SoilProblemForm`, `SoilProblemTranslationFields` and `SoilProblemLoadError`.

Modified application files: `src/layout/AppSidebar.tsx`, `src/messages/en.json`, `src/messages/hi.json`. Added `tests/soilProblems.test.cjs` and this report. Existing user-provided reference files are preserved.

Reused `PageBreadcrumb`, `ComponentCard`, table primitives, `Badge`, `UrlPagination`, `FilterSelect`, Input, TextArea, Switch, Button, `ImageUpload`, `ImagePreview`, `Tooltip`, `ProductConfirmDialog`, `SuspenseFallback`, `useModal`, existing icons, locale navigation and the mounted admin toaster. The new error boundary uses the installed Next.js `retry` API.

Every mutation calls `requireAdmin()` and then the feature client through `apiRequest()`. Actions allowlist writable fields and configured-language translation data. Shared error handling preserves framework control-flow exceptions and safe validation/authorization messages. Successful mutations invalidate only the Soil Problems listing/edit routes. No session, shared HTTP-client, provider, dependency, environment, global-style or backend file was changed.

Matching `soilProblems` namespaces were added to English/Hindi messages for headings, fields, placeholders, table/filter labels, guidelines, validation, confirmation, feedback, loading and empty states. Added `sidebar.items.soilProblems` in both languages. Backend enum/status labels are rendered directly.

## Verification

- Focused new tests: 21 passed, 0 failed.
- New and related regression suite: 94 passed, 0 failed across Soil Problems, Soil Assessment, its refactor, shared API requests, crops, category form and tooltips.
- Targeted ESLint: passed for all new application files and the new test file.
- `npm.cmd run lint`: reports seven existing errors: effect/state errors in `SidebarContext.tsx`, `ThemeContext.tsx` (two) and the unchanged effect in `AppSidebar.tsx`; existing `module` variable declarations in `farmInfoWindow.test.cjs`, `farmManager.test.cjs` and `irrigationInfoWindow.test.cjs`. The sidebar change is only the added menu entry. These unrelated errors were not modified.
- Prettier checks and `git diff --check`: passed for the final change.
- `npm.cmd run build`: passed with Next.js 16.4.6, including TypeScript and all 249 generated pages. The sandboxed attempt failed because Windows SWC cache ownership/access checks prevented loading the existing native binding; the same build passed with normal-user permissions.

Tests exercise transport, authentication, allowlists, image atomicity/removal, unchanged-image preservation, error recovery, duplicate submission, required/limited plain text, backend publication state, inactive filtering, pagination, and English/Hindi parity. An extra configured RTL language covers edit defaults, submission, server errors, direction and successful-create reset.

## UI differences and remaining verification

Written requirements and Laravel validation take precedence over illustrative screenshot values: descriptions are required, default priority is Medium, unverified problems cannot activate, and every saved slug is read-only. Existing application shell, theme tokens and component sizing are retained. Delete appears only where its known publication prerequisites allow it. View Details is not added as an extra route; Edit loads the full saved record.

An existing signed-in local browser and the new sidebar item were observed. Navigation began while the dev server was compiling. Computer Use was then stopped with the physical Escape key, so no further browser interaction was performed. Final rendered listing/form comparison, browser light/dark/mobile appearance and authenticated CRUD/image mutations remain unverified. Automated tests use the actual frontend functions/components with mocked services; they do not certify live database or browser saves.
