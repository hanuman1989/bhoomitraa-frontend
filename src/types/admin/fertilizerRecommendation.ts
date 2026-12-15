import type { PaginatedResponse } from "@/types/api";
import type {
  ApplicabilityScope,
  TemplateNamedRelation,
  TemplateSeasonRelation,
} from "@/types/admin/cropActivityTemplate";
import type { Region } from "@/types/admin/region";
import type { FertilizerNutrientOptions } from "@/types/admin/fertilizer";
import type {
  SoilTestLevel,
  SoilTestLight,
  SoilTestStatusName,
} from "@/types/admin/soilTestStandard";

export interface RecommendationOption {
  value: string;
  label: string;
}
/** A nutrient's soil-test levels, from its linked All India standard. */
export interface NutrientSoilTest {
  available: boolean;
  standard: {
    code: string;
    parameter_label: string;
    method_label: string | null;
    unit_label: string;
  } | null;
  /** In the standard's order; empty when not available. */
  levels: SoilTestLevel[];
  /** Why it is not available, e.g. "The Zn standard is not active." */
  reason: string | null;
}
export interface FertilizerRecommendationConfiguration {
  coverage_options: RecommendationOption[];
  variety_scopes: RecommendationOption[];
  season_scopes: RecommendationOption[];
  region_scopes: RecommendationOption[];
  irrigation_conditions: RecommendationOption[];
  nutrient_codes: RecommendationOption[];
  unit_codes: RecommendationOption[];
  area_unit_codes: RecommendationOption[];
  /** Per nutrient code: its linked standard and soil-test levels. */
  resolved_standard_by_nutrient: Record<
    string,
    { nutrient_code: string; soil_test: NutrientSoilTest }
  >;
}
/** The existing product composition editor consumes /options, not /configuration. */
export type FertilizerRecommendationOptions = Omit<
  FertilizerRecommendationConfiguration,
  "nutrient_codes"
> &
  FertilizerNutrientOptions;
/** One row sent on save; Laravel fills in the soil-test standard code. */
export interface RecommendationNutrientPayload {
  nutrient_code: string;
  soil_status: string;
  recommended_quantity: string;
  unit_code: string;
  area_unit_code: string;
}
export interface RecommendationNutrient extends RecommendationNutrientPayload {
  id: number;
  soil_test_standard_code: string | null;
  soil_test_standard_label: string | null;
  soil_test_standard_available: boolean;
  nutrient_label: string;
  soil_status_label: string;
  unit_label: string;
  area_unit_label: string;
  status_name: SoilTestStatusName;
  light: SoilTestLight | null;
  /** A saved row whose level or standard can no longer be used; it is dropped on save. */
  stale: boolean;
  stale_message: string | null;
  created_at: string | null;
  updated_at: string | null;
}
export type StaleRow = RecommendationNutrient & {
  stale: true;
  stale_message: string;
};
/** One nutrient's saved rows for the edit form, with its current levels. */
export interface NutrientGroup {
  nutrient_code: string;
  nutrient_label: string;
  general: RecommendationNutrient | null;
  /** In the standard's level order; stale rows come last. */
  soil_test_rows: RecommendationNutrient[];
  levels: SoilTestLevel[];
  soil_test: NutrientSoilTest;
}
export interface FertilizerRecommendation {
  id: number;
  crop_id: number;
  crop_name: string | null;
  crop_color: string | null;
  crop_image_url: string | null;
  crop: {
    id: number;
    name: string | null;
    crop_color: string | null;
    image_url: string | null;
  } | null;
  variety_scope: ApplicabilityScope;
  crop_variety_ids: number[];
  varieties_count: number;
  varieties: (TemplateNamedRelation & { is_active: boolean })[];
  season_scope: ApplicabilityScope;
  season_ids: number[];
  seasons_count: number;
  seasons: (TemplateSeasonRelation & { is_active: boolean })[];
  region_scope: ApplicabilityScope;
  region_ids: number[];
  regions_count: number;
  regions: (Pick<
    Region,
    "id" | "name" | "parent_id" | "region_type" | "is_active"
  > & { state: (TemplateNamedRelation & { is_active: boolean }) | null })[];
  has_general: boolean;
  has_soil_test_based: boolean;
  irrigation_condition: string | null;
  irrigation_condition_label: string;
  is_verified: boolean;
  is_active: boolean;
  nutrients: RecommendationNutrient[];
  nutrient_groups: NutrientGroup[];
  nutrient_plan_summary: {
    nutrients_count: number;
    soil_statuses_count: number;
    records_count: number;
  };
  permissions: {
    can_manage: boolean;
    can_activate: boolean;
    can_verify: boolean;
  };
  created_at: string | null;
  updated_at: string | null;
}
export type FertilizerRecommendationListItem = FertilizerRecommendation;
export type FertilizerRecommendationPayload = Pick<
  FertilizerRecommendation,
  | "crop_id"
  | "variety_scope"
  | "crop_variety_ids"
  | "season_scope"
  | "season_ids"
  | "region_scope"
  | "region_ids"
  | "irrigation_condition"
  | "is_verified"
  | "is_active"
> & { nutrients: RecommendationNutrientPayload[] };
/** One editor row: a nutrient's General and level quantities, with one unit pair. */
export interface RecommendationNutrientFormRow {
  nutrient_code: string;
  /** By status code: "general" and the nutrient's levels. "" is not sent; "0" is. */
  quantities: Record<string, string>;
  unit_code: string;
  area_unit_code: string;
  /** Ticked once the admin re-checked quantities whose saved units differed. */
  units_checked: boolean;
}
export type FertilizerRecommendationFormValues = Omit<
  FertilizerRecommendationPayload,
  "crop_id" | "irrigation_condition" | "nutrients"
> & {
  crop_id: string;
  irrigation_condition: string;
  nutrients: RecommendationNutrientFormRow[];
};
export interface FertilizerRecommendationFilters {
  keyword: string;
  crop_id: string;
  coverage: string;
  irrigation_condition: string;
  is_verified: "" | "0" | "1";
  is_active: "" | "0" | "1";
}
export interface FertilizerRecommendationStatistics {
  total: number;
  verified: number;
  pending_verification: number;
  general_coverage: number;
  soil_test_based_coverage: number;
  active: number;
}
export type FertilizerRecommendationsResponse =
  PaginatedResponse<FertilizerRecommendation>;
