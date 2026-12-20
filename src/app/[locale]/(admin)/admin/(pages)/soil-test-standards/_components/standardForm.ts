/** Pure form helpers: defaults, parameter changes, the payload and API error paths. */
import type { ActionResult } from "@/types/api";
import type {
  SoilTestParameterOption,
  SoilTestRangeFormRow,
  SoilTestStandard,
  SoilTestStandardFormValues,
  SoilTestStandardOptions,
  SoilTestStandardPayload,
  SoilTestStatusOption,
} from "@/types/admin/soilTestStandard";

export const emptyRange = (status_code = ""): SoilTestRangeFormRow => ({
  status_code,
  min_operator: "",
  min_value: "",
  max_operator: "",
  max_value: "",
  light_override: "",
});

export function formDefaults(
  standard: SoilTestStandard | null,
): SoilTestStandardFormValues {
  return {
    parameter_code: standard?.parameter_code ?? "",
    unit_code: standard?.unit_code ?? "",
    reporting_basis: standard?.reporting_basis ?? "",
    test_method: standard?.test_method ?? "",
    region_scope: standard?.region_scope ?? "all",
    region_ids: standard?.regions.map((region) => region.id) ?? [],
    nutrient_codes: standard?.nutrient_codes ?? [],
    knowledge_source: standard?.knowledge_source ?? null,
    review_notes: standard?.review_notes ?? "",
    ranges: (standard?.ranges ?? []).map((range) => ({
      status_code: range.status_code,
      min_operator: range.min_operator ?? "",
      min_value: range.min_value ?? "",
      max_operator: range.max_operator ?? "",
      max_value: range.max_value ?? "",
      light_override: range.light_override ?? "",
    })),
  };
}

/** A single allowed value is picked; otherwise the admin chooses. */
const onlyValue = (allowed: string[]) =>
  allowed.length === 1 ? allowed[0] : "";

/**
 * The fields that follow the parameter. Unit, basis and method are reset to
 * the parameter's values; ranges of other levels go; the nutrient link becomes
 * the parameter's own nutrient.
 */
export function parameterChanges(
  values: SoilTestStandardFormValues,
  parameter: SoilTestParameterOption | undefined,
): Pick<
  SoilTestStandardFormValues,
  "unit_code" | "reporting_basis" | "test_method" | "ranges" | "nutrient_codes"
> {
  return {
    unit_code: onlyValue(parameter?.units.map((unit) => unit.code) ?? []),
    reporting_basis: onlyValue(
      parameter?.bases.map((basis) => basis.code) ?? [],
    ),
    test_method: onlyValue(parameter?.methods ?? []),
    ranges: values.ranges.filter(
      (range) =>
        !range.status_code ||
        (parameter?.statuses.includes(range.status_code) ?? false),
    ),
    nutrient_codes: parameter?.nutrient_code ? [parameter.nutrient_code] : [],
  };
}

/** New rows for the parameter's levels that no row uses yet, in level order. */
export function missingLevelRows(
  parameter: SoilTestParameterOption | undefined,
  ranges: SoilTestRangeFormRow[],
): SoilTestRangeFormRow[] {
  return (parameter?.statuses ?? [])
    .filter((status) => !ranges.some((range) => range.status_code === status))
    .map((status) => emptyRange(status));
}

const numberOrNull = (value: string) =>
  value.trim() === "" ? null : Number(value);

/** The contract body. Row order is the saved sort order. */
export function toPayload(
  values: SoilTestStandardFormValues,
  creating: boolean,
): SoilTestStandardPayload {
  return {
    ...(creating && { parameter_code: values.parameter_code }),
    unit_code: values.unit_code,
    reporting_basis: values.reporting_basis,
    test_method: values.test_method || null,
    region_scope: values.region_scope,
    region_ids: values.region_scope === "all" ? [] : values.region_ids,
    nutrient_codes: values.nutrient_codes,
    knowledge_source_id: values.knowledge_source?.id ?? null,
    review_notes: values.review_notes.trim() || null,
    ranges: values.ranges.map((range) => ({
      status_code: range.status_code,
      min_value: numberOrNull(range.min_value),
      min_operator: range.min_operator || null,
      max_value: numberOrNull(range.max_value),
      max_operator: range.max_operator || null,
      light_override: range.light_override || null,
    })),
  };
}

