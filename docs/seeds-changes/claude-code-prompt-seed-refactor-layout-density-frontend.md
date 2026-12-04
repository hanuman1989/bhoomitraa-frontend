# Claude Code task (Frontend): Seed Management refactor + Field Layout seed density — Next.js

**Repo:** `bhoomitraa-frontend` (Next.js App Router, React, TypeScript, Tailwind; admin = TailAdmin, English UI; farmer portal = en/hi).
**Run after the backend task.** Use the routes and JSON from the backend final report as the only API contract.
**Supersedes:** the frontend parts of `claude-code-prompt-seed-management-refactoring.md`.
**References:** `seed-management-final-database-structure.md` (1 Dec 2026); the Field Layout frontend task (`claude-code-prompt-field-layout-frontend.md`); the design canvas "Field Layout & Spacing — Seed Density Configuration" (Step 2 screens for Continuous Rows, Random Distribution, Individual Plant Rows).

## 0. Goal

**Part A — Seed Management refactor.** Remove every screen, component, type, API call and menu entry for the dropped seed features (rates, regional rates, lots, prices, SKU/packaging, verification, setup wizard). Replace the seed setup wizard with one simple Create/Edit Seed form. Keep the crop wizard, Crop Details and everything else that shows seed data working with the new fields.

**Part B — Field Layout & Spacing seed density.** Show the new density keys in the admin Field Layout wizard (Step 2 + Review) with a backend-calculated "Calculation check", and let farmers set the farm-specific values (usable area %, per-position count, structure counts) in the Field Layout Smart Action.

**Not in this task:** Seed Calculator, Choose Seed and Seed Record screens. Their Smart Actions stay "under progress" exactly as today.

**The most important rule: no existing feature may break.** Dashboard, Farm Manager, Crop Manager, Add/Edit Crop, Crop Timeline (dialog and page), all built Smart Actions (Crop Details, Sowing / Planting Method, Field Layout & Spacing, Soil Assessment, Soil Test, report extraction), Irrigation Manager and all admin masters must keep working.

## 1. Ground rules

1. **Read first:** `AGENTS.md`, `SMART_ACTIONS.md`, the backend final report, the Field Layout frontend task.
2. **Inspect before changing.** Never assume file, route, component or type names. Use the real ones and say where they differ from this prompt.
3. **Follow existing patterns:** admin TailAdmin page/form components, API clients under `src/lib/apis/...`, server actions under `src/actions/...`, react-hook-form where forms already use it, message namespaces, shared Smart Action components and adapters (`smartActionDialogs.ts`).
4. **Backend owns calculations and labels.** The UI renders returned values; it never calculates densities, counts or kg itself.
5. **Remove shared code only when nothing else uses it.** Check every import before deleting.
6. Accessible controls (`<label>`, real buttons), loading / empty / error states, responsive layouts.
7. **Do not commit.**

## 2. Step 0 — investigate and post a plan (no code yet)

Report:
1. Every page, component, hook, type, API method, server action, validation schema, filter, table column, constant, translation key and navigation entry that uses removed seed tables/fields (§3.1), with paths.
2. Every **other** feature that displays or edits seed data — Add/Edit Crop wizard seed & sowing step, drafts, Crop Details Smart Action, crop list/detail, dashboard panels, knowledge-source pages — and how each will be updated.
3. Admin Field Layout wizard Step 2 / Review components, the SVG preview, and the farmer Field Layout Smart Action components and types.
4. Compare current API usage with the backend report: removed routes, changed payloads.

**The plan must list:** files to delete / change / add, menu changes, risks to existing features and how each is handled, open questions. **Wait for my OK.**

## 3. Part A — Seed Management

### 3.1 Remove completely
Pages, components, types and API methods for: Seed Rates, Regional Seed Rates, Seed Lots / batches / certification, Seed Prices / regional prices, SKU and packaging fields, verification status and actions, publication requests, the multi-step seed setup wizard, knowledge-source links on seeds. Remove their menu entries under **Seeds Manager** (keep the Seeds list itself). Remove their translation keys.

### 3.2 Admin Seeds list
Columns: primary image, name (current admin locale + other locale small), crop · variety, material type, brand / producer, 1,000-unit weight (or "—"), status, sort order, updated, actions (view, edit, delete). Search, filters (crop, variety, material type, status), server pagination. No stats cards.

### 3.3 Admin Create / Edit Seed — one page, five sections (TailAdmin cards, no stepper)

