/**
 * Range maths for the form preview only (number line, hints, "Try a value").
 * Laravel validates and classifies for real; nothing here blocks saving.
 */
import type {
  SoilTestMaxOperator,
  SoilTestMinOperator,
  SoilTestRangeFormRow,
} from "@/types/admin/soilTestStandard";

/** A readable range: a missing bound is open (±Infinity, no operator). */
export interface RangeBounds {
  min: number;
  minOperator: SoilTestMinOperator | null;
  max: number;
  maxOperator: SoilTestMaxOperator | null;
}

export type RangeRowError =
  | "level"
  | "bound"
  | "number"
  | "minOperator"
  | "minValue"
  | "maxOperator"
  | "maxValue"
  | "minAboveMax"
  | "empty"
  | "duplicate";

export type Classification =
  | { kind: "level"; index: number }
  | { kind: "gap" }
  | { kind: "overlap"; indexes: number[] };

function parse(value: string): number | null {
  if (value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : Number.NaN;
}

/** The preview errors of one row, without the duplicate-level check. */
export function rowErrors(row: SoilTestRangeFormRow): RangeRowError[] {
  const errors: RangeRowError[] = [];
  const min = parse(row.min_value),
    max = parse(row.max_value);
  if (!row.status_code) errors.push("level");
  if (Number.isNaN(min) || Number.isNaN(max)) return [...errors, "number"];
  if (min === null && max === null && !row.min_operator && !row.max_operator)
    return [...errors, "bound"];
  if (min !== null && !row.min_operator) errors.push("minOperator");
  if (min === null && row.min_operator) errors.push("minValue");
  if (max !== null && !row.max_operator) errors.push("maxOperator");
  if (max === null && row.max_operator) errors.push("maxValue");
  if (min !== null && max !== null) {
    if (min > max) errors.push("minAboveMax");
    else if (
      min === max &&
      !(row.min_operator === ">=" && row.max_operator === "<=")
    )
      errors.push("empty");
  }
  return errors;
}

/** Errors per row, with "duplicate" on every row after the first use of a level. */
export function allRowErrors(rows: SoilTestRangeFormRow[]): RangeRowError[][] {
  return rows.map((row, index) => {
    const errors = rowErrors(row);
    const earlier = rows
      .slice(0, index)
      .some(
        (other) => row.status_code && other.status_code === row.status_code,
      );
    return earlier ? [...errors, "duplicate"] : errors;
  });
}

/** The bounds of a row, or null while the row has errors. */
export function rangeBounds(row: SoilTestRangeFormRow): RangeBounds | null {
  if (rowErrors(row).length) return null;
  const min = parse(row.min_value),
    max = parse(row.max_value);
  return {
    min: min ?? -Infinity,
    minOperator: min === null ? null : row.min_operator || null,
    max: max ?? Infinity,
    maxOperator: max === null ? null : row.max_operator || null,
  };
}

export function contains(range: RangeBounds, value: number): boolean {
  const aboveMin =
    value > range.min || (value === range.min && range.minOperator === ">=");
  const belowMax =
    value < range.max || (value === range.max && range.maxOperator === "<=");
  return aboveMin && belowMax;
}

/** True when some value lies in both ranges, a shared inclusive point included. */
export function overlaps(first: RangeBounds, second: RangeBounds): boolean {
  const start = Math.max(first.min, second.min),
    end = Math.min(first.max, second.max);
  if (start !== end) return start < end;
  return contains(first, start) && contains(second, start);
}

/** Pairs of row indexes whose ranges overlap. */
export function overlappingPairs(
  bounds: (RangeBounds | null)[],
): [number, number][] {
  const pairs: [number, number][] = [];
  bounds.forEach((first, i) => {
    bounds.slice(i + 1).forEach((second, offset) => {
      if (first && second && overlaps(first, second))
        pairs.push([i, i + 1 + offset]);
    });
  });
  return pairs;
}

export type LineStep =
  { kind: "range"; index: number } | { kind: "gap"; from: number; to: number };

/**
 * Ranges from low to high (by their minimum), with a gap step wherever no
 * range covers the stretch before the next one. Overlaps add no step.
 */
export function rangeSteps(bounds: (RangeBounds | null)[]): LineStep[] {
  const sorted = bounds
    .flatMap((range, index) => (range ? [{ range, index }] : []))
    .sort(
      (a, b) =>
        a.range.min - b.range.min ||
        Number(b.range.minOperator !== ">") -
          Number(a.range.minOperator !== ">"),
    );
  const steps: LineStep[] = [];
  let end = -Infinity,
    endIncluded = true;
  for (const { range, index } of sorted) {
    const touches =
      !steps.length ||
      range.min < end ||
      (range.min === end && (endIncluded || range.minOperator === ">="));
    if (!touches) steps.push({ kind: "gap", from: end, to: range.min });
    steps.push({ kind: "range", index });
    if (range.max > end) {
      end = range.max;
      endIncluded = range.maxOperator !== "<";
    } else if (range.max === end && range.maxOperator === "<=")
      endIncluded = true;
  }
  return steps;
}

/**
 * Uncovered stretches between the lowest and highest bound. `from === to`
 * means one uncovered point, e.g. "< 280" next to "> 280".
 */
export function gaps(
  bounds: (RangeBounds | null)[],
): { from: number; to: number }[] {
  return rangeSteps(bounds).flatMap((step) =>
    step.kind === "gap" ? [{ from: step.from, to: step.to }] : [],
  );
}

/** Which level a value gets: one level, none (a gap), or several (an overlap). */
export function classify(
  bounds: (RangeBounds | null)[],
  value: number,
): Classification {
  const indexes = bounds.flatMap((range, index) =>
    range && contains(range, value) ? [index] : [],
  );
  if (indexes.length === 1) return { kind: "level", index: indexes[0] };
  return indexes.length ? { kind: "overlap", indexes } : { kind: "gap" };
}

/** Everything the form shows about its ranges, worked out once. */
export function analyseRanges(rows: SoilTestRangeFormRow[]) {
  const bounds = rows.map(rangeBounds);
  return {
    rowErrors: allRowErrors(rows),
    bounds,
    overlaps: overlappingPairs(bounds),
    gaps: gaps(bounds),
  };
}
