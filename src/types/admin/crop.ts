import type { PaginatedResponse } from "@/types/api";
import type { SeasonIcon } from "@/types/season";

export interface CropTranslation {
  locale: string;
  name: string;
  description: string | null;
}

/** A season mapped to a crop, in Season Master order; inactive mapped seasons are included. */
export interface CropSeason {
  id: number;
  slug: string;
  name: string | null;
  is_active: boolean;
  icon: SeasonIcon | null;
}

export interface CropPayload {
  image?: null;
  category_id: number;
  slug: string;
  scientific_name: string | null;
  crop_code: string | null;
  crop_color?: string | null;
  is_active: boolean;
  is_recommendate: boolean;
  ai_diagnosis_enabled?: boolean;
  /** Omitted keeps the crop's seasons; an empty list clears them. */
  season_ids?: number[];
  translations: Record<string, { name: string; description: string | null }>;
}

export interface Crop {
  id: number;
  category_id: number;
  category_name: string | null;
  slug: string;
  scientific_name: string | null;
  crop_code: string | null;
  crop_color: string | null;
  image_url: string | null;
  name: string | null;
  is_active: boolean;
  is_recommendate: boolean;
  ai_diagnosis_enabled: boolean;
  season_ids: number[];
  seasons: CropSeason[];
  translations?: Record<string, CropTranslation>;
  created_at: string | null;
  updated_at: string | null;
  added_at: string | null;
}

export interface CropFormValues {
  image: File[];
  category_id: string;
  slug: string;
  scientific_name: string;
  crop_code: string;
  crop_color: string | null;
  is_active: boolean;
  is_recommendate: boolean;
  ai_diagnosis_enabled: boolean;
  season_ids: number[];
  translations: Record<string, { name: string; description: string }>;
}

export interface CropsFilterValues {
  keyword: string;
  category_id: string;
  season_id: string;
  status: "" | "1" | "0";
}

export type CropsListResponse = PaginatedResponse<Crop>;
