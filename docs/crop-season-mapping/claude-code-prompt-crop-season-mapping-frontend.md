# Claude Code Prompt — Crop Season Mapping (Frontend, Admin)

**Repo:** `bhoomitraa-frontend` (Next.js App Router, React, TypeScript, Tailwind; admin = TailAdmin, English UI).
**Run after the backend task "Crop Season Mapping"** (completed 20 Dec 2026, all tests passing).
**API contract (the only source of truth):** `docs/crop-seasons/CROP_SEASON_MAPPING_API.md` in the backend repo. If you can't reach it, stop and ask me to paste it. Section 3 below repeats the essentials, but the doc wins wherever they differ.

---

## 0. Goal

Add **Applicable Seasons** (multiple seasons per crop) to the admin Crop Manager:

1. **Create Crop / Edit Crop form:** a multi-select of seasons.
2. **Crops listing:** a Seasons column and a Season filter.
3. **Status toggle in the listing:** show the backend's "assign a season first" error.
4. **Crop details/view screen**, if one exists: show the seasons.

Admin only. The farmer portal, Crop Timeline, the Timeline Builder and the other masters do not change.

**Most important rule: nothing that works today may break.** Create/Edit Crop (image upload, translations, color, publication toggles), the listing's search, filters, sorting, pagination, status toggle and delete must all behave exactly as before.

---

## 1. Ground rules

1. **Read first:** `AGENTS.md` / `CLAUDE.md`, the backend contract doc, and the existing crops module end to end: `src/app/[locale]/(admin)/admin/(pages)/crops/` (page + `_components`), its server actions in `src/actions/admin/`, API functions in `src/lib/apis/admin/`, and types in `src/types/`.
2. **Inspect before changing.** Never assume a file, component, type or message key name. Use the real ones and report where they differ from this prompt.
3. **Follow the existing patterns:** react-hook-form if the crop form uses it; the existing form field, label, helper text, error, checkbox/chip, badge, select, toast and confirm components; shared admin components only in `src/components/admin/common`; no new module `layout.tsx` / `loading.tsx` / `error.tsx`.
4. **Use the existing admin theme only.** No new hex colours or design language. Light and dark mode both.
5. **The backend owns the rules.** Client-side checks are only hints. Always show the backend's 422 messages on the right field.
6. No new packages. **Do not commit.**

---

## 2. Step 0: investigate and post a short plan (no code yet)

Report, with paths:
1. The Create and Edit crop form components, how they build the request (multipart `FormData` with `POST` + `_method`?), and how 422 errors are mapped to fields.
2. The crop types (list item and details), the crop API functions and the server actions.
3. How the listing renders filters, columns, the status toggle and its error handling.
4. Whether a crop details/view screen exists.
5. Whether a Season Master API function/type already exists in the frontend that you can reuse for `GET /api/admin/seasons`.
6. Existing frontend tests for the crops module, if any.

Then list the files you'll change or add, and continue.

---

## 3. API essentials (confirm against the contract doc)

**Season options:** `GET /api/admin/seasons?status=1&per_page=100` returns active seasons with `id`, `slug`, `name`, `is_active`, `icon`, sorted by name then id. Reuse the existing season API function if there is one.

**Crop details and listing rows** now include:

```json
{
  "season_ids": [6, 7],
  "seasons": [
    { "id": 6, "slug": "kharif", "name": "Kharif", "is_active": true,  "icon": "leaf" },
    { "id": 7, "slug": "rabi",   "name": "Rabi",   "is_active": false, "icon": "sprout" }
  ]
}
```

- Always arrays (empty when none), in Season Master order.
- Mapped **inactive** seasons are included with `is_active: false`.

**Create / Update request field:** `season_ids`.
- Form-data: `season_ids[]=6&season_ids[]=7`.
- **Clear all seasons (form-data):** send `season_ids` **once with an empty value**. Use the exact form from the contract doc.
- **Key left out on update** = keep the current seasons unchanged.

**Listing filter:** `season_id=<id>` (optional; inactive seasons allowed). It combines with the existing search, category, status, sort and pagination.

**Backend rules you will see as 422 under `season_ids` / `season_ids.N`:**
- A newly added season must be active.
- An active crop must have at least one active season (create, and update when seasons are sent).
- Activating a crop (form or status toggle) needs at least one active season: "Assign at least one active season before activating this crop."
- Removing a season still used by this crop's activity templates / stage timelines / yield benchmarks / fertilizer recommendations is blocked, and the message names the season and the counts.
- Existing active crops with no seasons stay editable without seasons.

---

## 4. Create / Edit Crop form

### 4.1 Placement and look (matches the current screen)

In the **Basic Information** card, add a full-width **Applicable Seasons** field **after the Scientific Name / Crop Code row and before Crop Color**:

