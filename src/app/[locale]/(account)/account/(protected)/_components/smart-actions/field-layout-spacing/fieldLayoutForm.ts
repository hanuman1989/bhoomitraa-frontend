import type {
  FieldLayoutConfiguration,
  FieldLayoutField,
  FieldLayoutOption,
} from "@/types/account/cropTimeline";
import { toCanonical, toDisplay } from "./layoutUnits";

/** Form values as typed: numbers in display units and choices, keyed by field. */
export type LayoutValues = Record<string, string>;

/** Why a value is not accepted, as a message key under `fieldLayout.errors`. */
export type ValueProblem =
  | { key: "required" | "number" | "whole" | "positive" }
  | { key: "min" | "max"; limit: number };

/** Layout cards in the grid; More Layouts is the tile after them. */
export const GRID_CARDS = 5;

/**
 * The cards in the grid: the first five layouts the farmer can pick, in API
 * order. A chosen layout outside them takes the fifth place, so the choice is
 * always in view.
 */
export function gridLayouts(
  layouts: FieldLayoutOption[],
  chosen: FieldLayoutOption | null,
): FieldLayoutOption[] {
  const cards = layouts
    .filter((layout) => layout.is_available)
    .slice(0, GRID_CARDS);
  if (!chosen || cards.some((card) => card.id === chosen.id)) return cards;
  return [...cards.slice(0, GRID_CARDS - 1), chosen];
}

/** Whether the schematic draws solid rows: the layout has no spacing along the row. */
export function isContinuous(
  layout: FieldLayoutOption,
  values?: LayoutValues,
): boolean {
  return (
    layout.layout_type === "continuous_row" ||
    !layout.fields.some(
      (field) =>
        field.key === "plant_spacing_m" &&
        (!values || Boolean(values[field.key]?.trim())),
    )
  );
}

/** The fields that apply to these values: one with `required_when` only while it matches. */
export function visibleFields(
  fields: FieldLayoutField[],
  values: LayoutValues,
): FieldLayoutField[] {
  return fields.filter((field) =>
    Object.entries(field.required_when ?? {}).every(
      ([key, value]) => values[key] === value,
    ),
  );
}

/** A configuration as form values in display units; a choice falls back to its default. */
export function formValues(
  fields: FieldLayoutField[],
  configuration: FieldLayoutConfiguration,
): LayoutValues {
  return Object.fromEntries(
    fields.map((field) => {
      const value = configuration[field.key] ?? field.default;
      if (value === null || value === undefined) return [field.key, ""];
      return [
        field.key,
        field.type === "select"
          ? String(value)
          : String(toDisplay(Number(value), field.display_unit)),
      ];
    }),
  );
}

/** The form as the API takes it: only the fields that apply, numbers in metres. */
export function layoutConfiguration(
  fields: FieldLayoutField[],
  values: LayoutValues,
): FieldLayoutConfiguration {
  const configuration: FieldLayoutConfiguration = {};
  for (const field of visibleFields(fields, values)) {
    const value = values[field.key]?.trim() ?? "";
    if (value === "") continue;
    configuration[field.key] =
      field.type === "select"
        ? value
        : toCanonical(Number(value), field.display_unit);
  }
  return configuration;
}

/** The first problem with a field's value, checked against the registry limits; null when fine. */
export function valueProblem(
  field: FieldLayoutField,
  values: LayoutValues,
): ValueProblem | null {
  const typed = values[field.key]?.trim() ?? "";
  if (typed === "")
    return field.required || field.required_when ? { key: "required" } : null;
  if (field.type === "select") return null;
  const value = Number(typed);
  if (!Number.isFinite(value)) return { key: "number" };
  if (field.type === "integer" && !Number.isInteger(value))
    return { key: "whole" };
  const canonical = toCanonical(value, field.display_unit);
  if (field.min !== null && canonical < field.min)
    // Distances must only be above zero; their technical minimum is not shown.
    return field.type === "number" && field.min > 0 && field.min < 1
      ? { key: "positive" }
      : { key: "min", limit: toDisplay(field.min, field.display_unit) };
  if (field.max !== null && canonical > field.max)
    return { key: "max", limit: toDisplay(field.max, field.display_unit) };
  return null;
}

/** Every field that applies and has a problem. */
export function valueProblems(
  fields: FieldLayoutField[],
  values: LayoutValues,
): Record<string, ValueProblem> {
  return Object.fromEntries(
    visibleFields(fields, values).flatMap((field) => {
      const problem = valueProblem(field, values);
      return problem ? [[field.key, problem]] : [];
    }),
  );
}

export function sameValues(a: LayoutValues, b: LayoutValues): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => (a[key] ?? "") === (b[key] ?? ""));
}

/**
 * Distance labels for the schematic, e.g. ["22.5 cm", "10 cm"]: the first two
 * distances that apply, in registry order (rows then plants, beds then paths).
 */
export function previewDistances(
  fields: FieldLayoutField[],
  values: LayoutValues,
): string[] {
  return visibleFields(fields, values)
    .filter(
      (field) => field.canonical_unit === "m" && values[field.key]?.trim(),
    )
    .slice(0, 2)
    .map((field) =>
      [values[field.key].trim(), field.unit_label].filter(Boolean).join(" "),
    );
}
