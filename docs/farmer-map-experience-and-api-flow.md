# Farmer Map Experience and API Flow

This document explains the shared full-screen account map, the route and login flow around it, what each map layer displays, and the related API calls. Map and API behavior were checked against the current frontend and adjacent Laravel source. The map uses the existing Google Maps JavaScript API integration and account Server Actions.

## 1. Login and route flow

```text
/account/login
  └─ submit login form
       └─ Server Action → POST /account/login
            ├─ failure: show translated/API validation feedback
            └─ success: set web-user auth state
                 └─ replace route with /account/dashboard
                      └─ protected account layout / UserAuthBoundary
                           └─ AccountDashboardClient
                                └─ persistent AccountDashboardShell
                                     ├─ shared full-screen map
                                     ├─ account navigation/sidebar
                                     ├─ route panel or full-page content
                                     └─ floating map/actions controls
```

An already authenticated visit to `/account/login` is redirected server-side to `/account/dashboard`. The protected layout applies to account routes and hosts one persistent shell. The Dashboard, Farms, Crops, and Irrigation pages render as bottom-panel content above the same map instance. Some nested workflows use a full-page presentation that covers the map while open; the shared shell and map retain their state for the panel routes.

## 2. Map contents

| Layer | What appears | Data and interaction |
| --- | --- | --- |
| Basemap | Google Map in Satellite mode by default; Roadmap and Hybrid are available from the map controls. | Map view, type and selected farm can be restored across a locale change from a per-farmer session snapshot. |
| Farms | Saved farm Polygon/MultiPolygon boundaries, with holes supported. A farm with no usable boundary but valid saved coordinates appears as a location point. Active farms use the stable farm color palette; inactive farms are muted. Selected active farms have stronger fill/stroke. | Tap/click an active farm to select, focus and open its farm info card. Inactive farms remain visible but are not selectable for the normal farm popup. The Farms layer can be toggled in the map layer menu. |
| Crops | Active crop-cycle parcel boundaries/areas are drawn over farms using crop colors; crops with a usable anchor also have a crop pin. | Tap/click a crop parcel or pin to select and open crop details/actions. Crop geometry is separate from the parent farm boundary. Crop layer is currently rendered with the map data and does not have its own toggle in the layer menu. |
| Irrigation sources | Mapped water-source assets appear as type-specific pins (such as borewell, open well, canal, pond, tank, river, reservoir, rainwater collection, or other). | Selecting a pin opens an irrigation info card with details/edit/locate actions when the Irrigation Manager context is active. |
| Pipelines | Mapped pipelines appear as drawn LineStrings/routes. Assets without geometry are absent from the map, but remain in the list. | Click the route to select its corresponding asset and show details/actions. |
| Current location | A blue point at the device location after the farmer explicitly requests **My Location**. | One browser `getCurrentPosition()` call. It does not start background or continuous tracking and is not stored as a farm location. |
| Boundary draft | During farm boundary drawing, the unsaved line/shape and draft area label are shown. | Finish/confirm transfers the geometry into the farm wizard draft. It is not persisted to Laravel until the farm save. Drawing mode prevents ordinary map feature selection. |
| Irrigation location draft | While adding/editing an irrigation asset, a point or route draft is shown in the map editor. | Confirm copies the geometry to the form; the database is not changed until the user saves the asset. The saved version of that asset is hidden while its geometry is being edited. |

Map feature geometry uses GeoJSON coordinates in `[longitude, latitude]` order. Farm and crop boundaries use saved backend geometry; irrigation features are Point or LineString. A crop with no boundary can still be anchored from its backend coordinates. The current location marker is transient UI data.

## 3. Map controls and selection behavior

- **Zoom in/out:** Changes map zoom within the allowed range. **Fit All Farms** frames saved farm geography; **Fit Irrigation** frames currently shown irrigation features when the Irrigation Manager has published a model.
- **My Location:** Requests browser location only after a user action. Unsupported browser, denied permission, timeout, or unavailable location gets feedback.
- **Map type:** Cycles Roadmap → Satellite → Hybrid → Roadmap. Satellite is the default.
- **Layer toggles:** Farms, water sources and pipelines. Defaults are all visible. The farmer's layer preferences are stored in browser local storage per user ID; no asset data or coordinates are put there.
- **Selection:** Farm, crop and irrigation selection drives a map popup and/or route details panel. A popup close hides the popup while retaining the appropriate selection. Selecting another feature moves the active popup. Farm, crop and irrigation overlays are coordinated to avoid competing popups.
- **Locate a saved item:** Farm/crop/irrigation list or detail actions focus the map on that record. Fit/focus accounts for the sidebar and bottom panel so the target remains visible.
- **Initial framing:** After authentication, map SDK readiness and farm workspace loading, the map first fits usable saved farm boundaries/locations. If no farm has usable geography, it tries the farmer profile village/district/state through Google Geocoding. The geocoding request uses location names only (not residential address, profile IDs, email, or phone). If no usable profile location resolves, the configured India fallback view is used. A backend load error is kept distinct from a successful empty farm list.
- **Map lifecycle:** The map remains mounted through panel route changes, sidebar changes and resize. Locale transitions can remount the map; a one-shot session snapshot can restore its view, selected farm, map type and panel height. Profile/farm records and credentials are not persisted in that snapshot.

## 4. Route-specific map behavior

