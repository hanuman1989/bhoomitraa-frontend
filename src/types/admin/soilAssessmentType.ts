import type {
  SoilAssessmentType,
  SoilAssessmentTranslation,
  SoilField,
} from "@/types/soilAssessment";
import type { PaginatedResponse } from "@/types/api";
export type { SoilAssessmentType } from "@/types/soilAssessment";
export interface SoilAssessmentTypeInput {
  assessment_type: SoilField;
  slug: string;
  sort_order: number;
  status: boolean;
  translations: Record<string, SoilAssessmentTranslation>;
}
export interface SoilAssessmentTypeFormValues {
  assessment_type: SoilField;
  slug: string;
  sort_order: string;
  status: boolean;
  translations: Record<
    string,
    { title: string; short_description: string; description: string }
  >;
  image: File[];
}
export type SoilAssessmentTypesResponse = PaginatedResponse<SoilAssessmentType>;
