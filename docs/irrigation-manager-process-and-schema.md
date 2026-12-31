# Irrigation Manager Process Flow and Schema

This document describes the current Irrigation Manager in the frontend and its Laravel API/database implementation. The frontend uses the authenticated API; it does not connect directly to MySQL.

## Process flow

```text
Farmer account
  └─ Irrigation Manager
       ├─ Add water source (Point) ─┐
       ├─ Add pipeline (LineString) ├─ irrigation_assets
       ├─ View/filter/search/map ───┤
       ├─ Edit asset/status ─────────┤
       └─ Confirm delete → soft delete
```

### 1. Open Irrigation Manager

The page loads a paginated asset list, account-wide summary, option catalog, and mapped assets. The farmer can search and filter by asset type, subtype, and status, and switch between list/map/combined views. Summary values are not filtered by the current list filters; they include all non-deleted assets, including inactive assets.

Irrigation assets belong to the farmer account and are independent of farms and crop cycles in the current schema. A source or pipeline can be mapped on the shared dashboard map, but cannot currently be assigned to a specific farm through this feature.

### 2. Add a water source

1. Choose **Add Source**. The category is `source` and remains fixed for the new record.
2. Enter a required name, source type, and optional ownership, status, notes, and water availability.
3. For source types that support it (borewell, open well, pond, reservoir), optionally enter depth in metres.
4. Optionally pick a map location. The editor saves a GeoJSON `Point` with coordinates ordered `[longitude, latitude]`.
5. Save. Laravel sets `user_id` from the authenticated farmer, validates the effective record, stores geometry, and returns the resource. The client refreshes the list, summary, and map state.

### 3. Add a pipeline

1. Choose **Add Pipeline**. The category is `pipeline` and cannot be changed while editing.
2. Enter a required name and pipeline type; diameter, ownership, status, and notes are optional.
3. Either draw a route (`LineString`) on the map, in which case Laravel calculates and stores its length, or leave the route blank and enter a manual length. A route and a manual length cannot be saved together.
4. Save. The server validates the route/asset combination and calculates the mapped route length. Without geometry, the entered length may remain unknown/null.

When removing an existing route, the user can enter a manual length in the same save; otherwise Laravel clears the old calculated length. Map drawing is a local draft until Save succeeds.

### 4. Edit, status, and removal

- Selecting an asset shows its details and map location. Edit loads the saved resource; the asset category is locked. PATCH requests are partial: omitted fields keep their values and explicit `null` clears an optional value.
- Status can be set to `operational`, `needs_maintenance`, `out_of_service`, or `inactive`. Status is part of the asset row, not a separate status-history record.
- Delete always goes through the confirmation dialog. Laravel soft-deletes the row by setting `deleted_at`; it is excluded from ordinary list, map, and summary queries. The row is retained in the database. This operation does not delete or modify farms, crop cycles, or other assets.

## API flow

| Method and path | Purpose |
| --- | --- |
| `GET /account/irrigation-assets` | Filtered, paginated asset list |
| `GET /account/irrigation-assets/summary` | Unfiltered totals for non-deleted assets |
| `GET /account/irrigation-assets/map` | Matching mapped assets as a GeoJSON FeatureCollection; not paginated |
| `GET /account/irrigation-assets/options` | Localized type/status/ownership/availability options and source depth support |
| `POST /account/irrigation-assets` | Create source or pipeline |
| `GET /account/irrigation-assets/{id}` | Get one farmer-owned asset |
| `PATCH /account/irrigation-assets/{id}` | Partially update a farmer-owned asset |
| `DELETE /account/irrigation-assets/{id}` | Soft-delete a farmer-owned asset |

The frontend calls these through `src/actions/account/irrigation.ts` → `src/lib/apis/account/irrigation.ts` → `apiRequest()`. Laravel scopes each operation through the authenticated user's irrigation-assets relationship. Another farmer's ID is returned as not found.

## Table relationships

```mermaid
erDiagram
    USERS ||--o{ IRRIGATION_ASSETS : owns
```

There are no irrigation child tables or foreign keys to `farms`, `farm_crop_cycles`, or crop activities in the current implementation. This keeps asset ownership account-wide. Associating an asset with a farm, recording irrigation events/volumes, maintenance history, or audit history would require a separate backend feature and schema change; those relationships are not implied by the current UI.