1. **Basic Information:**
   - Crop *
   - Crop Variety (filtered by crop; "Any variety")
   - Slug *
   - Producer Name
   - Brand Name
   - Material Type * (registry select, grouped Seeds / Plants / Planting pieces / Other)
   - Treatment Status
   - Default Unit * (options limited to the material's quantity basis)
   - Sort Order
2. **Seed Properties:**
   - **Weight of 1,000 units (g)**, shown only for weight-based materials, with help text: "Weight of 1,000 seeds or pieces. Leave empty if not verified."
   - **Viability reference %**, labelled from the registry (Germination / Sprouting / Survival %).
3. **Translations:** stacked language cards (English, Hindi, plus other configured locales) with Name * and Description, as in the other masters.
4. **Seed Images:** upload, preview, remove, reorder (existing image component).
5. **Publication:** Active / Inactive toggle.

Changing the material type clears fields that no longer apply (e.g. weight for a count material) after a small inline notice. One Save; field-keyed server errors shown under fields. View page shows the same sections read-only.

### 3.4 Keep working (update, don't remove)
- **Add / Edit Crop wizard — seed & sowing step:** seed source, seed select (catalogue only), quantity + unit, notes. Remove lot fields and the seed-rate recommendation block. Keep the step layout, numbering and draft behaviour unchanged. Old drafts with lot/rate keys must still open.
- **Crop Details Smart Action and crop detail / list:** show seed name, source, actual quantity + unit, notes; no lot, rate or price.
- Any other place found in Step 0: show "Not available" instead of removed data.

## 4. Part B — Field Layout & Spacing seed density

### 4.1 Admin Field Layout wizard — Step 2 Layout Configuration
Keep the existing Layout Configuration card (inputs, SVG preview, Configuration Summary) and the Reference Note card. Add **one new card between them** (as in the design canvas):

**Seed Density** — chips "New" and "Optional"; status chip "Seed Calculator: Ready" (green) / "Not available" (amber).
- Shows only the density key(s) the backend registry returns for the selected layout type:
  - random distribution → units per m²
  - continuous rows → units per metre
  - position layouts → units per position
  - pole → plants per support
  - containers → plants per container
  - channel / raft / tower / tray → units per site
- **Gap filling %** (optional, all layouts except custom).
- Labels come from the registry: if the layout has a sowing method, use its establishment-type label (e.g. "Seeds per hill", "Seedlings per position", "Pieces per position"); otherwise the generic label.
- Help text under each field, plus a short "How farmers' quantity is calculated" box (text from the backend).
- **Calculation check** panel (right column) shows the backend `preview` result: units per m², per acre, per hectare (gross), and for pole layouts supports + plants per acre. Call it debounced on input; show "—" until inputs are valid. Never calculate in the browser.
- For pole-based layouts, where plants per support is already a Step 2 field, show it in the Layout Configuration card and put only gap filling and the calculated density in the Seed Density card. Don't ask for it twice.
- The pole preview draws the plants-per-support count around each pole (2, 3 or 4+).
- Reference Note label becomes "Source for spacing and seed density"; placeholder asks for the source of both.

### 4.2 Admin Step 4 Review & Save
The Configuration Summary includes the density values (or "Not set") and the calculated density lines from the backend.

### 4.3 Farmer Field Layout & Spacing Smart Action
Use the `fields[]` metadata from the API:
- **Editable density** (units per position, plants per support, plants per container, units per site) — stepper input, prefilled from the master, with the establishment-type label.
- **Read-only density** (units per m², units per metre, gap filling) — shown as a value row "Seed density: 300 per m² (set by Bhoomitraa)" or "Not set".
- **Usable planting area %** — slider + number input (1–100, default 100), help: "Leave out paths, bunds and irrigation lines."
- **Structure counts** for bag / container / rack / channel / raft / tower / tray layouts — integer inputs ("How many grow bags?").
- The estimate area shows the backend `estimate_label` / planting-units label (e.g. "≈ 1,796 plants (449 supports × 4)") or its warning ("Seed density not set").
- Save, revision conflict, stale banner, read-only crop, usage and status behaviour stay exactly as today.

### 4.4 Types and messages
Update TypeScript types for seeds, registries, layout fields (scope, editable, label variants) and calculation results (version 2 fields). Add en/hi messages for every new farmer-facing label; admin stays English.

## 5. Checks

1. `tsc --noEmit`, lint and `next build` — all pass. Report real output.
2. Search the codebase for removed routes, types and field names (`seed_lot`, `seed_rate`, `seed_price`, `seeds_per_gram`, `sku`, `verification_status` on seeds, `planting_instructions`, …): none left at runtime.
3. Manual checks (list what you did):
   - Seeds list / create / edit / view / delete with images and both languages; material switch hides weight.
   - Seeds Manager menu shows no removed pages; no 404 links.
   - Add Crop and Edit Crop with catalogue seed, farm-saved seed and no seed; old draft opens.
   - Crop Details shows seed info.
   - Admin Field Layout Step 2 for continuous rows, random distribution, individual rows and pole-based: density fields, calculation check, review summary.
   - Farmer Field Layout: edit per-position, usable area, grow-bag count; save; reopen; stale banner unchanged.
   - Regression pass: dashboard, Farm Manager, Crop Timeline dialog and page, Sowing Method, Soil Assessment, Soil Test + extraction, Irrigation Manager, other admin masters.

## 6. Final report

1. Files deleted / changed / added.
2. Menu and route changes.
3. Screens updated, with short notes.
4. API calls removed / changed.
5. Features regression-checked and how.
6. Type-check, lint and build results (real output).
7. Open issues and follow-ups.

Clearly separate completed from pending work. Never claim a check passed unless it actually ran.