- **Label:** "Applicable Seasons". Show the required `*` only when the **Active** toggle (Publication Settings) is on.
- **Control:** one selectable card/chip per season, in API order, all in a row on desktop and wrapping on mobile. Each shows the season icon (map `icon` keys to existing icons; fall back to a neutral icon) and the name, with a check state. Use the existing checkbox-card or chip pattern from another admin form if there is one; otherwise build it from the existing checkbox and badge styles.
- **Helper text:** "Select every season this crop can be grown in. An active crop needs at least one active season."
- **Accessibility:** a `fieldset` + `legend`, real checkboxes (keyboard and screen-reader friendly), and the error linked with `aria-describedby`.
- **Loading / error:** a small skeleton while options load; if options fail, an inline error with Retry. The rest of the form stays usable.

Add one bullet to the **Guidelines** panel: "Choose the applicable seasons. An active crop must have at least one active season."

### 4.2 Inactive mapped seasons (Edit only)

- Show the crop's mapped inactive seasons too (from the details response), merged with the active options in the API order.
- Show them checked, with an "Inactive" badge and muted style.
- The admin can **untick** them. Re-ticking is allowed only for seasons originally mapped to this crop (restoring them is not a new assignment).
- Inactive seasons that were never mapped don't appear: the options call returns active seasons only.

### 4.3 What to send

- **Create:** always send the selected `season_ids` (possibly empty).
- **Edit:** send `season_ids` **only when the selection differs from what was loaded** (compare as sets). If nothing changed, leave the key out, so unrelated edits are never blocked by season rules. When the changed selection is empty, use the form-data "clear" form from section 3.
- Keep the request shape for every other field exactly as it is today.

### 4.4 Client hints (backend is still authoritative)

- If **Active** is on and no **active** season is selected, show this inline hint under the field on submit and don't send the request: "An active crop must have at least one active season."
  - **Except** on Edit when the crop was already active with no seasons and the selection is unchanged (legacy crop). Then let it submit.
- Map any 422 for `season_ids` or `season_ids.N` to this field, and show the full backend message, including dependency-conflict messages that name the season and counts.
- On error, keep the admin's current selection; don't reset it.

---

## 5. Crops listing

1. **Seasons column** (after Category, or wherever it fits the current table best):
   - Small badges with the season names in API order. Inactive ones are muted with an "(inactive)" suffix or a tooltip.
   - No seasons: a muted "Not set" badge, so admins can spot crops that still need configuring.
   - On mobile/card layouts, show the same badges in the row details.
2. **Season filter:** a select next to the existing Category / Status filters with "All seasons" plus each season. Load all seasons for this filter, including inactive ones, if the Season Master API allows it without extra work; otherwise use the active options. Send it as `season_id`, keep it in the URL query like the other filters, reset pagination when it changes, and make sure it is cleared by the existing "Reset filters" action.
3. **Status toggle:** when activation fails with 422, show the backend message (from `season_ids`) in the existing error toast, revert the toggle, and, if the toast supports an action, offer an **Edit crop** link to the edit page. Deactivation is unchanged.

---

## 6. Crop details / view screen (only if it exists)

Add an "Applicable Seasons" row with the same badges as the listing, or "Not set".

---

## 7. Types and data layer

- Add `CropSeason` (`id`, `slug`, `name`, `is_active`, `icon`) and the `season_ids` + `seasons` fields to the existing admin crop types (list and details), matching the backend exactly.
- Add the `season_id` filter to the listing query params type and API function.
- Reuse or add the season options fetch in `src/lib/apis/admin/` and its server action in `src/actions/admin/`, following the existing pattern.
- Update the create/update payload builder for `season_ids`, including the "clear" and "omit" cases.

---

## 8. Tests and checks

If the repo has frontend tests for admin forms/lists, add tests for:
- the payload builder: create with seasons; edit unchanged (key omitted); edit changed; edit cleared (empty form-data value);
- the client hint: active and no active season blocks submit, except the unchanged legacy case;
- 422 mapping of `season_ids.N` to the field.

Run type-check, lint and the existing tests. Report any failures that existed before your change separately.

**Manual checks to list in your report:**
1. Create an active crop with no seasons → blocked; with one season → saved.
2. Create an inactive crop with no seasons → saved.
3. Edit a legacy active crop's name without touching seasons → saved.
4. Edit: add and remove seasons → saved; listing shows the new badges.
5. Edit: clear all seasons on an inactive crop → saved.
6. Remove Rabi from Wheat (it has 4 activity-template rows) → backend conflict message shown on the field.
7. Deactivate a crop with no seasons, then try to activate it from the listing toggle → toast shows the season message and the toggle reverts.
8. Season filter + search + category + status + pagination together.
9. Dark mode and mobile layout of the new field and column.

---

## 9. Deliverables

1. Step 0 findings and plan.
2. Changed and new files with a one-line purpose each.
3. Test, type-check and lint results.
4. Manual check results (section 8).
5. Any mismatch between the contract doc and this prompt, and how you resolved it.
