"use client";
import { useTranslations } from "next-intl";
import type { SoilReportSummaryCounts } from "@/types/account/soilReport";

const tiles = [
  {
    key: "problems",
    label: "countProblems",
    tone: "border-error-200 bg-error-50 text-error-700 dark:border-error-800 dark:bg-error-950 dark:text-error-300",
  },
  {
    key: "treatments",
    label: "countTreatments",
    tone: "border-success-200 bg-success-50 text-success-700 dark:border-success-800 dark:bg-success-950 dark:text-success-300",
  },
  {
    key: "nutrients",
    label: "countNutrients",
    tone: "border-blue-light-200 bg-blue-light-50 text-blue-light-700 dark:border-blue-light-800 dark:bg-blue-light-950 dark:text-blue-light-300",
  },
  {
    key: "test_values",
    label: "countTestValues",
    tone: "border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200",
  },
] as const;

/**
 * The four counts as the API gives them: problems, fixes, fertilizer
 * nutrients and test values. `null` (not known yet) shows "—".
 */
export default function SoilReportCounts({
  counts,
}: {
  counts: SoilReportSummaryCounts;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {tiles.map(({ key, label, tone }) => (
        <li
          key={key}
          className={`flex flex-col items-center justify-center rounded-2xl border px-1 py-2 text-center ${tone}`}
        >
          <span className="text-2xl leading-none font-bold">
            {counts[key] ?? "—"}
          </span>
          <span className="mt-1 text-xs font-semibold">{t(label)}</span>
        </li>
      ))}
    </ul>
  );
}
