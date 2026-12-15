# Smart Actions — Frontend Guideline

Smart actions are the tools on a Farmer Crop Timeline activity, such as Crop Details, Soil Test and Harvest Record. An admin chooses which actions each crop activity template offers. The farmer opens them from the activity's **Smart Actions** panel.

There are 39 action keys, built one at a time on the structure below. An action that is not built yet opens a placeholder dialog that shows only its heading.

Read this together with [AGENTS.md](AGENTS.md). The backend side (configuration, endpoints and payloads) is described in `bhoomitraa-backend/SMART_ACTIONS.md`.

## Sources of truth

| What                                 | Where                                                                                                |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| The 39 allowed keys                  | Backend `config/crop_activity_templates.php` → `smart_actions`                                       |
| Icon, tone, `required`, `sort_order` | Backend `config/crop_timeline.php` → `smart_actions.<key>`                                           |
| Farmer-facing label and description  | Backend `lang/{en,hi}/crop_timeline.php` → `smart_actions.<key>`, sent by the API                    |
| Key type for the farmer side         | `src/types/account/cropTimeline.ts` → `SmartActionKey`                                               |
| Admin key list, in display order     | `src/types/admin/cropActivityTemplate.ts` → `templateSmartActions`                                   |
| Admin labels and group names         | `src/messages/{en,hi}.json` → `cropActivityTemplates.smartActions.items.<key>` and `.groups.<group>` |
| Which actions have a dialog          | `crop-timeline/_components/smart-actions/smartActionDialogs.ts`                                      |

## Concepts