export type FormErrorPath =
  | "parameter_code"
  | "unit_code"
  | "reporting_basis"
  | "test_method"
  | "region_scope"
  | "region_ids"
  | "nutrient_codes"
  | "knowledge_source"
  | "review_notes"
  | "root.ranges"
  | `ranges.${number}.${keyof SoilTestRangeFormRow}`;

const TOP_FIELDS = [
  "parameter_code",
  "unit_code",
  "reporting_basis",
  "test_method",
  "region_scope",
  "review_notes",
] as const;
const RANGE_FIELDS = [
  "status_code",
  "min_operator",
  "min_value",
  "max_operator",
  "max_value",
  "light_override",
] as const;

/** Where a Laravel error key is shown in the form; null means a form-level message. */
export function formErrorPath(key: string): FormErrorPath | null {
  const field = key.split(".")[0];
  if ((TOP_FIELDS as readonly string[]).includes(key))
    return key as (typeof TOP_FIELDS)[number];
  if (field === "region_ids" || field === "nutrient_codes") return field;
  if (key === "knowledge_source_id") return "knowledge_source";
  if (key === "ranges") return "root.ranges";
  const range = /^ranges\.(\d+)(?:\.(\w+))?$/.exec(key);
  if (!range) return null;
  const rangeField = (RANGE_FIELDS as readonly string[]).includes(
    range[2] ?? "",
  )
    ? (range[2] as (typeof RANGE_FIELDS)[number])
    : "status_code";
  return `ranges.${Number(range[1])}.${rangeField}`;
}

/** A level's own light, before any override. */
export function defaultLight(code: string, statuses: SoilTestStatusOption[]) {
  return statuses.find((status) => status.code === code)?.light ?? "grey";
}

/** The light a row shows: its override, else its level's default. */
export function rowLight(
  range: SoilTestRangeFormRow,
  statuses: SoilTestStatusOption[],
) {
  return range.light_override || defaultLight(range.status_code, statuses);
}

/**
 * Preview of Laravel's activation rule: another active standard of the same
 * parameter and method, both All India or sharing a state.
 */
export function activeConflict(
  values: SoilTestStandardFormValues,
  activeStandards: SoilTestStandard[],
  currentId: number | null,
): string | null {
  const conflict = activeStandards.find(
    (standard) =>
      standard.id !== currentId &&
      standard.is_active &&
      standard.parameter_code === values.parameter_code &&
      (standard.test_method ?? "") === values.test_method &&
      (values.region_scope === "all"
        ? standard.region_scope === "all"
        : standard.region_scope === "specific" &&
          standard.regions.some((region) =>
            values.region_ids.includes(region.id),
          )),
  );
  return conflict?.code ?? null;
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

/** A status name in the interface language, else English, else its code. */
export function statusName(
  code: string,
  statuses: SoilTestStatusOption[],
  locale: string,
) {
  const name = statuses.find((status) => status.code === code)?.name;
  return name?.[locale] ?? name?.en ?? code;
}

/** Bounds for messages: open ends show as ∞. */
export function formatBound(value: number) {
  if (value === Infinity) return "∞";
  return value === -Infinity ? "−∞" : String(value);
}

/** True when any leaf of react-hook-form's dirtyFields is marked; a removed row counts. */
function anyDirty(value: unknown): boolean {
  if (value === true) return true;
  if (Array.isArray(value)) return value.some(anyDirty);
  if (value !== null && typeof value === "object")
    return Object.values(value).some(anyDirty);
  return false;
}

/** Whether the form changed one of the API's `scientific_fields` (every range field, light included). */
export function scientificChange(
  dirtyFields: Partial<Record<keyof SoilTestStandardFormValues, unknown>>,
  scientificFields: SoilTestStandardOptions["scientific_fields"],
) {
  return scientificFields.some((field) => anyDirty(dirtyFields[field]));
}