## Current table structure

### `irrigation_assets`

| Column | Type | Null/default | Meaning |
| --- | --- | --- | --- |
| `id` | bigint primary key | required | Asset ID |
| `user_id` | FK → `users.id` | required, restrict on user delete | Owning farmer; set by Laravel, never accepted from the form |
| `name` | varchar(150) | required | Farmer-provided asset name |
| `asset_type` | varchar(20) | required | `source` or `pipeline` |
| `source_type` | varchar(30) | nullable | Source enum when `asset_type = source` |
| `pipeline_type` | varchar(30) | nullable | Pipeline enum when `asset_type = pipeline` |
| `geometry` | geometry | nullable | SRID 4326; Point for source, LineString for pipeline. SQLite tests store GeoJSON text. |
| `length_meters` | decimal(12,2) | nullable | Pipeline length; calculated from route or manually entered without route |
| `diameter_mm` | decimal(8,2) | nullable | Pipeline diameter |
| `depth_meters` | decimal(10,2) | nullable | Supported source depth |
| `water_availability` | varchar(20) | nullable | Source water availability classification |
| `ownership_type` | varchar(20) | nullable | `owned`, `shared`, `rented`, `public`, or `other` |
| `status` | varchar(30) | required, default `operational` | `operational`, `needs_maintenance`, `out_of_service`, or `inactive` |
| `notes` | text | nullable | Farmer notes |
| `created_at` | datetime(6) | required | Creation time |
| `updated_at` | datetime(6) | required | Last update time |
| `deleted_at` | datetime(6) | nullable | Soft-delete timestamp |

Indexes: `(user_id, deleted_at, asset_type)` and `(user_id, deleted_at, status)`. Database checks constrain type/status values, positive dimensions, source-vs-pipeline field combinations, and geometry SRID where supported. Request/service validation additionally enforces subtype rules, source depth support, geometry shape/topology, and route-versus-manual-length rules.

### Category-specific field rules

| Category | Required | Nullable/optional | Must be null |
| --- | --- | --- | --- |
| Source | `asset_type`, `source_type`, `name`, `status` | `geometry` Point, `depth_meters` when that source supports depth, `water_availability`, `ownership_type`, `notes` | `pipeline_type`, `length_meters`, `diameter_mm` |
| Pipeline | `asset_type`, `pipeline_type`, `name`, `status` | `geometry` LineString, `diameter_mm`, `ownership_type`, `notes`, and `length_meters` only without geometry | `source_type`, `depth_meters`, `water_availability` |

Allowed source types: `borewell`, `open_well`, `canal`, `pond`, `tank`, `river`, `reservoir`, `rainwater_collection`, `other`. Allowed pipeline types: `underground`, `surface`, `portable`, `other`. Laravel's `/options` response is the live source for translated labels and `supports_depth`; the frontend should not use a separately maintained label catalog.

## Integrity and extension notes

- Keep ownership checks in Laravel and derive the owner from the authenticated account. Never accept `user_id` from client input.
- Keep source and pipeline records in one table while their fields and behavior follow the existing category rules. Category is immutable on update.
- Treat point and route coordinates as `[longitude, latitude]`; keep geometry SRID 4326.
- A mapped pipeline's length is calculated by Laravel. Do not trust a client-computed map length as the persisted value.
- PATCH omission means “keep existing”; explicit null means “clear optional field.” Preserve this distinction in UI payload building.
- Delete is soft-delete. Do not hard-delete records or add cascading farm/crop behavior to this flow.
- If future requirements need asset-to-farm assignment, irrigation sessions (date, source, crop/field, duration/volume), repairs, or status history, define the owner scope, lifecycle, and foreign keys first; the current table has no columns for those concepts.

## Source references checked

- Frontend: Irrigation Manager route/components, `src/actions/account/irrigation.ts`, `src/lib/apis/account/irrigation.ts`, and `src/types/account/irrigation.ts`.
- Laravel: `routes/api.php`, `IrrigationAssetController`, `StoreIrrigationAssetRequest`, `UpdateIrrigationAssetRequest`, `IrrigationAssetService`, and `2026_11_25_164319_create_irrigation_assets_table.php`.
- Verification is from source and migration definitions in the adjacent backend checkout. No production database introspection or authenticated end-to-end request was run for this document.
