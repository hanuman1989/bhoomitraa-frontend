/** Pure form helpers: defaults, the payload, coverage, the reset check and API error paths. */
import type { ActionResult } from "@/types/api";
import type {
  FertilizerRecommendation,
  FertilizerRecommendationFormValues,
  FertilizerRecommendationOptions,
  FertilizerRecommendationPayload,
  NamedRecord,
  RecommendationLight,
  RecommendationNutrientOption,
  RecommendationNutrientValues,
} from "@/types/admin/fertilizerRecommendation";

/** The only local mapping: a level's `light` to its dot colour. */
const LIGHT_DOT: Record<string, string> = {
  red: "bg-error-500",
  amber: "bg-warning-500",
  green: "bg-success-500",
};
export const lightDot = (light: RecommendationLight) =>
  LIGHT_DOT[light] ?? "bg-gray-400 dark:bg-gray-500";

/** A quantity the API accepts: up to 10 digits and 4 decimals, never negative. */
export const isQuantity = (value: string) =>
  /^\d{1,10}(\.\d{1,4})?$/.test(value.trim());
export const isBlank = (value: string | undefined) => !value?.trim();

/** "kg/ha", from the option labels. */
export function unitSuffix(options: FertilizerRecommendationOptions) {
  return `${options.units[0]?.label ?? ""}/${options.area_units[0]?.label ?? ""}`;
}

/** The selectable records plus the saved ones, which may no longer be active. */
export function withSaved(list: NamedRecord[], saved: NamedRecord[] = []) {
  return [
    ...list,
    ...saved.filter((item) => !list.some((x) => x.id === item.id)),
  ];
}

export const newNutrient = (code: string): RecommendationNutrientValues => ({
  nutrient_code: code,
  general_quantity: "",
  levels: {},
  stale: [],
});

export function formDefaults(
  record: FertilizerRecommendation | null,
): FertilizerRecommendationFormValues {
  return {
    crop_id: record ? String(record.crop.id) : "",
    irrigation_condition: record?.irrigation_condition?.code ?? "",
    variety_scope: record?.variety_scope ?? "all",
    crop_variety_ids: record?.varieties.map((item) => item.id) ?? [],
    season_scope: record?.season_scope ?? "all",
    season_ids: record?.seasons.map((item) => item.id) ?? [],
    region_scope: record?.region_scope ?? "all",
    region_ids: record?.regions.map((item) => item.id) ?? [],
    knowledge_source_id: record?.knowledge_source
      ? String(record.knowledge_source.id)
      : "",
    nutrients: (record?.nutrients ?? []).map((nutrient) => ({
      nutrient_code: nutrient.nutrient_code,
      general_quantity: nutrient.general_quantity ?? "",
      levels: Object.fromEntries(
        nutrient.levels
          .filter((level) => level.quantity !== null)
          .map((level) => [level.status_code, level.quantity ?? ""]),
      ),
      stale: nutrient.saved_levels.filter((level) => level.stale),
    })),
  };
}

/** An empty level sends no row; "0" is sent as 0. */
export function toPayload(
  values: FertilizerRecommendationFormValues,
  options: FertilizerRecommendationOptions,
): FertilizerRecommendationPayload {
  const ids = (scope: string, list: number[]) => (scope === "all" ? [] : list);
  return {
    crop_id: Number(values.crop_id),
    irrigation_condition: values.irrigation_condition || null,
    variety_scope: values.variety_scope,
    crop_variety_ids: ids(values.variety_scope, values.crop_variety_ids),
    season_scope: values.season_scope,
    season_ids: ids(values.season_scope, values.season_ids),
    region_scope: values.region_scope,
    region_ids: ids(values.region_scope, values.region_ids),
    knowledge_source_id: values.knowledge_source_id
      ? Number(values.knowledge_source_id)
      : null,
    nutrients: values.nutrients.map((nutrient) => ({
      nutrient_code: nutrient.nutrient_code,
      unit_code: options.units[0]?.code ?? "",
      area_unit_code: options.area_units[0]?.code ?? "",
      general_quantity: nutrient.general_quantity.trim(),
      levels: Object.fromEntries(
        Object.entries(nutrient.levels)
          .filter(([, quantity]) => !isBlank(quantity))
          .map(([code, quantity]) => [code, quantity.trim()]),
      ),
    })),
  };
}

