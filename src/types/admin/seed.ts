import type { PaginatedResponse } from "@/types/api";
import type { ProductImage, ProductGalleryItem } from "@/types/admin/product";
export type MaterialType =
  | "seed"
  | "seedling"
  | "sapling"
  | "grafted_sapling"
  | "tissue_culture_plant"
  | "cutting"
  | "rooted_cutting"
  | "sucker"
  | "runner"
  | "slip"
  | "vine_cutting"
  | "tuber"
  | "bulb"
  | "corm"
  | "clove"
  | "rhizome"
  | "sett"
  | "spawn";
export type SeedUnitCode = "g" | "kg" | "quintal" | "count";
export type SeedImage = ProductImage;
export type SeedGalleryItem = ProductGalleryItem;
export interface SeedTranslation {
  name: string;
  description: string | null;
}
export interface SeedRegistryOption {
  value: string;
  label: string;
  labels: Record<string, string>;
}
export interface SeedMaterialOption extends SeedRegistryOption {
  quantity_basis: "weight" | "count";
  default_unit_code: SeedUnitCode;
  unit_codes: SeedUnitCode[];
  viability_label: string | null;
  establishment_types: string[];
}
export interface SeedOptions {
  material_types: SeedMaterialOption[];
  treatment_statuses: SeedRegistryOption[];
  seed_sources: SeedRegistryOption[];
  quantity_units: (SeedRegistryOption & {
    quantity_basis: "weight" | "count";
  })[];
  supported_locales: Record<string, string>;
  default_locale: string;
}
export interface SeedListItem {
  id: number;
  seed_id: number;
  crop_id: number;
  crop_variety_id: number | null;
  name: string | null;
  crop_name: string | null;
  crop_color?: string | null;
  crop_variety_name: string | null;
  slug: string;
  brand_name: string | null;
  producer_name: string | null;
  material_type: MaterialType;
  treatment_status: "treated" | "untreated" | "unknown" | null;
  default_unit_code: SeedUnitCode;
  thousand_unit_weight_g: string | null;
  germination_reference_pct: string | null;
  sort_order: number;
  is_active: boolean;
  material_type_label: string;
  treatment_status_label: string | null;
  default_unit_label: string;
  quantity_basis: "weight" | "count";
  viability_label: string | null;
  primary_image: SeedImage | null;
  created_at: string | null;
  updated_at: string | null;
}
export interface Seed extends SeedListItem {
  description: string | null;
  translations: Record<string, SeedTranslation>;
  images: SeedImage[];
}
export interface SeedInput {
  crop_id: number;
  crop_variety_id: number | null;
  slug: string;
  producer_name: string | null;
  brand_name: string | null;
  material_type: MaterialType;
  treatment_status: SeedListItem["treatment_status"];
  default_unit_code: SeedUnitCode;
  thousand_unit_weight_g: number | null;
  germination_reference_pct: number | null;
  sort_order: number;
  is_active: boolean;
  translations: Record<string, SeedTranslation>;
  retain_image_ids: number[];
  remove_image_ids: number[];
  image_order: string[];
  alt_texts: Record<string, string | null>;
}
export interface SeedFormValues {
  crop_id: string;
  crop_variety_id: string;
  slug: string;
  producer_name: string;
  brand_name: string;
  material_type: MaterialType;
  treatment_status: string;
  default_unit_code: SeedUnitCode;
  thousand_unit_weight_g: string;
  germination_reference_pct: string;
  sort_order: string;
  is_active: boolean;
  translations: Record<string, { name: string; description: string }>;
  gallery: SeedGalleryItem[];
}
export interface SeedFilters {
  keyword: string;
  crop_id: string;
  crop_variety_id: string;
  material_type: MaterialType | "";
  is_active: "" | "0" | "1";
}
export type SeedsResponse = PaginatedResponse<SeedListItem>;
