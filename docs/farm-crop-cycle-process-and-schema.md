# Farm, Crop Cycle, and Crop Timeline Flow

This document describes the current farmer flow in the frontend and the matching Laravel database structure. The frontend consumes Laravel APIs; it does not connect to MySQL directly.

## End-to-end process

```text
Farmer account
  └─ Farm (farms)
       └─ Crop cycle (farm_crop_cycles)
            ├─ Draft: crop, season, variety, sowing date
            ├─ Draft: boundary and cultivated area
            ├─ Finalize → active cycle
            └─ Generate timeline → farm_crop_activities
                 ├─ status and rescheduling
                 ├─ notes, expenses, labour, photos
                 └─ smart-action records and crop-specific data
```

### 1. Create and manage a farm

1. The farmer creates a farm from Farm Manager. The farm is owned by `farms.user_id`; farm details include its name, government-record area/unit, region, optional boundary and optional farm attributes.
2. The farm is available as the parent for crop cycles. In the farm view, the farmer can start planting with that farm preselected and review its active crop cycles.
3. Farm and crop boundary data are separate. A crop cycle may reuse the farm boundary or save its own parcel/area; Laravel validates containment and competing active allocations.

### 2. Create a crop cycle

The Add Crop wizard saves a `farm_crop_cycles` row as a resumable draft. It has three steps:

1. **Crop selection:** `farm_id`, `crop_id`, nullable `crop_variety_id`, `season_id`, and `sowing_date`.
2. **Boundary and area:** boundary source, optional crop MultiPolygon, area and unit, plus optional point/GPS accuracy fields.
3. **Review and finalize:** Laravel returns validation issues and maturity/harvest estimates. Finalize promotes the cycle to `active` and persists the completed wizard state.

Initial creation uses an idempotency key. Subsequent step saves use `revision` to protect against stale edits. Drafts can resume. Edits to an active cycle use `farm_crop_edit_drafts`; finalizing applies them, while discarding removes the pending edit only. Deleting an active crop cycle records it as cancelled; completed/cancelled cycles remain history.

### 3. Generate and use the crop timeline

1. When a new crop is finalized, the current frontend requests timeline generation. For an existing active cycle that has no timeline yet, Crop Manager offers **Generate Timeline**.
2. Laravel requires that the cycle belongs to the signed-in farmer, has `status = active`, has a sowing date, and has a resolvable district. It loads applicable crop activity templates for crop, variety, season, date, and district.
3. The generator writes one `farm_crop_activities` record per applicable template. It does not copy translated titles/instructions into each activity: the activity points to its template. Templates without a valid date window are skipped and counted; dates are not guessed.
4. The cycle stores `timeline_generated_at` and a `planning_snapshot.timeline` JSON object containing growth-stage day windows and the skipped count. A repeated generation request returns the existing timeline without duplicating activities.
5. Timeline reads group activities into before-sowing, growth-stage, and after-harvest sections. Farmers can complete/reopen activities, reschedule them, add notes, expenses, labour and photos, and save the available smart actions.
6. Changing the sowing date after generation shifts planned dates. Rescheduled current dates stay where the farmer put them while their planned dates shift. A one-time ready alert is tracked with `timeline_alert_seen_at`.

## API flow used by the frontend

| Step | Method and path | Purpose |
| --- | --- | --- |
| Farm | `POST /account/farms` | Create farm |
| Farm | `GET /account/farms`, `GET /account/farms/{id}` | List/details |
| Crop | `POST /account/farm-crops` | Create draft with selection |
| Crop | `PUT /account/farm-crops/{id}/step-1` | Save selection |
| Crop | `PUT /account/farm-crops/{id}/step-2` | Save boundary/area |
| Crop | `GET /account/farm-crops/{id}/review` | Review and validation |
| Crop | `POST /account/farm-crops/{id}/finalize` | Activate cycle |
| Timeline | `POST /account/farm-crops/{id}/timeline/generate` | Generate once |
| Timeline | `GET /account/farm-crops/{id}/timeline` | Read timeline |
| Timeline | `POST /account/farm-crops/{id}/timeline/alert-seen` | Dismiss ready alert |
| Activity | `PATCH /account/crop-activities/{id}/status`, `PATCH /account/crop-activities/{id}/schedule` | Update progress/dates |
| Activity | `POST /account/crop-activities/{id}/notes` | Add note |

These are authenticated account routes. Continue to call them through the frontend Server Action → feature client → `apiRequest()` flow.

## Table relationships