| Account route | Main content | Map data/behavior |
| --- | --- | --- |
| `/account/dashboard` | Dashboard summary and crop timeline content. | Shows the saved farm workspace, active crop geometries and account irrigation assets. Dashboard summary examples are static reference content; map features come from account APIs. |
| `/account/farms` | Farm Manager list, filters, details, create/edit wizard. | Uses all farms from the shared workspace rather than just the Farm Manager's current list page/search. Farm selection opens farm details. The list can display satellite thumbnails generated from saved boundary/location data; those thumbnails are separate from interactive map rendering. |
| `/account/crops` | Crop Manager, crop wizard/details/history. | Shows active crop boundaries and pins over the farm layer. Crop selection opens crop details; crop actions can open crop details, timeline, editing, farm context, or confirmed cancellation. During boundary allocation the map shows the parent farm and existing active crop areas as reference; editing applies only to the current crop draft. |
| `/account/irrigation` | Irrigation Manager list/map/combined view. | Shows the current filtered map FeatureCollection, independent of list pagination. Farms/sources/pipelines have layer toggles. Source/pipeline selection opens details; draw/edit location switches the dashboard map into a local point/route editor. |

Shared data loading continues across routes. On the Irrigation Manager route, its filtered irrigation model is published to the shared shell, so the visible irrigation features follow the page's current filters; on other routes the shell uses the unfiltered account irrigation map. Farms and active crop map data are loaded independently from the rendered page list.

## 5. API sequence and endpoint inventory

All API paths below are relative to the configured Laravel API base. Account calls are authenticated and owner-scoped by Laravel. The frontend path is Server Action → feature API client → `apiRequest()`; map components do not call Laravel directly.

### Login and account bootstrap

| Method and path | Trigger/use |
| --- | --- |
| `POST /account/login` | Submitted by the account login Server Action. On success the form sets auth state and navigates to `/account/dashboard`. |
| `GET /account/me` | Existing account session/current-user endpoint used by auth/session flows; the map receives the authenticated farmer profile from account auth state and does not issue its own profile lookup for map framing. |

### Shared map data

| Method and path | Trigger/use |
| --- | --- |
| `GET /account/farms?include_boundary=1&per_page=100&page={n}` | `getFarmWorkspace()` loads every page of the farmer's farm records and their saved boundaries for the shared map. |
| `GET /account/farms/summary` | Loads farm summary alongside the shared workspace. Area-unit preference refresh can request a fresh summary. |
| `GET /account/farm-crops/map` | Loads active crop-cycle geometry and display fields for crop polygons/pins. The current client requests `status=active`. |
| `GET /account/irrigation-assets/map` | Loads account irrigation assets with geometry as a FeatureCollection. The dashboard uses an unfiltered collection outside Irrigation Manager. |

There is no separate `farms/map` endpoint in this flow: farm boundaries come from the paginated farm list with `include_boundary=1`. The profile used for fallback framing is already present in authenticated account state.

### Feature selection, editing and map tools

| Method and path | Trigger/use |
| --- | --- |
| `GET /account/farms/{id}` | Farm details popup/dialog reads the selected farm and its detail/crop summary. |
| `GET /account/farm-crops/{id}` | Crop detail popup/dialog loads selected cycle detail. |
| `GET /account/farms/{farmId}/crop-boundaries?exclude_crop_id={id?}` | Crop boundary wizard checks parent farm geometry and active crop occupancy/remaining area. |
| `GET /account/irrigation-assets/{id}` | Irrigation popup loads full details for the selected map feature. |
| `GET /account/irrigation-assets/options` | Loads translated type/status/ownership/water availability options for source/pipeline details and edit forms. |
| `POST /account/farms` | Saves the confirmed farm wizard draft, including optional boundary, with an idempotency key. |
| `PATCH /account/farms/{id}` | Saves farm basic information. |
| `PATCH /account/farms/{id}/boundary` | Saves or clears a farm's saved boundary/location data. |
| `PATCH /account/farms/{id}/status` | Activates/deactivates a farm. |
| `POST /account/farm-crops` | Creates a crop-cycle draft from the map-linked crop wizard. |
| `PUT /account/farm-crops/{id}/step-1`, `PUT /account/farm-crops/{id}/step-2` | Saves selection and crop boundary/area draft steps. |
| `POST /account/farm-crops/{id}/finalize` | Finalizes/activates the crop cycle and geometry. |
| `POST /account/irrigation-assets` | Saves a source Point or pipeline LineString draft from the Irrigation form. |
| `PATCH /account/irrigation-assets/{id}` | Saves edits, including geometry changes and status changes. |
| `DELETE /account/irrigation-assets/{id}` | Confirmed soft delete of the irrigation asset. |

The Google Maps JavaScript API is a separate browser map service integration. Geocoding may be requested for profile-location fallback; map tiles/base imagery are rendered by Google. A user's My Location action uses the browser Geolocation API and does not call a Laravel location endpoint.

## 6. Backend-owned scope and API boundaries

- Laravel owns the records, authorization and geometry validation. Farm/crop/irrigation IDs must be scoped to the authenticated farmer.
- Farm boundary drawing and irrigation geometry editing are local drafts until the related save endpoint succeeds.
- Farm satellite thumbnails use saved farm information through the existing server-side/static-map helper flow; they are not extra interactive map layers.
- The map does not imply farm-to-irrigation links: irrigation assets are currently account-wide and independent of farms.
- If a map data request fails, keep its loading/error state separate from other layers so, for example, an irrigation map failure does not erase a successfully loaded farm layer.

## Source references checked

- Frontend: `LoginForm.tsx`, protected account layout, `AccountDashboardClient.tsx`, `AccountDashboardShell.tsx`, `DashboardMap.tsx`, map/FAB helpers, farm/crop/irrigation Server Actions and feature API clients.
- Laravel: `routes/api.php` account login, farms, crop map/boundaries, and irrigation assets route groups; related controllers/resources/services for those map resources.
- This is source-contract verification. No live production map/API session or Google Maps visual/device acceptance pass was run for this document.
