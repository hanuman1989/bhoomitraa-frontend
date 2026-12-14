"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { classify } from "./standardRanges";
import type { LineRange } from "./RangeNumberLine";
import { LIGHT_DOT } from "./StandardLevels";

/** "Try a value": which level the preview ranges give one number. */
export default function RangeTryValue({
  ranges,
  unitLabel,
}: {
  ranges: LineRange[];
  unitLabel: string;
}) {
  const t = useTranslations("soilTestStandards.ranges");
  const [value, setValue] = useState("");
  const number = value.trim() === "" ? null : Number(value);
  const result =
    number === null || !Number.isFinite(number)
      ? null
      : classify(
          ranges.map((range) => range.bounds),
          number,
        );
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
      <label
        htmlFor="standard-try-value"
        className="text-sm font-medium text-gray-700 dark:text-gray-400"
      >
        {t("tryValue")}
      </label>
      <input
        id="standard-try-value"
        type="number"
        step="any"
        inputMode="decimal"
        value={value}
        placeholder={t("tryPlaceholder")}
        onChange={(event) => setValue(event.target.value)}
        aria-describedby="standard-try-result"
        className="h-9 w-40 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
      />
      <span className="text-xs text-gray-500 dark:text-gray-400">
        {unitLabel}
      </span>
      <output
        id="standard-try-result"
        aria-live="polite"
        className={`rounded-full px-3 py-1 text-sm font-medium empty:hidden ${
          result?.kind === "level"
            ? `text-white ${LIGHT_DOT[ranges[result.index].light]}`
            : result?.kind === "overlap"
              ? "bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300"
              : "bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300"
        }`}
      >
        {result?.kind === "level" && ranges[result.index].label}
        {result?.kind === "gap" && t("unclassified")}
        {result?.kind === "overlap" && t("twoLevels")}
      </output>
    </div>
  );
}