```mermaid
erDiagram
    USERS ||--o{ FARMS : owns
    FARMS ||--o{ FARM_CROP_CYCLES : contains
    CROPS ||--o{ FARM_CROP_CYCLES : selected
    CROP_VARIETIES o|--o{ FARM_CROP_CYCLES : selected
    SEASONS ||--o{ FARM_CROP_CYCLES : selected
    FARM_CROP_CYCLES ||--o| FARM_CROP_EDIT_DRAFTS : pending_edit
    FARM_CROP_CYCLES ||--o{ FARM_CROP_ACTIVITIES : generates
    CROP_ACTIVITY_TEMPLATES ||--o{ FARM_CROP_ACTIVITIES : defines
    FARM_CROP_ACTIVITIES ||--o{ FARM_CROP_ACTIVITY_NOTES : has
    USERS ||--o{ FARM_CROP_ACTIVITY_NOTES : writes
    FARM_CROP_ACTIVITIES ||--o{ FARM_CROP_ACTIVITY_SMART_ACTIONS : records_usage
    FARM_CROP_CYCLES ||--o{ FARM_CROP_EXPENSES : records
    FARM_CROP_ACTIVITIES o|--o{ FARM_CROP_EXPENSES : optionally_links
    FARM_CROP_EXPENSES ||--o{ FARM_CROP_EXPENSE_ATTACHMENTS : includes
    FARM_CROP_CYCLES ||--o{ FARM_CROP_LABOURS : records
    FARM_CROP_ACTIVITIES o|--o{ FARM_CROP_LABOURS : optionally_links
    LABOUR_CONTACTS o|--o{ FARM_CROP_LABOURS : assigned
    FARM_CROP_EXPENSES ||--o| FARM_CROP_LABOURS : payment_expense
    FARM_CROP_CYCLES ||--o{ FARM_CROP_PHOTOS : records
    FARM_CROP_ACTIVITIES o|--o{ FARM_CROP_PHOTOS : optionally_links
    FARM_CROP_CYCLES ||--o| FARM_CROP_LAYOUTS : saves
```

`o|` relationships are nullable foreign keys. Account-level ownership checks are enforced by Laravel queries and authorization, even where a child table does not repeat `user_id`.

## Table structures

Types below use Laravel migration terms (`foreignId`, `string`, `decimal`, `date`, `dateTime`, `json`, `geometry`). Primary keys are `id` unless otherwise stated. Standard timestamps are listed explicitly when the migration creates them. `cascade`, `restrict`, and `null` behavior match the foreign-key definitions.

### Farm and crop cycle core

| Table | Columns and constraints |
| --- | --- |
| `farms` | `id`; `user_id` FK → `users` (restrict); `name` string(150); `description` text nullable; `ownership_type` string(30) nullable; `area` decimal(12,3); `area_unit` string(20); `area_source` string(30), default `government_record`; `actual_area` decimal(12,3) nullable; `actual_area_unit` string(20) nullable; `actual_area_sqm` decimal(18,6) nullable; `region_id`, `state_id`, `district_id`, `tehsil_id` nullable FKs → `regions` (null on delete); `village` string(150) nullable; `address` string(500) nullable; `latitude`/`longitude` decimal(10,7) nullable; `boundary` nullable MultiPolygon; `boundary_source` string(20) nullable; `gps_accuracy_m` decimal(8,2) nullable; `khasra_number`, `khata_number`, `patwari_halka_number` string(100) nullable; `soil_type`, `land_type`, `farmland_type`, `irrigation_source` string(30) nullable; `water_availability` string(20) nullable; `notes` text nullable; `is_active` boolean default true; `creation_key` and `creation_payload_hash` string(64) nullable; `creation_expires_at` datetime nullable; `created_at`, `updated_at`. Index `(user_id,is_active)`; unique `(user_id,creation_key)`. |
| `farm_crop_cycles` | `id`; `farm_id` FK → `farms` (restrict); `crop_id` FK → `crops` (restrict); nullable `crop_variety_id` FK → `crop_varieties` (restrict); `season_id` FK → `seasons` (restrict); `sowing_date` date nullable; `sowing_method` string(40) nullable; `cultivated_area` decimal(18,8) nullable; `area_unit` string(20) nullable; `boundary` nullable MultiPolygon; `boundary_source` string(20) nullable; `latitude` decimal(10,7) nullable; `longitude` decimal(10,7) nullable; `gps_accuracy_m` decimal(8,2) nullable; `expected_harvest_date`, `expected_harvest_date_min`, `expected_harvest_date_max`, `actual_harvest_date` date nullable; `actual_yield` decimal(14,4) nullable; `yield_unit` string(20) nullable; `status` string(20), default `draft`; `completion_reason` string(50) nullable; `completed_at` datetime nullable; `completion_notes` text nullable; `completed_step` unsigned tinyint default 1; `wizard_progress` JSON; `revision` unsigned int default 1; `finalized_at`, `timeline_generated_at`, `timeline_alert_seen_at` datetime nullable; `planning_snapshot` JSON nullable; `created_by` FK → `users` (restrict); `creation_key`, `creation_payload_hash` string(64); `created_at`, `updated_at`. Unique `(created_by,creation_key)`; index `(farm_id,status)`. |
| `farm_crop_edit_drafts` | `id`; `farm_crop_cycle_id` unique FK → `farm_crop_cycles` (cascade); `draft_data` JSON; `wizard_progress` JSON; `base_revision`, `revision` unsigned int; `created_at`, `updated_at`. At most one pending edit per cycle. |
| `farm_crop_activities` | `id`; `farm_crop_cycle_id` FK → `farm_crop_cycles` (cascade); `crop_activity_template_id` FK → `crop_activity_templates` (restrict); `planned_start_date`, `planned_end_date`, `start_date`, `end_date` dates; `status` string(20), default `pending`; `started_at`, `completed_at` datetime nullable; `created_at`, `updated_at`. Unique `(farm_crop_cycle_id,crop_activity_template_id)`; indexes `(farm_crop_cycle_id,start_date)` and `(farm_crop_cycle_id,status)`. |

