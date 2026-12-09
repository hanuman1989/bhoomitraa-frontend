import type { PaginatedResponse } from "@/types/api";
import type {
  ApplicabilityScope,
  TemplateNamedRelation,
  TemplateSeasonRelation,
} from "@/types/admin/cropActivityTemplate";
import type { Region } from "@/types/admin/region";
import type { FertilizerNutrientOptions } from "@/types/admin/fertilizer";

export interface RecommendationOption {
  value: string;
  label: string;
}
export interface RecommendationSoilTestStandard {
  code: string;
  label: string;
  nutrient_code: string | null;
  compatible_nutrient_codes: string[];
  parameter_code: string;
  measurement_unit: string;
  reporting_basis: string;
  test_method: string | null;
  reference: string | null;
  is_verified: boolean;
  is_available: boolean;
  unavailable_reason: string | null;
  applicability: {
    crop_ids?: number[];
    crop_variety_ids?: number[];
    season_ids?: number[];
    region_ids?: number[];
    irrigation_conditions?: string[];
  };
  soil_statuses: RecommendationOption[];
  unit_codes: string[];
  area_unit_codes: string[];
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
  soil_statuses_by_nutrient: Record<string, RecommendationOption[]>;
  soil_test_standards: RecommendationSoilTestStandard[];
  default_standard_code_by_nutrient: Record<string, string | null>;
  soil_test_standards_by_nutrient: Record<
    string,
    RecommendationSoilTestStandard[]
  >;
  soil_test_based_available: boolean;
  soil_test_based_unavailable_reason: string | null;
}
/** The existing product composition editor consumes /options, not /configuration. */
export type FertilizerRecommendationOptions = Omit<
  FertilizerRecommendationConfiguration,
  "nutrient_codes"
> &
  FertilizerNutrientOptions;
export interface RecommendationNutrientPayload {
  nutrient_code: string;
  soil_status: string;
  soil_test_standard_code: string | null;
  recommended_quantity: string;
  unit_code: string;
  area_unit_code: string;
}
export interface RecommendationNutrient extends RecommendationNutrientPayload {
  id: number;
  soil_test_standard_label: string | null;
  soil_test_standard_available: boolean;
  nutrient_label: string;
  soil_status_label: string;
  unit_label: string;
  area_unit_label: string;
  created_at: string | null;
  updated_at: string | null;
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
/** One editor row groups the API's individual soil-status records. */
export interface RecommendationNutrientFormRow {
  nutrient_code: string;
  soil_test_standard_code: string | null;
  quantities: Record<string, string>;
  unit_code: string;
  area_unit_code: string;
  /** Present only when saved statuses have different units; no conversion occurs. */
  status_units?: Record<string, { unit_code: string; area_unit_code: string }>;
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
