import type { PaginationMeta, PaginatedResponse } from "@/types/api";
import type { Region } from "@/types/admin/region";
import type {
  ApplicabilityScope,
  TemplateKnowledgeSourceRelation,
  TemplateNamedRelation,
  TemplateSeasonRelation,
  TemplateSelectionOption,
} from "@/types/admin/cropActivityTemplate";

export type RegionScope = "all" | "specific";
export interface StageTimelineListItem {
  id: number;
  crop_id: number | null;
  crop_name: string | null;
  crop_color?: string | null;
  crop_stage_id: number;
  crop_stage_name: string | null;
  variety_scope: ApplicabilityScope;
  crop_variety_ids: number[];
  varieties: TemplateNamedRelation[];
  season_scope: ApplicabilityScope;
  season_ids: number[];
  seasons: TemplateSeasonRelation[];
  days_after_sowing_min: number;
  days_after_sowing_max: number;
  knowledge_source_ids: number[];
  knowledge_sources: TemplateKnowledgeSourceRelation[];
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
  added_at: string | null;
}
export interface StageTimeline extends StageTimelineListItem {
  region_scope: RegionScope;
  region_ids: number[];
  regions: Pick<Region, "id" | "parent_id" | "name" | "region_type">[];
}
export interface StageTimelinePayload {
  crop_stage_id: number;
  variety_scope: ApplicabilityScope;
  crop_variety_ids: number[];
  season_scope: ApplicabilityScope;
  season_ids: number[];
  knowledge_source_ids: number[];
  days_after_sowing_min: number;
  days_after_sowing_max: number;
  region_scope: RegionScope;
  region_ids: number[];
}
export interface StageTimelineFormValues {
  crop_id: string;
  crop_stage_id: string;
  variety_scope: ApplicabilityScope;
  crop_variety_ids: number[];
  season_scope: ApplicabilityScope;
  season_ids: number[];
  knowledge_source_ids: number[];
  days_after_sowing_min: string;
  days_after_sowing_max: string;
  region_scope: RegionScope;
  region_ids: number[];
}
/** Chip labels for saved or query-selected multi-select values. */
export interface StageTimelineMultiSelections {
  varieties: TemplateSelectionOption[];
  seasons: TemplateSelectionOption[];
  knowledgeSources: TemplateSelectionOption[];
}
export interface StageTimelineFilters {
  keyword: string;
  crop_id: string;
  crop_stage_id: string;
  crop_variety_id: string;
  season_id: string;
  status: "" | "1" | "0";
}
export type TimelineRelationKind =
  | "crop"
  | "stage"
  | "variety"
  | "season"
  | "source"
  | "category"
  | "district"
  | "seed";
export interface TimelineOption {
  id: number;
  label: string;
  crop_color?: string | null;
  crop_id?: number;
  is_active: boolean;
  verified?: boolean;
  seed?: Pick<
    import("@/types/admin/seed").SeedListItem,
    | "id"
    | "name"
    | "material_type"
    | "is_active"
    | "crop_id"
    | "crop_name"
    | "crop_color"
    | "crop_variety_id"
    | "crop_variety_name"
    | "primary_image"
    | "default_unit_code"
  >;
}
export interface TimelineOptionPage {
  options: TimelineOption[];
  pagination: PaginationMeta;
}
export type TimelineChoices = Partial<
  Record<TimelineRelationKind, TimelineOptionPage>
>;
export type TimelineSelections = Partial<
  Record<TimelineRelationKind, TimelineOption>
>;
export interface TimelineDistrict {
  id: number;
  name: string;
  is_active: boolean;
}
export interface TimelineState extends TimelineDistrict {
  districts: TimelineDistrict[];
}
export type StageTimelinesResponse = PaginatedResponse<StageTimelineListItem>;

export type StageTimelineConfiguration = Omit<
  StageTimelinePayload,
  "crop_stage_id" | "days_after_sowing_min" | "days_after_sowing_max"
>;

export type BuilderStageTimeline = Omit<
  StageTimeline,
  "crop_id" | "crop_name" | "crop_color" | "crop_stage_name" | "regions"
> & {
  regions: (StageTimeline["regions"][number] & {
    is_active: boolean;
    state: Pick<Region, "id" | "name"> | null;
  })[];
};

export interface StageTimelineBuilderData {
  crop: { id: number; name: string | null; is_active: boolean };
  growth_stages: (Pick<
    import("@/types/admin/cropStage").CropStage,
    "id" | "crop_id" | "code" | "name" | "sequence" | "is_active"
  > & { timelines: BuilderStageTimeline[] })[];
}