- **Required or informational.** A `required` action saves a record (for example Seed Record). It counts toward the activity's "N tools remaining". An informational action (for example Crop Details or Weather Forecast) only shows data and is never counted. The backend calculates `tools_remaining`; the frontend only displays it.
- **Used.** The backend marks a required action as used when its record is saved, in the same transaction (for example Soil Assessment's Finalize), and sends the date as `used_at_label`. Opening a dialog never records anything, and the frontend never calls a "use" endpoint. The save response updates the card through `onSaved`.
- **Order.** `sort_order` in the backend config is the only display order. The API returns every list already sorted. `templateSmartActions` and the admin group lists copy that order. Never sort smart actions by label or alphabetically.
- **Laravel owns the data.** Each action has its own read endpoint that returns display-ready labels in the request locale: dates, day counts, durations, stage names, progress text and status labels. When master data is missing, the API returns `null` and the UI shows "Not available". The browser never estimates or formats agricultural data.

## File structure

Report reading files in this tree (`SoilTestExtractionProgress`, `…ExtractionFailed`, `SoilTestCandidateHint`, `…ReviewIntro`, `…ReviewDetails`, mode "review"): Removed on 15 Dec 2026; kept as reference for the rebuild.

```text
src/
├── types/account/cropTimeline.ts            # SmartActionKey, TimelineSmartAction and one
│                                            # payload type per action, e.g. CropDetailsSmartAction
├── lib/apis/account/farm-crop-timeline.ts   # accountCropTimelineAPI.<action>(activityId) → apiRequest()
├── actions/account/farm-crop-timeline.ts    # get<Action>SmartAction(activityId) → ActionResult
├── messages/{en,hi}.json                    # farmerCropTimeline.smartActions.* (interface text only)
└── app/[locale]/(account)/account/(protected)/
    ├── _components/smart-actions/           # SHARED: account-wide action content
    │   ├── crop-details/                    # one folder per action (kebab-case key)
    │       ├── CropDetailsContent.tsx       # composes the sections in design order
    │       ├── CropDetailsHero.tsx          # one focused section per file
    │       ├── CropDetailsDates.tsx
    │       ├── CropDetailsProgress.tsx
    │       ├── CropDetailsFacts.tsx
    │       ├── CropDetailsVariety.tsx
    │       └── CropDetailsSkeleton.tsx      # loading state shaped like the content
    │   └── soil-assessment/                 # a multi-step action, also opened from the Farm Manager
    │       ├── SoilAssessmentDialog.tsx     # the whole dialog for a target (activity or farm):
    │       │                                # layout only: body, footer buttons, save errors, confirms
    │       ├── useSoilAssessment.ts         # every server call: load, Next/Skip, checkpoint, photos,
    │       │                                # Save, Discard; one write at a time
    │       ├── soilAssessmentWizard.ts      # the state as a plain reducer, plus answer helpers
    │       ├── SoilAssessmentContent.tsx    # picks the view: question, review or summary
    │       ├── SoilAssessmentHistory.tsx    # history panel; loads its own pages
    │       ├── SoilAssessmentStepper.tsx, …Question, …OptionCard, …ConditionConfirm,
    │       │   …Review (read-only = saved summary), …Attachments, …Skeleton
    │       └── SoilAssessmentImage.tsx, soilAssessmentImages.ts  # image key → local picture, photo URLs
    │   └── sowing-planting-method/          # a one-screen picker: one method saved per crop
    │       ├── SowingMethodContent.tsx      # picks the view: picker or the chosen method's details
    │       ├── SowingMethodGrid.tsx         # radio group of 5 cards + the More Methods tile
    │       ├── SowingMethodCard.tsx, …Info, …Details, …MoreList, …Skeleton
    │       └── sowingMethods.ts             # plain helpers: the 5-card rule, method lookup
    │   └── field-layout-spacing/            # needs a saved sowing method; one plan per crop
    │       ├── FieldLayoutContent.tsx       # picks the screen: method required or the planner
    │       ├── FieldLayoutMethodRequired.tsx, …MethodBar, …Grid, …Card, …MoreList, …Skeleton
    │       ├── FieldLayoutConfigForm.tsx    # one input per registry field, units, recommended values
    │       ├── FieldLayoutPreview.tsx       # schematic + the server's summary and estimate
    │       ├── FieldLayoutSchematic.tsx     # SVG picture per preview group; not to scale, no maths
    │       ├── fieldLayoutForm.ts           # plain helpers: form values ⇄ configuration, checks, 5-card rule
    │       └── layoutUnits.ts               # metres ⇄ display unit (cm ×100)
    │   └── soil-test/                       # lab reports: shown, uploaded, entered, corrected
    │       ├── SoilTestReportSummary.tsx    # banner, report card, primary result tiles
    │       ├── SoilTestNoReport.tsx         # no report: message + the two ways to add one
    │       ├── SoilTestEntryOptions.tsx     # Upload Report / Enter Manually cards
    │       ├── SoilTestUploadForm.tsx       # Camera + Select File, one page list, optional details
    │       ├── SoilTestResultsForm.tsx      # 6 main + 6 more parameters (SoilTestParameterField);
    │       │                                # mode "review" for values read from a report
    │       ├── SoilTestExtractionProgress.tsx, …ExtractionFailed   # report reading: loader, failure
    │       ├── SoilTestCandidateHint.tsx, …ReviewIntro, …ReviewDetails  # parts of the review form
    │       ├── SoilTestResults.tsx          # all results, read-only, Main / More groups
    │       ├── SoilTestReportCard.tsx, …History, …ReportPreview, …ParameterIcon, …Skeleton
    │       ├── soilTestForm.ts              # plain helpers: drafts, new results, changes, 422 errors
    │       └── soilTestFiles.ts             # plain helpers: file checks, upload items, file URLs
    ├── smart-actions/soil-assessment/photos/[target]/[id]/[source]/[record]/[photo]/route.ts
    │                                        # streams a private photo to the signed-in farmer
    ├── smart-actions/soil-test/files/[activity]/[report]/[file]/route.ts
    │                                        # streams a report page (image or PDF) to its owner
    ├── farms/_components/FarmSoilAssessmentDialog.tsx   # the same dialog for a whole farm (farm menu)
    └── crop-timeline/_components/
        ├── ActivitySmartActions.tsx         # Smart Actions panel and cards on an activity
        ├── CropTimeline.tsx                 # opens the dialog; runs Edit Crop and reloads the timeline
        ├── TimelineDialogShell.tsx          # dialog frame: size "md" (forms), "list" (a long list),
        │                                    # "lg" (details) or "xl" (wide grids); full-height
        │                                    # bottom sheet on phones except "md"
        └── smart-actions/                   # TIMELINE: connects an activity to an action
            ├── SmartActionDialog.tsx        # opens the built dialog (lazy) or the placeholder
            ├── SmartActionShell.tsx         # header: action icon, label, "For {activity} · {crop} · {farm}"
            ├── smartActionDialogs.ts        # SmartActionDialogProps and the map of built keys
            ├── crop-details/
            │   └── CropDetailsSmartActionDialog.tsx  # loads the payload; loading, error and Retry;
            │                                         # footer buttons
            ├── soil-assessment/
            │   └── SoilAssessmentSmartActionDialog.tsx  # the shared dialog for this activity;
            │                                            # finalize → onSaved
            ├── sowing-planting-method/
            │   ├── SowingMethodSmartActionDialog.tsx    # layout: footer, More Methods list dialog,
            │   │                                        # close confirmation; save → onSaved
            │   └── useSowingMethod.ts                   # every server call: load, Reload, Save
            ├── field-layout-spacing/
            │   ├── FieldLayoutSmartActionDialog.tsx     # layout: footer, confirmations, hand-off
            │   ├── FieldLayoutMoreDialog.tsx            # More Layouts: search, Select / Cancel
            │   └── useFieldLayout.ts                    # form state, load, debounced preview, Save
            └── soil-test/
                ├── SoilTestSmartActionDialog.tsx        # layout: screen stack, titles, footers, confirms
                ├── useSoilTest.ts                       # every server call: payload, report, history,
                │                                        # uploads (one page per request), results
                └── useSoilTestForms.ts                  # upload pages and results-form state
```

Admin, where actions are chosen for templates:

```text
src/types/admin/cropActivityTemplate.ts                       # templateSmartActions, in sort order
src/app/[locale]/(admin)/admin/(pages)/
├── crop-activity-templates/_components/CropActivityTemplateFields.tsx   # template form picker (groups)
└── crop-activity-timeline-builders/_components/
    ├── types.ts                                              # builder smartActionGroups
    └── SmartActionsDialog.tsx                                # builder picker
```

**Why two folders.** Content under `(protected)/_components/smart-actions/` knows nothing about the timeline, so any account page that loads the payload can show it. Code under `crop-timeline/_components/smart-actions/` connects that content to a timeline activity: it opens the dialog, loads the data and adds the footer actions.

**Not `crop-timeline/[id]/_components`.** The timeline UI is shared by the `/account/crop-timeline/{id}` page and the timeline dialog opened from the dashboard. A folder under `[id]` would belong to the page only.

## Rules by layer

### Shared content — `(protected)/_components/smart-actions/<action>/`

- Render one action from its API payload: props in, JSX out. Do not fetch, call server actions, use timeline types (`TimelineActivity`, `CropTimelineData`), or render a dialog frame or footer here.
- Exception: an action opened from more than one place (Soil Assessment: a timeline activity and the Farm Manager's farm menu) keeps its whole dialog here as `<Action>Dialog.tsx`. It loads and saves by a `target` (`{ type: "activity" | "farm", id }`), takes its title, icon and callbacks as props, and never imports timeline types. Each place adds a thin wrapper.
- A dialog that saves several times keeps three layers apart, as Soil Assessment does: the dialog file lays things out, a `use<Action>` hook makes every server call, and the state is a plain reducer with no React (`soilAssessmentWizard.ts`), so it can be read and tested alone.
- Use one folder per action, named after its key in kebab-case (`crop_details` → `crop-details/`).
- Split the action into focused section components with props typed from the payload type, for example `Pick<CropDetailsSmartAction, "crop" | "cycle">` or `CropDetailsSmartAction["dates"]`. Compose them in `<Action>Content.tsx` in the order the design shows them, and add `<Action>Skeleton.tsx` for loading.
- Show `null` values as "Not available" (`farmerCrops.unavailable`). Hide a whole section only where the design says so; for example, Crop Details hides "About this variety" when there is no description.
- Reuse `crops/_components/CropUi` (`CropImage`, `CropNotice`, `cropButton`, `cropPrimary`) and icons from `@/icons`.

### Timeline dialog — `crop-timeline/_components/smart-actions/<action>/<Action>SmartActionDialog.tsx`

- The default export receives `SmartActionDialogProps`: `action`, `activity`, `timeline`, `onClose`, `onEditCrop`, `onSaved` and `onOpenAction`.
- `onOpenAction(activityId, key)` opens another action of the same timeline. `CropTimeline` remembers the asking action as `returnTo` and opens it again once the other action saves. Field Layout & Spacing uses it to send the farmer to Sowing / Planting Method (`sowing_method_activity_id` from the API) and back.
- Soil report screens (the next three points): Removed on 15 Dec 2026; kept as reference for the rebuild.
- To open another action over a screen and come back to that screen when it closes, stack it instead: Soil Assessment's wrapper passes `renderSoilTest`, which draws this activity's Soil Test through `SmartActionDialog` as the top screen over a soil report. Closing it shows the report again, as it was.
- `onViewSoilReport()` opens the crop's current soil report: `CropTimeline` opens the timeline's first Soil Assessment on `{ screen: "current" }`, and leaves the prop out when the timeline has none. Soil Test offers it as View updated report after saved values; over a report, Soil Assessment's wrapper passes its `close`, so the report below reads the new values. A saved report then shows the API's newer-evidence notice with Update report; nothing is regenerated without the farmer.
- The soil report is always reachable from the timeline: the report card under Soil Assessment shows the latest assessment's summary, or View soil report before the first one. The crop's current report works with an assessment, a soil test, both or neither (`sections.basis`). All assessments & reports shows whenever the crop has history (`history.available`), for saved and live reports alike.
- Wrap the dialog in `SmartActionShell`. Use the default `size="lg"` for details, `size="md"` for short forms and `size="xl"` for wizards with wide option grids. Pass `subtitle` when the payload sends a display-ready one.
- Load the payload with the action's server action in an effect: `startTransition`, an `active` flag for cleanup, and an `attempt` counter for Retry. Follow `CropDetailsSmartActionDialog`. Show the skeleton while loading, the content on success, and `CropNotice error` with a Retry button on failure.
- Footer buttons use `cropButton` or `cropPrimary` plus `min-h-11 flex-1 sm:flex-none`. That gives 44 px touch targets and full-width buttons on phones.
- Show an action only when the payload allows it; for example, Edit Crop appears only when `cycle.can_edit` is true.
- Never record usage from the frontend.

### Dispatcher and map — `SmartActionDialog.tsx`, `smartActionDialogs.ts`

- `smartActionDialogs` lists built actions only, as `<key>: lazy(() => import("./<action>/<Action>SmartActionDialog"))`. Each dialog downloads when it is first opened; meanwhile the placeholder shows the action's heading and a loading status.
- Keys missing from the map, and any unknown key from the API, open the heading-only placeholder.
- Adding an action does not require changes to `CropTimeline.tsx`; it already passes every prop in `SmartActionDialogProps`.
- A required action calls `onSaved(result: ActivityMutationData)` after its record is saved. `CropTimeline` passes its existing `apply()`, so the activity, totals, status, Used chip and "tools remaining" update the same way they do after notes and status changes.

### Data layer

- **Payload type:** add `<Action>SmartAction` to `src/types/account/cropTimeline.ts`. It must match the verified backend Resource exactly, including nullable fields. Add no fields the API does not send.
- **API client:** add a method to `accountCropTimelineAPI` that calls `apiRequest()` with `audience: "web"`. Read endpoints are `GET /account/crop-activities/${activityId}/smart-actions/<kebab-key>`.
- **Server action:** add `get<Action>SmartAction(activityId)`, built with the file's `run()` helper. Give it a fallback message key `smartActions.<action>.loadFailed` and add that key to `run()`'s fallback union.
- **Required actions:** the saving write returns `ActionResult<ActivityMutationData>` (plus the action's own record). Show one success toast and keep the dialog open after a recoverable failure (see the Forms section of AGENTS.md). Map 422 field errors with `cropFieldErrors` in react-hook-form forms; a card-based wizard shows them in an error notice in the footer, beside the button that was pressed. The dialog body scrolls, so an error at its top can be out of sight.
- **Conflicts:** a 409 carries `errors.reload` (`read_only`, `stale_revision`, `context_changed`, `draft_closed`). Show the message with a Reload button that re-runs the read; never overwrite.
- **Private files:** never link to storage. Add a route handler that calls the API client with `responseType: "binary"` after `requireUser()`, like the Soil Assessment photo route.

### Internationalisation

- Dialog interface text goes under `farmerCropTimeline.smartActions.<action>.*`, using camelCase action names (for example `cropDetails.loadFailed`). Add every key to both `en.json` and `hi.json`.
- Shared keys already exist: `smartActions.loading`, `dialogSubtitle`, `used`, `tools` and `remaining`. Reuse existing keys with the same meaning: `farmerCrops.unavailable`, `farmerCrops.editCrop`, `farmerCropTimeline.close`, `farmerCropTimeline.retry` and `farmerCropTimeline.summary.*`.
- Data labels come from the API. Combine API labels only through interpolated message keys, for example `"{season} ({months})"`.
- Admin labels are `cropActivityTemplates.smartActions.items.<key>` and `cropActivityTemplates.smartActions.groups.<group>`.

### Styling

Follow the TailAdmin rules in AGENTS.md. For smart actions in particular:

- Use theme tokens (`success`, `warning`, `blue-light`, `gray`) with `dark:` variants and logical properties. Never use hex colours.
- When a layout differs on phones, pair `max-sm:` and `sm:` classes so the two never compete. Write every class name in full; Tailwind cannot detect class names built at runtime.
- Give progress bars `role="progressbar"`, an `aria-label` and `aria-valuenow` / `aria-valuetext`.
- Action icons are keys sent by the API and rendered by `IconTile` / `CategoryIcon`. A key must exist in `src/icons/activityCategoryIcons.ts`, otherwise it falls back to a sprout.

## Adding a smart action

**Backend first.** Follow `bhoomitraa-backend/SMART_ACTIONS.md`:

1. Confirm the key's `icon`, `tone`, `required` and `sort_order` in `config/crop_timeline.php`.
2. Build and test its read endpoint, and its write endpoint if the action is required.

**Frontend:**

3. Add `<Action>SmartAction` to `src/types/account/cropTimeline.ts`.
4. Add the API method and the `get<Action>SmartAction` server action, including its fallback key.
5. Create `(protected)/_components/smart-actions/<action>/` with `<Action>Content`, its sections and `<Action>Skeleton`.
6. Create `crop-timeline/_components/smart-actions/<action>/<Action>SmartActionDialog.tsx`.
7. Add the key to `smartActionDialogs`.
8. Add `farmerCropTimeline.smartActions.<action>.*` to `en.json` and `hi.json`.
9. Add tests (below), then run `npx tsc --noEmit`, `npm run lint`, Prettier and `node --test tests/*.test.cjs`.

## Changing the key list or the order

This is rare. Change every place together, and do the backend first.

- **Backend:** `config/crop_activity_templates.php`, `config/crop_timeline.php` (`icon`, `tone`, `required`, `sort_order`) and the labels in `lang/{en,hi}/crop_timeline.php`.
- **Frontend:**
  - the `SmartActionKey` union
  - `templateSmartActions`, in `sort_order`
  - one group in each admin picker (`CropActivityTemplateFields.tsx` and the builder's `types.ts`), in `sort_order`
  - `cropActivityTemplates.smartActions.items.<key>` in both languages
- **Removing a key:** existing templates lose it from the timeline, because the backend skips unknown keys, and fail validation on their next save. Plan a data migration first.
- **Reordering:** edit `sort_order` in the backend config, then reorder `templateSmartActions` and the group lists to match.

## Tests

- `tests/farmerCropTimeline.test.cjs` covers:
  - the dispatcher (a built dialog or the placeholder)
  - the map (only built keys, all known to `SmartActionKey`, loaded lazily)
  - each dialog's loading, error, Retry and footer behaviour
  - each section's "Not available" and hidden states
  - matching English and Hindi messages
  - no language switch in either smart-actions folder
- `tests/cropActivityTimelineBuilder.test.cjs` checks:
  - that the admin groups cover all 39 keys once, each group in the shared order
  - that `templateSmartActions` matches the backend `sort_order` (this test runs when `bhoomitraa-backend` sits next to this repository)
- `tests/cropActivityTemplates.test.cjs` checks that admin labels exist for every key in `templateSmartActions`.

## Current status

| Action                   | Type          | Dialog                                                                                                                                                                                                                               |
| ------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `crop_details`           | Informational | Built: payload, skeleton, error and Retry, Edit Crop when `can_edit`                                                                                                                                                                 |
| `soil_assessment`        | Required      | Built: 7-step wizard saved on the server, reuse, history, notes and photos, finalize → `onSaved`                                                                                                                                     |
| `sowing_planting_method` | Required      | Built: one-screen picker (5 cards + More Methods), details view, save with revision → `onSaved`; stays open after saving. A different method removes the saved Field Layout & Spacing plan (`dependent_plans`), after a confirmation |
| `field_layout_spacing`   | Required      | Built: method-required screen with hand-off, planner (5 cards + More Layouts with search), registry fields in cm/m, schematic, server preview, notes, review banner, save with revision → `onSaved`; stays open after saving         |
| All other keys           | Per config    | Placeholder (heading only)                                                                                                                                                                                                           |

Known gaps:

- Required actions without a dialog stay in "tools remaining" until they are built.
- Soil Assessment option pictures are photos in `public/images/soil-assessment/<step folder>/`, mapped by image key in `soilAssessmentImages.ts` (keys use the stored codes, so `soil_texture_sandy` is "Sand"). "Other", "Don't Know" (except Crop Performance and Soil Moisture, which have photos) and No Problem are icon cards: the layers icon, a question mark and a tick. An option without a photo gets the alert icon. Option cards show the whole photo (`contain`, 4:3) because many photos have a printed label; an icon keeps its small tile in the middle of the same frame. Thumbnails fill their square.
- The template form picker (`CropActivityTemplateFields.tsx`) does not offer `field_layout_spacing`, `sowing_planting_method` or `choose_seed`. Only the timeline builder's picker does.
- Soil Test has no report artwork yet: the report, upload and clipboard pictures in the designs are icon tiles. Its sample area is always "not known" from the Crop Timeline, so a report shows automatically only on the crop it was saved on; other crops see it in History.

Soil Test rules:

- **One dialog, a stack of screens:** summary (or the no-report screen), Add New Soil Test, Upload, manual results, All Results, History, report details and the page preview. Back pops the stack; leaving a form with unsaved values or pages asks first. Sizes: `lg` for the add and upload screens, `xl` for the rest.
- **Uploads:** one page per request (`createSoilTestReport` for the first, `addSoilTestFiles` for the rest of the same report), so each request stays within the PHP and server-action size limits. Each page keeps its own `Idempotency-Key`; Retry after a failure adds the remaining pages to the same report.
- **Results:** keyed by parameter code. One **Confirm & Save** sends the whole reviewed form: every filled value with its unit and, when chosen, its reporting basis and test method (`reviewedResults`). A blank value is never sent, and never as 0. "Not written on report" sends no basis or method. A correction also sends `{ remove: true }` for a cleared saved value (confirmed first), with `expected_updated_at` and, for a shared report, `confirm_shared_correction`. The backend confirms exactly the values sent. 422 errors `results.<code>.*` show under their field.
- **Details from the report:** each parameter has a "More details from your report" expander for the reporting basis (only with `basis_options`) and the test method (`method_options`, or the lab's own text, up to 150 characters). The labels come from the API.
- **Files:** never linked from storage. The signed-in route passes images and PDFs only; photos show in the dialog, a PDF opens in a new tab.
- **Data:** labels, dates, areas and the banner come from the dialog payload. The parameters, with their units, bases and methods, come from `GET /account/soil-test/options`, with the farm's state (`timeline.crop.state_id`) when known. One server action (`loadSoilTest`) loads both in parallel when the dialog opens, and the parameters stay while it is open. Options show in the order received; a new entry starts with `default_unit`, and no basis or method. No ratings and no unit conversion in the browser.
- **Report reading, resuming, polling and review** (this point and the next three, and the reading banners under Summary): Removed on 15 Dec 2026; kept as reference for the rebuild.
- **Report reading** (backend: `bhoomitraa-backend/SMART_ACTIONS.md`, `ocr` in the payload):
  - **Flow:** Saving an eligible report starts local OCR on the backend after the upload commits (no consent field or browser-side start). If the saved report's `extraction.status` is `pending` or `processing`, the loader opens. It then shows the same results form in `mode="review"`, filled only with the values read (`draftsFromReading`).
  - **Saving:** Confirm & Save sends every filled value with its details, keyed by code, with `attempt_id` and `report_revision`. It updates the timeline through `onSaved` once.
  - **Timeline files:** `useSoilTestExtraction.ts` (reading calls and polling) beside `useSoilTest.ts`.
- **Resuming:** when the dialog opens with `resumable_report_id`, it loads that reading once and shows `readingScreen(state)`: the loader, the review or the failure. An eligible legacy `not_requested` report starts only when the status response says `can_start`; polling stays GET-only.
- **Polling:** only while the loader is on screen.
  - **Schedule:** every 3 s for 30 s, then 5 s, and 10 s after 3 minutes ("Still reading").
  - **One request at a time,** paused while the tab is hidden; a late answer is ignored.
  - **A failed request** shows a small notice and waits longer (up to 30 s). Only the backend's `failed` opens the failure screen, which offers Try again (when `can_retry`), Enter Manually (the existing correction of that report) and View Report.
- **Review:**
  - **Hints:** each read field shows where it was found, or why to check it (the API's issue messages), or "Could not read clearly".
  - **Warnings and missing values:** report-wide warnings appear as warning notices, and tests the report does not have as one "Not found" line.
  - **Details:** test date, sample date, lab and report number are folded away; blank ones are sent as null.
  - **Back and Skip:** keep the read values on the server, so the summary shows "Review values".
  - **Conflicts:** a 409 offers Reload, asking first if values were changed.
- **Summary:** banners for a reading waiting for review or in progress, backend eligibility reasons for reports that cannot be read, and the API's `confirmation_label` ("Checked by you") on the report card. There is no manual start button.
