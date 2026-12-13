"use client";
import type {
  SoilReportCountLabels,
  SoilReportCounts as Counts,
} from "@/types/account/cropTimeline";
import { useReportText } from "./soilReportText";

const tiles = [
  {
    key: "problems",
    tone: "border-error-200 bg-error-50 text-error-700 dark:border-error-800 dark:bg-error-950 dark:text-error-300",
  },
  {
    key: "treatments",
    tone: "border-success-200 bg-success-50 text-success-700 dark:border-success-800 dark:bg-success-950 dark:text-success-300",
  },
  {
    key: "fertilizers",
    tone: "border-blue-light-200 bg-blue-light-50 text-blue-light-700 dark:border-blue-light-800 dark:bg-blue-light-950 dark:text-blue-light-300",
  },
] as const;

/**
 * The three counts, as the API gives them: problems (red), treatments
 * (green), fertilizers (blue), each a big number with its word.
 */
export default function SoilReportCounts({
  counts,
  labels,
  size = "md",
}: {
  counts: Counts;
  labels: SoilReportCountLabels;
  size?: "md" | "lg";
}) {
  const text = useReportText();
  return (
    <ul className="grid grid-cols-3 gap-2">
      {tiles.map(({ key, tone }) => (
        <li
          key={key}
          className={`flex flex-col items-center justify-center rounded-2xl border px-1 text-center ${size === "lg" ? "py-3" : "py-2"} ${tone}`}
        >
          <span
            className={`leading-none font-bold ${size === "lg" ? "text-title-sm" : "text-2xl"}`}
          >
            {counts[key]}
          </span>
          <span className="mt-1 text-sm font-semibold">
            {text.main(labels[key])}
          </span>
        </li>
      ))}
    </ul>
  );
}
