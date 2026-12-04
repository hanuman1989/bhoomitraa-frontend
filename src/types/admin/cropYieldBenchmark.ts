import type { PaginatedResponse } from "@/types/api";
import type { RegionScope } from "@/types/admin/cropStageTimeline";

export const yieldBenchmarkTypes = [
  "research_trial",
  "demonstration",
  "district_average",
  "state_average",
  "variety_potential",
] as const;
export type YieldBenchmarkType = (typeof yieldBenchmarkTypes)[number];
export interface CropYieldBenchmarkListItem {
  id: number;
  crop_id: number;
  crop_variety_id: number | null;
  season_id: number | null;
  region_scope: RegionScope;
  source_id: number;
  notes: string | null;
  is_active: boolean;
  crop_name: string | null;
  crop_color?: string | null;
  crop_variety_name: string | null;
  season_name: string | null;
  crop: Pick<
    import("@/types/admin/crop").Crop,
    "id" | "name" | "crop_color"
  > | null;
  crop_variety: { id: number; name: string | null } | null;
  season: { id: number; name: string | null } | null;
  source_title: string | null;
  knowledge_source: Pick<
    import("@/types/admin/knowledgeSource").KnowledgeSource,
    | "id"
    | "title"
    | "publisher"
    | "source_type"
    | "source_url"
    | "reference_identifier"
  > | null;
  created_at: string | null;
  updated_at: string | null;
  added_at: string | null;
  yield_min_kg_ha: string | null;
  yield_avg_kg_ha: string;
  yield_max_kg_ha: string | null;
  benchmark_type: YieldBenchmarkType;
  reference_year: number | null;
}
export interface CropYieldBenchmark extends CropYieldBenchmarkListItem {
  region_ids: number[];
  regions: (import("@/types/admin/cropStageTimeline").StageTimeline["regions"][number] & {
    is_active: boolean;
  })[];
}
export type CropYieldBenchmarkPayload = Pick<
  CropYieldBenchmark,
  | "crop_id"
  | "crop_variety_id"
  | "season_id"
  | "region_scope"
  | "region_ids"
  | "yield_min_kg_ha"
  | "yield_avg_kg_ha"
  | "yield_max_kg_ha"
  | "benchmark_type"
  | "source_id"
  | "reference_year"
  | "notes"
  | "is_active"
>;
export type CropYieldBenchmarkFormValues = {
  [K in keyof CropYieldBenchmarkPayload]: K extends "region_ids"
    ? number[]
    : K extends "is_active"
      ? boolean
      : K extends "region_scope"
        ? RegionScope
        : string;
};
export interface CropYieldBenchmarkFilters {
  keyword: string;
  crop_id: string;
  crop_variety_id: string;
  season_id: string;
  benchmark_type: YieldBenchmarkType | "";
  region_scope: RegionScope | "";
  is_active: "" | "0" | "1";
}
export type CropYieldBenchmarksResponse =
  PaginatedResponse<CropYieldBenchmarkListItem>;
