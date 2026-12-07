import type { PaginatedResponse } from "@/types/api";

export type SoilProblemType =
  | "physical"
  | "chemical"
  | "biological"
  | "nutrient"
  | "water"
  | "erosion"
  | "contamination";
export type SoilProblemPriority = "low" | "medium" | "high" | "critical";
export type SoilProblemVerification =
  "pending" | "verified" | "rejected" | "outdated";

export interface SoilProblemTranslation {
  name: string;
  short_description: string | null;
  description: string;
  possible_causes: string | null;
  crop_impact: string | null;
  identification_signs: string | null;
  confirmation_guidance: string | null;
}

export interface SoilProblemListItem {
  id: number;
  slug: string;
  name: string | null;
  name_en: string | null;
  name_hi: string | null;
  image: string | null;
  image_url: string | null;
  problem_type: SoilProblemType;
  problem_type_label: string;
  default_priority: SoilProblemPriority;
  default_priority_label: string;
  verification_status: SoilProblemVerification;
  verification_status_label: string;
  is_active: boolean;
  is_active_label: string;
  sort_order: number;
  translations: Record<string, Pick<SoilProblemTranslation, "name">>;
  created_at: string | null;
  updated_at: string | null;
}

export interface SoilProblem
  extends
    Omit<SoilProblemListItem, "translations">,
    Omit<SoilProblemTranslation, "name"> {
  translations: Record<string, SoilProblemTranslation>;
}

export interface SoilProblemInput {
  slug: string;
  problem_type: SoilProblemType;
  default_priority: SoilProblemPriority;
  sort_order: number;
  is_active: boolean;
  verification_status?: SoilProblemVerification;
  remove_image?: boolean;
  translations: Record<string, SoilProblemTranslation>;
}

export interface SoilProblemOption<T extends string | boolean = string> {
  value: T;
  label: string;
}

export interface SoilProblemConfiguration {
  problem_types: SoilProblemOption<SoilProblemType>[];
  default_priorities: SoilProblemOption<SoilProblemPriority>[];
  verification_statuses: SoilProblemOption<SoilProblemVerification>[];
  active_statuses: SoilProblemOption<boolean>[];
  languages: (SoilProblemOption & { required: boolean })[];
  default_locale: string;
  can_verify: boolean;
  image: {
    max_files: number;
    extensions: string[];
    max_kb: number;
    max_pixels: number;
  };
}

export interface SoilProblemFormValues {
  slug: string;
  problem_type: SoilProblemType | "";
  default_priority: SoilProblemPriority;
  sort_order: string;
  is_active: boolean;
  verification_status: SoilProblemVerification;
  image: File[];
  translations: Record<string, { [K in keyof SoilProblemTranslation]: string }>;
}

export interface SoilProblemFilters {
  search: string;
  problem_type: string;
  verification_status: string;
  is_active: "" | "0" | "1";
}

export type SoilProblemsResponse = PaginatedResponse<SoilProblemListItem>;
