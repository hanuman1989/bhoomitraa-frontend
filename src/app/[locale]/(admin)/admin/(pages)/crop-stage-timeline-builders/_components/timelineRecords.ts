import type {
  StageTimeline,
  StageTimelineConfiguration,
  StageTimelinePayload,
  TimelineOption,
  TimelineState,
} from "@/types/admin/cropStageTimeline";
import type { ApiValidationErrors } from "@/types/api";

export type TimelineValues = StageTimelineConfiguration & {
  days_after_sowing_min: string;
  days_after_sowing_max: string;
};

export interface TimelineRecord {
  key: string;
  stageId: number;
  values: TimelineValues;
  saved?: { id: number; active: boolean; values: TimelineValues };
  errors?: ApiValidationErrors;
  failure?: string;
}

export const applicabilityFields = [
  ["variety_scope", "crop_variety_ids"],
  ["season_scope", "season_ids"],
  ["region_scope", "region_ids"],
] as const;

const sortedIds = (ids: number[]) => [...new Set(ids)].sort((a, b) => a - b);

export function defaultConfiguration(): StageTimelineConfiguration {
  return {
    variety_scope: "all",
    crop_variety_ids: [],
    season_scope: "all",
    season_ids: [],
    region_scope: "all",
    region_ids: [],
    knowledge_source_ids: [],
  };
}

export function configuration(
  values: StageTimelineConfiguration,
): StageTimelineConfiguration {
  const {
    variety_scope,
    crop_variety_ids,
    season_scope,
    season_ids,
    region_scope,
    region_ids,
    knowledge_source_ids,
  } = values;
  return {
    variety_scope,
    crop_variety_ids:
      variety_scope === "all" ? [] : sortedIds(crop_variety_ids),
    season_scope,
    season_ids: season_scope === "all" ? [] : sortedIds(season_ids),
    region_scope,
    region_ids: region_scope === "all" ? [] : sortedIds(region_ids),
    knowledge_source_ids: sortedIds(knowledge_source_ids),
  };
}

export function readPreference(key: string) {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!value || typeof value !== "object") return undefined;
    const fields = value as Record<string, unknown>;
    const validIds = (ids: unknown): ids is number[] =>
      Array.isArray(ids) &&
      ids.every(
        (id: unknown) =>
          typeof id === "number" && Number.isSafeInteger(id) && id > 0,
      );
    if (
      !applicabilityFields.every(
        ([scope, ids]) =>
          (fields[scope] === "all" || fields[scope] === "specific") &&
          validIds(fields[ids]),
      ) ||
      !validIds(fields.knowledge_source_ids)
    )
      return undefined;
    return configuration(value as StageTimelineConfiguration);
  } catch {
    return undefined;
  }
}

export function restoreConfiguration(
  saved: StageTimelineConfiguration | undefined,
  options: {
    varieties: TimelineOption[];
    cropSeasons: { id: number }[];
    sources: TimelineOption[];
    states: TimelineState[];
  },
) {
  const eligibleSeasonIds = options.cropSeasons.map(({ id }) => id);
  if (!eligibleSeasonIds.length) return null;

  const valid = configuration(saved ?? defaultConfiguration());
  const savedSeasonIds = valid.season_ids.filter((id) =>
    eligibleSeasonIds.includes(id),
  );
  valid.crop_variety_ids = valid.crop_variety_ids.filter((id) =>
    options.varieties.some((item) => item.id === id),
  );
  const districts = new Set(
    options.states.flatMap((state) =>
      state.districts
        .filter((district) => district.is_active)
        .map((district) => district.id),
    ),
  );
  valid.region_ids = valid.region_ids.filter((id) => districts.has(id));
  valid.knowledge_source_ids = valid.knowledge_source_ids.filter((id) =>
    options.sources.some((item) => item.id === id),
  );
  const otherScopesValid =
    (valid.variety_scope === "all" || valid.crop_variety_ids.length > 0) &&
    (valid.region_scope === "all" || valid.region_ids.length > 0);
  return {
    ...(otherScopesValid ? valid : defaultConfiguration()),
    season_scope: "specific" as const,
    season_ids: sortedIds(
      savedSeasonIds.length ? savedSeasonIds : eligibleSeasonIds,
    ),
  };
}

export function applicabilityKey(value: StageTimelineConfiguration) {
  return JSON.stringify(
    applicabilityFields.map(([scope, ids]) => [
      value[scope],
      value[scope] === "all" ? [] : sortedIds(value[ids]),
    ]),
  );
}

export function overlaps(
  a: StageTimelineConfiguration,
  b: StageTimelineConfiguration,
) {
  return applicabilityFields.every(
    ([scope, ids]) =>
      a[scope] === "all" ||
      b[scope] === "all" ||
      a[ids].some((id) => b[ids].includes(id)),
  );
}

export function hasMatch(
  records: TimelineRecord[],
  stageId: number,
  target: string,
) {
  return records.some(
    (record) =>
      record.stageId === stageId &&
      (applicabilityKey(record.values) === target ||
        (record.saved && applicabilityKey(record.saved.values) === target)),
  );
}

export function savedRecord(
  timeline: Omit<StageTimeline, "crop_id" | "crop_name" | "crop_stage_name">,
  key = `saved-${timeline.id}`,
): TimelineRecord {
  const values = {
    ...configuration(timeline),
    days_after_sowing_min: String(timeline.days_after_sowing_min),
    days_after_sowing_max: String(timeline.days_after_sowing_max),
  };
  return {
    key,
    stageId: timeline.crop_stage_id,
    values,
    saved: { id: timeline.id, active: timeline.is_active, values },
  };
}

export function newRecord(
  key: string,
  stageId: number,
  defaults: StageTimelineConfiguration,
  timing?: TimelineValues,
): TimelineRecord {
  return {
    key,
    stageId,
    values: {
      ...configuration(defaults),
      days_after_sowing_min: timing?.days_after_sowing_min ?? "",
      days_after_sowing_max: timing?.days_after_sowing_max ?? "",
    },
  };
}

export function hasChanges(record: TimelineRecord) {
  if (!record.saved) return true;
  const saved = record.saved.values;
  const values = record.values;
  return (
    values.days_after_sowing_min !== saved.days_after_sowing_min ||
    values.days_after_sowing_max !== saved.days_after_sowing_max ||
    applicabilityKey(values) !== applicabilityKey(saved) ||
    values.knowledge_source_ids.join(",") !==
      saved.knowledge_source_ids.join(",")
  );
}

export function validDay(value: string) {
  return /^\d+$/.test(value) && Number(value) <= 4294967295;
}

export function timelinePayload(record: TimelineRecord): StageTimelinePayload {
  return {
    ...configuration(record.values),
    crop_stage_id: record.stageId,
    days_after_sowing_min: Number(record.values.days_after_sowing_min),
    days_after_sowing_max: Number(record.values.days_after_sowing_max),
  };
}