export type Coverage =
  | { kind: "missing" }
  | { kind: "generalOnly" }
  | { kind: "generalPlus"; filled: number; total: number };

/** The API's coverage rule, live: General plus the filled levels of the current standard. */
export function coverageOf(
  nutrient: RecommendationNutrientValues,
  option: RecommendationNutrientOption | undefined,
): Coverage {
  if (!isQuantity(nutrient.general_quantity)) return { kind: "missing" };
  const levels = option?.soil_test.levels ?? [];
  const filled = levels.filter(
    (level) => !isBlank(nutrient.levels[level.status_code]),
  ).length;
  return filled
    ? { kind: "generalPlus", filled, total: levels.length }
    : { kind: "generalOnly" };
}

/**
 * What the API treats as a scientific change: crop, scopes and their picks,
 * irrigation, and the quantities. The knowledge source and stale rows are left out.
 */
export function scientificKey(values: FertilizerRecommendationFormValues) {
  const picks = (scope: string, list: number[]) =>
    scope === "all" ? null : [...list].sort((a, b) => a - b);
  const amount = (value: string) =>
    isBlank(value) ? null : String(Number(value));
  return JSON.stringify([
    values.crop_id,
    values.irrigation_condition,
    picks(values.variety_scope, values.crop_variety_ids),
    picks(values.season_scope, values.season_ids),
    picks(values.region_scope, values.region_ids),
    [...values.nutrients]
      .sort((a, b) => a.nutrient_code.localeCompare(b.nutrient_code))
      .map((nutrient) => [
        nutrient.nutrient_code,
        amount(nutrient.general_quantity),
        Object.entries(nutrient.levels)
          .filter(([, quantity]) => !isBlank(quantity))
          .map(([code, quantity]) => [code, amount(quantity)])
          .sort(([a], [b]) => String(a).localeCompare(String(b))),
      ]),
  ]);
}

export type FormErrorPath =
  | "crop_id"
  | "irrigation_condition"
  | "variety_scope"
  | "crop_variety_ids"
  | "season_scope"
  | "season_ids"
  | "region_scope"
  | "region_ids"
  | "knowledge_source_id"
  | "root.nutrients"
  | `nutrients.${number}.general_quantity`
  | `nutrients.${number}.levels.${string}`;

const TOP_FIELDS = [
  "crop_id",
  "irrigation_condition",
  "variety_scope",
  "season_scope",
  "region_scope",
  "knowledge_source_id",
] as const;
const LISTS = ["crop_variety_ids", "season_ids", "region_ids"] as const;

/** Where a Laravel error key is shown in the form; null means a form-level message. */
export function formErrorPath(key: string): FormErrorPath | null {
  if ((TOP_FIELDS as readonly string[]).includes(key))
    return key as (typeof TOP_FIELDS)[number];
  const list = key.split(".")[0];
  if ((LISTS as readonly string[]).includes(list))
    return list as (typeof LISTS)[number];
  if (key === "nutrients") return "root.nutrients";
  const level = /^nutrients\.(\d+)\.levels\.(\w+)$/.exec(key);
  if (level) return `nutrients.${Number(level[1])}.levels.${level[2]}`;
  const row = /^nutrients\.(\d+)(\.|$)/.exec(key);
  return row ? `nutrients.${Number(row[1])}.general_quantity` : null;
}

/** The API reason (field errors first), else its message. */
export function failureMessage(
  result: ActionResult<unknown>,
  fallback: string,
) {
  return (
    Object.values(result.errors ?? {})
      .flat()
      .join(" ") ||
    result.message ||
    fallback
  );
}
