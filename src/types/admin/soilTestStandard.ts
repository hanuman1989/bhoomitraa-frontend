import type { PaginatedResponse } from "@/types/api";

/** Mirrors docs/soil-test-standards/SOIL_TEST_STANDARDS.md. */
export type SoilTestLight = "red" | "amber" | "green" | "grey";
export type SoilTestRegionScope = "all" | "specific";
export type SoilTestMinOperator = ">" | ">=";
export type SoilTestMaxOperator = "<" | "<=";
export type SoilTestStatusFilter =
  "active" | "inactive" | "verified" | "unverified";
export type SoilTestStandardAction =
  "verify" | "unverify" | "activate" | "deactivate";

/** Status names come from Laravel in both interface languages. */
export type SoilTestStatusName = Record<string, string>;

/** One level of a standard, in its range order: what a recommendation gives a quantity for. */
export interface SoilTestLevel {
  status_code: string;
  name: SoilTestStatusName;
  light: SoilTestLight;
  /** "> 0.3 and ≤ 0.6", formatted by Laravel. */
  range_label: string;
}

/** The fertilizer recommendations whose soil-test rows use a standard's code. */
export interface StandardImpact {
  recommendations: number;
  active_recommendations: number;
  /** At most 20; `recommendations` is the full count. */
  items: {
    id: number;
    crop: string | null;
    nutrients: string[];
    is_active: boolean;
  }[];
  levels_in_use: string[];
}

/** A note from create or update that does not block saving. */
export type SoilTestStandardWarning = string;

export interface SoilTestStandardRange {
  id: number;
  status_code: string;
  status_name: SoilTestStatusName;
  min_value: string | null;
  min_operator: SoilTestMinOperator | null;
  max_value: string | null;
  max_operator: SoilTestMaxOperator | null;
  light_override: SoilTestLight | null;
  light: SoilTestLight;
  sort_order: number;
}

export interface SoilTestStandard {
  id: number;
  code: string;
  parameter_code: string;
  parameter_label: string;
  unit_code: string;
  unit_label: string;
  reporting_basis: string;
  reporting_basis_label: string;
  test_method: string | null;
  test_method_label: string | null;
  region_scope: SoilTestRegionScope;
  regions: { id: number; name: string }[];
  nutrient_codes: string[];
  ranges: SoilTestStandardRange[];
  knowledge_source: { id: number; title: string } | null;
  review_notes: string | null;
  is_verified: boolean;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
  /** Only on create and update responses. */
  warnings?: SoilTestStandardWarning[];
}

export type SoilTestStandardsResponse = PaginatedResponse<SoilTestStandard>;

export interface SoilTestOption {
  code: string;
  label: string;
}

export interface SoilTestParameterOption {
  code: string;
  label: string;
  units: SoilTestOption[];
  bases: SoilTestOption[];
  methods: string[];
  statuses: string[];
  nutrient_code: string | null;
}

export interface SoilTestStatusOption {
  code: string;
  name: SoilTestStatusName;
  light: SoilTestLight;
  order: number;
}

export interface SoilTestStandardOptions {
  parameters: SoilTestParameterOption[];
  methods: SoilTestOption[];
  statuses: SoilTestStatusOption[];
  lights: SoilTestLight[];
  region_scopes: SoilTestRegionScope[];
  states: { id: number; name: string }[];
  nutrients: SoilTestOption[];
  knowledge_sources: { id: number; title: string }[];
}

export interface SoilTestStandardRangePayload {
  status_code: string;
  min_value: number | null;
  min_operator: SoilTestMinOperator | null;
  max_value: number | null;
  max_operator: SoilTestMaxOperator | null;
  light_override: SoilTestLight | null;
}

/** The body of POST and PUT. `parameter_code` is left out on update. */
export interface SoilTestStandardPayload {
  parameter_code?: string;
  unit_code: string;
  reporting_basis: string;
  test_method: string | null;
  region_scope: SoilTestRegionScope;
  region_ids: number[];
  nutrient_codes: string[];
  knowledge_source_id: number | null;
  review_notes: string | null;
  ranges: SoilTestStandardRangePayload[];
}

/** List filters as they live in the URL query. */
export interface SoilTestStandardFilters {
  parameter_code: string;
  region_id: string;
  status: "" | SoilTestStatusFilter;
  search: string;
}

/** One classification range row while editing: inputs stay typed strings. */
export interface SoilTestRangeFormRow {
  status_code: string;
  min_operator: "" | SoilTestMinOperator;
  min_value: string;
  max_operator: "" | SoilTestMaxOperator;
  max_value: string;
  light_override: "" | SoilTestLight;
}

export interface SoilTestStandardFormValues {
  parameter_code: string;
  unit_code: string;
  reporting_basis: string;
  test_method: string;
  region_scope: SoilTestRegionScope;
  region_ids: number[];
  nutrient_codes: string[];
  knowledge_source: { id: number; title: string } | null;
  review_notes: string;
  ranges: SoilTestRangeFormRow[];
}
