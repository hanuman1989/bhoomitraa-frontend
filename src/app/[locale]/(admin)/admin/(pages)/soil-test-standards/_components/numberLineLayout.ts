/**
 * Layout maths for the range preview bar. Pure: all sizes are pixels measured
 * by the component, so the rules can be unit tested.
 */
import type { LineStep, RangeBounds } from "./standardRanges";

/** A gap is drawn as a narrow striped step; a level takes one full share. */
export const GAP_SHARE = 0.3;
/** Space kept free around a label inside its segment, and between labels. */
const PADDING = 8;
const SPACING = 4;

export interface Placed {
  left: number;
  row: number;
}
export type LabelPlacement = { inside: true } | ({ inside: false } & Placed);

/** Widths of steps sharing `total`: levels get one share, gaps GAP_SHARE. */
export function stepWidths(steps: LineStep[], total: number): number[] {
  const shares = steps.map((step) => (step.kind === "gap" ? GAP_SHARE : 1));
  const sum = shares.reduce((a, b) => a + b, 0) || 1;
  return shares.map((share) => (share / sum) * total);
}

/** Where step `index` starts, from the start of the bar. */
export function offsetOf(widths: number[], index: number) {
  return widths.slice(0, index).reduce((a, b) => a + b, 0);
}

/**
 * Centres each label on its point without overlaps: it takes the first row
 * (0, 1, …) where it clears the label before it. Labels stay inside the bar.
 * Items must come from start to end.
 */
export function stagger(
  items: { center: number; width: number }[],
  total: number,
): Placed[] {
  const rowEnds: number[] = [];
  return items.map(({ center, width }) => {
    const left = Math.min(
      Math.max(center - width / 2, 0),
      Math.max(total - width, 0),
    );
    let row = rowEnds.findIndex((end) => left >= end + SPACING);
    if (row === -1) row = rowEnds.length;
    rowEnds[row] = left + width;
    return { left, row };
  });
}

/**
 * A label that fits its segment goes inside it. The others go above the bar,
 * centred on their segment, staggered so they never overlap.
 */
export function placeLabels(
  segmentWidths: number[],
  labelWidths: number[],
): LabelPlacement[] {
  const total = segmentWidths.reduce((a, b) => a + b, 0);
  const outside = labelWidths.flatMap((width, index) =>
    width > 0 && width + PADDING > segmentWidths[index] ? [index] : [],
  );
  const placed = stagger(
    outside.map((index) => ({
      center: offsetOf(segmentWidths, index) + segmentWidths[index] / 2,
      width: labelWidths[index],
    })),
    total,
  );
  return labelWidths.map((_, index) => {
    const at = outside.indexOf(index);
    return at === -1 ? { inside: true } : { inside: false, ...placed[at] };
  });
}

/** Number of label rows a placement needs. */
export function rowCount(placed: { row: number }[]) {
  return placed.reduce((rows, item) => Math.max(rows, item.row + 1), 0);
}

/**
 * The values printed under the bar: where each step meets the next, plus the
 * finite outer ends. `at` is the number of steps before the value.
 */
export function boundaryValues(
  steps: LineStep[],
  bounds: RangeBounds[],
): { at: number; value: number }[] {
  const values: { at: number; value: number }[] = [];
  const range = (step: LineStep | undefined) =>
    step?.kind === "range" ? bounds[step.index] : undefined;
  const first = range(steps[0]);
  if (first && Number.isFinite(first.min))
    values.push({ at: 0, value: first.min });
  steps.slice(1).forEach((step, offset) => {
    const before = steps[offset];
    const value =
      step.kind === "gap"
        ? step.from
        : before.kind === "gap"
          ? before.to
          : Number.isFinite(bounds[step.index].min)
            ? bounds[step.index].min
            : bounds[before.index].max;
    if (Number.isFinite(value)) values.push({ at: offset + 1, value });
  });
  const last = range(steps.at(-1));
  if (last && Number.isFinite(last.max))
    values.push({ at: steps.length, value: last.max });
  return values;
}
