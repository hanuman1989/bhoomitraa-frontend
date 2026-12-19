import type { PaginatedResponse } from "@/types/api";

/** Mirrors the Laravel admin fertilizer recommendation API. */
export type RecommendationScope = "all" | "specific";
export type RecommendationAction =
  "verify" | "unverify" | "activate" | "deactivate" | "duplicate";
/** The level colour from the soil test standard; the only value mapped locally. */
export type RecommendationLight = string;

export interface NamedRecord {
  id: number;
  name: string | null;
}
export interface CodeLabel {
  code: string;
  label: string;
}

export interface RecommendationLevelOption {
  status_code: string;
  label: string;
  light: RecommendationLight;
  range_label: string;
}
/** A nutrient's usable All India soil test standard, or why there is none. */
export interface RecommendationSoilTest {
  available: boolean;
  standard: {
    code: string;
    parameter_label: string;
    method_label: string | null;
    unit_label: string;
  } | null;
  levels: RecommendationLevelOption[];
  reason: string | null;
}
export interface RecommendationNutrientOption {
  code: string;
  label: string;
  group: string;
  group_label: string;
  soil_test: RecommendationSoilTest;
}
export interface FertilizerRecommendationOptions {
  crops: NamedRecord[];
  seasons: NamedRecord[];
  states: NamedRecord[];
  irrigation_conditions: CodeLabel[];
  knowledge_sources: { id: number; title: string }[];
  units: CodeLabel[];
  area_units: CodeLabel[];
  nutrients: RecommendationNutrientOption[];
}

export interface RecommendationSavedLevel {
  status_code: string;
  label: string;
  quantity: string | null;
  standard_code: string | null;
  /** No longer in the nutrient's current standard. */
  stale: boolean;
}
export interface RecommendationNutrient {
  nutrient_code: string;
  label: string;
  unit_code: string;
  unit_label: string;
  area_unit_code: string;
  area_unit_label: string;
  general_quantity: string | null;
  soil_test: Omit<RecommendationSoilTest, "levels">;
  levels: (RecommendationLevelOption & { quantity: string | null })[];
  saved_levels: RecommendationSavedLevel[];
  coverage: {
    label: string;
    general_plus: { filled: number; total: number } | null;
  };
}
export interface FertilizerRecommendation {
  id: number;
  crop: NamedRecord;
  variety_scope: RecommendationScope;
  varieties: NamedRecord[];
  season_scope: RecommendationScope;
  seasons: NamedRecord[];
  region_scope: RecommendationScope;
  regions: NamedRecord[];
  irrigation_condition: CodeLabel | null;
  knowledge_source: { id: number; title: string } | null;
  nutrients: RecommendationNutrient[];
  is_verified: boolean;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
  /** Only on the activate response: active recommendations that partly overlap. */
  warnings?: string[];
}

export interface FertilizerRecommendationListItem {
  id: number;
  crop: NamedRecord;
  applicability: {
    varieties: string;
    seasons: string;
    regions: string;
    irrigation: string;
  };
  nutrient_count: number;
  coverage: { label: string; with_levels: number; general_only: number };
  is_verified: boolean;
  is_active: boolean;
  updated_at: string | null;
}
export type FertilizerRecommendationsResponse =
  PaginatedResponse<FertilizerRecommendationListItem>;

/** URL filters; "" means not filtered. */
export interface FertilizerRecommendationFilters {
  crop_id: string;
  is_verified: "" | "1" | "0";
  is_active: "" | "1" | "0";
  coverage: "" | "general_only" | "with_levels";
}

export interface RecommendationNutrientPayload {
  nutrient_code: string;
  unit_code: string;
  area_unit_code: string;
  general_quantity: string;
  /** Only filled levels, by status code. */
  levels: Record<string, string>;
}
export interface FertilizerRecommendationPayload {
  crop_id: number;
  irrigation_condition: string | null;
  variety_scope: RecommendationScope;
  crop_variety_ids: number[];
  season_scope: RecommendationScope;
  season_ids: number[];
  region_scope: RecommendationScope;
  region_ids: number[];
  knowledge_source_id: number | null;
  nutrients: RecommendationNutrientPayload[];
}

export interface RecommendationNutrientValues {
  nutrient_code: string;
  general_quantity: string;
  levels: Record<string, string>;
  /** Saved rows the current standard no longer has; shown until removed. */
  stale: RecommendationSavedLevel[];
}
export interface FertilizerRecommendationFormValues {
  crop_id: string;
  irrigation_condition: string;
  variety_scope: RecommendationScope;
  crop_variety_ids: number[];
  season_scope: RecommendationScope;
  season_ids: number[];
  region_scope: RecommendationScope;
  region_ids: number[];
  knowledge_source_id: string;
  nutrients: RecommendationNutrientValues[];
}
