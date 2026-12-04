/** Fixed question categories; options and translations are administrator-managed. */
export const soilAssessmentCategories = [
  "soil_texture",
  "soil_color",
  "water_behavior",
  "crop_performance",
  "soil_moisture",
  "soil_problems",
] as const;
export type SoilField = (typeof soilAssessmentCategories)[number];
export interface SoilAssessmentTranslation {
  title: string;
  short_description: string | null;
  description: string | null;
}
export interface SoilAssessmentType {
  id: number;
  assessment_type: SoilField;
  slug: string;
  title: string | null;
  short_description: string | null;
  description: string | null;
  image: string | null;
  image_url: string | null;
  sort_order: number;
  status: boolean;
  translations: Record<string, SoilAssessmentTranslation>;
  created_at: string | null;
  updated_at: string | null;
}
export type SoilConcurrency =
  | { expected_updated_at: string; revision?: number }
  | { revision: number; expected_updated_at?: string };