> The original cycle migration had seed fields, but a later migration drops them. They are not part of the current `farm_crop_cycles` schema. `planning_snapshot` can also contain other planning context; the timeline generator writes only its `timeline` key while preserving other keys.

### Timeline records

| Table | Columns and constraints |
| --- | --- |
| `farm_crop_activity_notes` | `id`; `farm_crop_activity_id` FK → `farm_crop_activities` (cascade); `user_id` FK → `users` (restrict); `note` text; `note_date` date; `created_at`, `updated_at`; index `(farm_crop_activity_id,note_date)`. |
| `farm_crop_activity_smart_actions` | `id`; `farm_crop_activity_id` FK → `farm_crop_activities` (cascade); `action` string(50); `used_at`, `created_at`, `updated_at`; unique `(farm_crop_activity_id,action)`. A row means the farmer saved/used the action, not merely opened it. |
| `farm_crop_expenses` | `id`; `farm_crop_cycle_id` FK → `farm_crop_cycles` (restrict); nullable `activity_id` FK → `farm_crop_activities` (restrict); `expense_category` string(50); `amount` decimal(12,2); `expense_date` date; `notes` text nullable; `created_at`, `updated_at`; indexes on cycle/date, activity, and cycle/category. |
| `farm_crop_expense_attachments` | `id`; `farm_crop_expense_id` FK → `farm_crop_expenses` (cascade); `image` string(500); `sort_order` unsigned smallint default 0; index `(farm_crop_expense_id,sort_order)`. |
| `farm_crop_labours` | `id`; `farm_crop_cycle_id` FK → `farm_crop_cycles` (restrict); nullable `activity_id` FK → `farm_crop_activities` (restrict); nullable `labour_contact_id` FK → `labour_contacts` (restrict); unique `farm_crop_expense_id` FK → `farm_crop_expenses` (restrict); `work_date` date; `notes` text nullable; `created_at`, `updated_at`; indexes on cycle/date, activity, and contact/date. Labour payment is represented by its linked expense. |
| `farm_crop_photos` | `id`; `farm_crop_cycle_id` FK → `farm_crop_cycles` (restrict); nullable `activity_id` FK → `farm_crop_activities` (restrict); `image` string(500); `photo_date` date; `notes` text nullable; `created_at`, `updated_at`; indexes on cycle/date and activity/date. |

### Related cycle-specific table

| Table | Columns and constraints |
| --- | --- |
| `farm_crop_layouts` | `id`; unique `farm_crop_cycle_id` FK → `farm_crop_cycles` (cascade); nullable indexed `crop_field_layout_id` FK → `crop_field_layouts` (restrict); `layout_type` string(50); `farming_type`, `growing_system` string(40) nullable; `configuration_version` unsigned smallint default 1; `configuration`, `calculation_result`, `context_snapshot` JSON; `notes` text nullable; `revision` unsigned int default 1; `created_at`, `updated_at`. One accepted saved field layout per cycle. |

Other crop-specific records (for example soil test/assessment, sowing method, fertilizer plan and yield estimate data) use their own feature tables and actions. They are not timeline activity rows by default; timeline activities expose links/smart actions that lead to those records. Catalogue/master tables such as `crops`, `crop_varieties`, `seasons`, and `crop_activity_templates` stay authoritative and are referenced by IDs.

## Important integrity rules

- Always scope farm/cycle/activity reads and writes to the authenticated farmer. IDs alone are not authorization.
- A cycle must point to a farm owned by that same farmer. Its crop parcel must satisfy the backend geometry/allocation rules.
- Only an active cycle with a sowing date and usable district context can generate a timeline.
- Timeline generation is transactional and idempotent. Keep the unique cycle/template constraint to prevent duplicate activities.
- Do not copy template labels into activity rows unless the backend explicitly changes its snapshot policy. Current activities reference templates; rendering resolves the template labels for the request locale.
- Completed and cancelled cycles are historical records. Avoid cascading deletion of their farmer-entered records unless a deliberately verified retention policy changes the current restrictive foreign keys.
- Date-only fields should remain dates; timestamps are server event times. Persist area with its unit and retain geometry separately from the farm's government-record area.

## Source references checked

- Frontend: `docs/farm-manager.md`, `docs/farmer-crop-manager-implementation.md`, `src/lib/apis/account/farms.ts`, `farm-crops.ts`, `farm-crop-timeline.ts`, and account types/actions/components.
- Laravel: `routes/api.php`, `FarmCropController`, `FarmCropTimelineController`, `FarmCropTimelineGenerator`, `FarmCropCycle`, and migrations creating farms, farm crop cycles, timeline fields, activities, notes, smart-action usage, expenses, attachments, labour, photos, and layouts.
- Verification is from source and migrations in the adjacent backend checkout; no live production DB schema or authenticated end-to-end request was run for this document.
