"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { SoilTestLight } from "@/types/admin/soilTestStandard";
import { rangeSteps, type RangeBounds } from "./standardRanges";
import {
  GAP_SHARE,
  boundaryValues,
  offsetOf,
  placeLabels,
  rowCount,
  stagger,
  stepWidths,
} from "./numberLineLayout";
import { formatBound } from "./standardForm";
import { LIGHT_DOT } from "./StandardLevels";

export interface LineRange {
  bounds: RangeBounds;
  label: string;
  light: SoilTestLight;
}

/** Height of one label row, in px (Tailwind h-4.5). */
const ROW = 18;
/** Room for the leader lines between the labels above and the bar. */
const LEADER = 8;
const STRIPES =
  "bg-[repeating-linear-gradient(45deg,var(--color-gray-100)_0_6px,var(--color-gray-300)_6px_7px)] dark:bg-[repeating-linear-gradient(45deg,var(--color-gray-900)_0_6px,var(--color-gray-700)_6px_7px)]";

/** "≥ 0", "< 280": the readable side of a bound. */
function bound(operator: string | null, value: number) {
  const symbol = { ">=": "≥", ">": ">", "<=": "≤", "<": "<" }[operator ?? ""];
  return symbol && Number.isFinite(value) ? `${symbol} ${value}` : "";
}

interface Measured {
  key: string;
  bar: number;
  labels: number[];
  values: number[];
}

/**
 * Levels as equal segments in range order, gaps as narrow striped steps.
 * Names that do not fit go above the bar with a leader line; boundary values
 * go below. Both stagger onto extra rows instead of overlapping.
 */
export default function RangeNumberLine({ ranges }: { ranges: LineRange[] }) {
  const t = useTranslations("soilTestStandards.ranges");
  const bounds = ranges.map((range) => range.bounds);
  const steps = rangeSteps(bounds);
  const labels = steps.map((step) =>
    step.kind === "range" ? ranges[step.index].label : "",
  );
  const values = boundaryValues(steps, bounds);
  const valueTexts = values.map(({ value }) => formatBound(value));
  const key = JSON.stringify([labels, valueTexts]);

  const barRef = useRef<HTMLDivElement>(null),
    measureRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<Measured | null>(null);
  useEffect(() => {
    const bar = barRef.current,
      measure = measureRef.current;
    if (!bar || !measure) return;
    // Fires once on observe, then on every resize (mobile rotation included).
    const observer = new ResizeObserver(() => {
      const widths = [...measure.children].map(
        (child) => (child as HTMLElement).offsetWidth,
      );
      setMeasured({
        key,
        bar: bar.clientWidth,
        labels: widths.slice(0, labels.length),
        values: widths.slice(labels.length),
      });
    });
    observer.observe(bar);
    return () => observer.disconnect();
  }, [key, labels.length]);

  const size = measured?.key === key ? measured : null;
  const widths = stepWidths(steps, size?.bar ?? 0);
  const placements = size ? placeLabels(widths, size.labels) : [];
  const above = placements.flatMap((placement, index) =>
    placement.inside ? [] : [{ ...placement, index }],
  );
  const ticks = size
    ? stagger(
        values.map(({ at }, index) => ({
          center: offsetOf(widths, at),
          width: size.values[index],
        })),
        size.bar,
      )
    : [];
  const aboveRows = rowCount(above),
    valueRows = rowCount(ticks);
  const top = aboveRows ? aboveRows * ROW + LEADER : 0;

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">
        {t("preview")}
      </p>
      <div className="relative" style={{ paddingTop: top }}>
        <div
          aria-hidden="true"
          className="invisible absolute h-0 w-0 overflow-hidden"
        >
          <div
            ref={measureRef}
            className="flex w-max text-xs whitespace-nowrap"
          >
            {labels.map((label, index) => (
              <span key={`label-${index}`} className="font-medium">
                {label}
              </span>
            ))}
            {valueTexts.map((text, index) => (
              <span key={`value-${index}`}>{text}</span>
            ))}
          </div>
        </div>
        {above.map(({ index, left, row }) => {
          const center = offsetOf(widths, index) + widths[index] / 2;
          const labelTop = (aboveRows - 1 - row) * ROW;
          return (
            <div key={`above-${index}`} aria-hidden="true">
              <span
                style={{
                  insetInlineStart: center,
                  top: labelTop + ROW,
                  height: top - labelTop - ROW,
                }}
                className="absolute w-px bg-gray-400 dark:bg-gray-500"
              />
              <span
                style={{ insetInlineStart: left, top: labelTop }}
                className="absolute z-1 h-4.5 bg-white px-0.5 text-xs leading-4.5 font-medium whitespace-nowrap text-gray-700 dark:bg-gray-900 dark:text-gray-300"
              >
                {labels[index]}
              </span>
            </div>
          );
        })}
        <div
          ref={barRef}
          role="list"
          aria-label={t("preview")}
          className={`flex h-9 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 ${STRIPES}`}
        >
          {steps.map((step, index) => {
            if (step.kind === "gap") {
              const text = t("gapSegment", {
                from: formatBound(step.from),
                to: formatBound(step.to),
              });
              return (
                <span
                  key={`gap-${index}`}
                  role="listitem"
                  aria-label={text}
                  title={text}
                  style={{ flexGrow: GAP_SHARE, flexBasis: 0 }}
                  className={`border-e-2 border-white dark:border-gray-900 ${STRIPES}`}
                />
              );
            }
            const range = ranges[step.index];
            const min = bound(range.bounds.minOperator, range.bounds.min),
              max = bound(range.bounds.maxOperator, range.bounds.max);
            const text =
              min && max
                ? t("segmentBoth", { level: range.label, min, max })
                : t("segmentOne", { level: range.label, rule: min || max });
            return (
              <span
                key={`range-${step.index}`}
                role="listitem"
                aria-label={text}
                title={text}
                style={{ flexGrow: 1, flexBasis: 0 }}
                className={`flex min-w-0 items-center justify-center overflow-hidden border-e-2 border-white text-xs font-medium whitespace-nowrap text-white last:border-e-0 dark:border-gray-900 ${LIGHT_DOT[range.light]}`}
              >
                {placements[index]?.inside && range.label}
              </span>
            );
          })}
        </div>
        <div
          aria-hidden="true"
          className="relative text-xs text-gray-500 dark:text-gray-400"
          style={{ height: valueRows * ROW }}
        >
          {ticks.map(({ left, row }, index) => (
            <span
              key={`value-${index}`}
              style={{ insetInlineStart: left, top: row * ROW }}
              className="absolute h-4.5 leading-4.5 whitespace-nowrap"
            >
              {valueTexts[index]}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        {ranges.length ? t("previewHint") : t("previewEmpty")}
      </p>
    </div>
  );
}
