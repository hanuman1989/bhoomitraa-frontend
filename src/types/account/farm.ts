import type { FarmGeometry } from "@/app/[locale]/(account)/account/(protected)/_components/dashboardTypes";
/** Open unit codes are supplied by the backend metadata, including legacy reads. */
export type AreaUnit = string;
export type OwnershipType = "owned" | "leased" | "shared" | "other";
export type Boundary = Extract<FarmGeometry, { type: "MultiPolygon" }>;
export interface BoundaryDraft {
  boundary: Boundary | null;
  boundary_source: "manual" | "gps" | null;
  gps_accuracy_m: number | null;
}
export interface FarmBasicPayload {
  name: string;
  description: string | null;
  ownership_type: OwnershipType | null;
  area: string;
  area_unit: AreaUnit;
  state_id: number;
  district_id: number;
  tehsil_id: number | null;
  village: string;
  address: string | null;
}
export interface Farm extends FarmBasicPayload {
  id: number;
  description: string | null;
  area_source: "government_record";
  area_sqm: string | null;
  actual_area: string | null;
  actual_area_unit: AreaUnit | "sqm" | null;
  actual_area_sqm: string | null;
  region_id: number | null;
  state?: { id: number; name: string | null } | null;
  district?: { id: number; name: string | null } | null;
  tehsil?: { id: number; name: string | null } | null;
  latitude: string | null;
  longitude: string | null;
  has_boundary: boolean;
  boundary?: Boundary | null;
  boundary_source: "manual" | "gps" | null;
  gps_accuracy_m: string | null;
  is_active: boolean;
  active_crop: null;
  created_at: string | null;
  updated_at: string | null;
  khasra_number?: string | null;
  khata_number?: string | null;
  patwari_halka_number?: string | null;
  soil_type?: string | null;
  land_type?: string | null;
  farmland_type?: string | null;
  water_availability?: string | null;
  irrigation_source?: string | null;
  notes?: string | null;
}
/** An area in the farmer's preferred unit (or as stored when it can't be converted). */
export interface FarmDetailsArea {
  value: string;
  unit: string;
  unit_label: string;
  label: string;
}
/** Display-ready labels the farm show endpoint adds for the Farm Details dialog. */
export interface FarmDetails {
  status_label: string;
  ownership_label: string | null;
  area: {
    recorded: FarmDetailsArea;
    actual: FarmDetailsArea | null;
    difference:
      | (FarmDetailsArea & {
          percent: string;
          percent_label: string;
          matches: boolean;
        })
      | null;
    /** "0.954 Acre" style labels, only between exactly convertible units. */
    equivalents: string[];
  };
  boundary: {
    method_label: string | null;
    corner_count: number | null;
    perimeter_label: string | null;
  };
  /** Active crops only, latest sowing first; completed and cancelled crops are not shown. */
  crops: {
    id: number;
    crop: string | null;
    variety: string | null;
    season: string | null;
    sowing_date_label: string | null;
    day_label: string | null;
    stage_label: string | null;
    has_timeline: boolean;
  }[];
  created_at_label: string | null;
  updated_at_label: string | null;
}
export interface FarmWithDetails extends Farm {
  details: FarmDetails;
}
export type FarmDetailsPayload = Pick<
  Farm,
  | "khasra_number"
  | "khata_number"
  | "patwari_halka_number"
  | "soil_type"
  | "land_type"
  | "farmland_type"
  | "water_availability"
  | "irrigation_source"
  | "notes"
>;
export interface FarmFilters {
  search?: string;
  status?: "all" | "active" | "inactive";
  page?: number;
  per_page?: number;
  include_boundary?: number;
}
export interface FarmSummary {
  total_farms: number;
  active_farms: number;
  inactive_farms: number;
  total_land_area: {
    value: string | null;
    unit: string;
    area_sqm: string | null;
    basis: "government_record";
    conversion_available: boolean;
    unresolved_farms_count: number;
    preference_resolution_required: boolean;
    breakdown: { value: string; unit: string; conversion_available: boolean }[];
  };
  total_land_area_sqm: string | null;
  area_totals: { value: string; unit: string; conversion_available: boolean }[];
  area_conversion_unavailable: boolean;
}
