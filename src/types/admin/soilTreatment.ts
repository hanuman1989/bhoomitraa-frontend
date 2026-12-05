import type { ApiValidationErrors, PaginatedResponse } from "@/types/api";
import type { SoilProblemVerification } from "./soilProblem";

export type SoilTreatmentStep = 1 | 2 | 3 | 4 | 5;
export interface TreatmentOption<T = string> {
  value: T;
  label: string;
}
export interface SoilTreatmentConfiguration {
  treatment_types: TreatmentOption[];
  application_timings: (TreatmentOption & { requires_days: boolean })[];
  verification_statuses: TreatmentOption<SoilProblemVerification>[];
  setup_statuses: TreatmentOption[];
  recommendation_types: TreatmentOption[];
  evidence_statuses: TreatmentOption[];
  active_statuses: TreatmentOption<boolean>[];
  languages: (TreatmentOption & { required: boolean })[];
  default_locale: string;
  can_verify: boolean;
  applicability_fields: unknown[];
  applicability_operators: unknown[];
  applicability_enabled: boolean;
  applicability_notice: string;
  images: {
    max_files: number;
    max_kb: number;
    max_pixels: number;
    extensions: string[];
  };
  selection_endpoints: { soil_problems: string; fertilizers: string };
}
export interface SoilTreatmentTranslation {
  name: string;
  short_description: string | null;
  description: string;
  benefits: string | null;
  application_guidance: string | null;
  precautions: string | null;
  expected_improvement: string | null;
}
export interface SoilTreatmentImage {
  id: number;
  image_url: string;
  sort_order: number;
  is_primary: boolean;
}
export interface TreatmentProblemReference {
  id: number;
  name: string | null;
  name_en: string | null;
  name_hi: string | null;
  image_url: string | null;
  problem_type: string;
  verification_status: SoilProblemVerification;
  is_active: boolean;
  is_eligible: boolean;
}
export interface TreatmentFertilizer {
  id: number;
  name: string | null;
  name_en: string | null;
  name_hi: string | null;
  fertilizer_type: string;
  is_active: boolean;
  verification_status: SoilProblemVerification;
  setup_status: "draft" | "completed";
  image_url: string | null;
  is_eligible: boolean;
}
export interface TreatmentMappingInput {
  soil_problem_id: number;
  recommendation_type: string;
  allowed_evidence: string[];
  applicability_conditions?: Record<string, unknown> | unknown[] | null;
  sort_order: number;
  verification_status: SoilProblemVerification;
  is_active: boolean;
}
export interface TreatmentMapping extends TreatmentMappingInput {
  id?: number;
  soil_problem: TreatmentProblemReference | null;
  recommendation_type_label: string;
  allowed_evidence_labels: string[];
  applicability_label: string | null;
  verification_status_label: string;
  publication_eligible: boolean;
}
export interface SoilTreatmentListItem {
  id: number;
  slug: string;
  name: string;
  name_en: string | null;
  name_hi: string | null;
  primary_image_url: string | null;
  treatment_type: string;
  treatment_type_label: string;
  application_timing: string;
  application_timing_label: string;
  application_days: number | null;
  formatted_timing_label: string;
  requires_soil_test: boolean;
  requires_expert_review: boolean;
  verification_status: SoilProblemVerification;
  verification_status_label: string;
  is_active: boolean;
  is_active_label: string;
  requested_is_active: boolean;
  setup_status: "draft" | "completed";
  setup_status_label: string;
  completed_step: number;
  next_step: SoilTreatmentStep | null;
  sort_order: number;
  expected_updated_at: string;
  created_at: string;
  updated_at: string;
}
export interface SoilTreatment extends SoilTreatmentListItem {
  validation_issues: ApiValidationErrors;
  can_finalize: boolean;
  translations: Record<string, SoilTreatmentTranslation>;
  images: SoilTreatmentImage[];
  image_count: number;
  primary_image: SoilTreatmentImage | null;
  problem_mappings: TreatmentMapping[];
  fertilizers: TreatmentFertilizer[];
}
export interface TreatmentBasicInput {
  slug: string;
  treatment_type: string;
  application_timing: string;
  application_days: number | null;
  requires_soil_test: boolean;
  requires_expert_review: boolean;
  sort_order: number;
  verification_status: SoilProblemVerification;
  requested_is_active: boolean;
}
export interface TreatmentImageInput {
  retain_image_ids: number[];
  remove_image_ids: number[];
  image_order: string[];
}
export interface TreatmentRelationsInput {
  problem_mappings: TreatmentMappingInput[];
  fertilizer_ids: number[];
}
export interface SoilTreatmentFilters {
  search: string;
  treatment_type: string;
  application_timing: string;
  verification_status: string;
  setup_status: string;
  is_active: "" | "0" | "1";
}
export interface SoilTreatmentStatistics {
  total: number;
  verified: number;
  pending: number;
  rejected: number;
  outdated: number;
  draft: number;
  completed: number;
  active: number;
}
export type SoilTreatmentsResponse = PaginatedResponse<SoilTreatmentListItem>;
