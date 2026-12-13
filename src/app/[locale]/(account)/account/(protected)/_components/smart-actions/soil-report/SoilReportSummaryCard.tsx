"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightIcon } from "@/icons";
import type { SoilReportSummary } from "@/types/account/cropTimeline";
import { cropButton, cropPrimary } from "../../../crops/_components/CropUi";
import SoilReportCounts from "./SoilReportCounts";
import { useReportText } from "./soilReportText";

const dots = {
  red: "bg-error-500",
  amber: "bg-warning-400",
} as const;

/**
 * A soil report at a glance, the same everywhere the summary appears. `full`
 * (the timeline): title, what it is made from, the three counts, up to three
 * problems, the new-information line and See full report. `compact` (the
 * Soil Assessment dialog, history rows, finalize): the same without the
 * problems. A report not created yet (`missing`) offers Create report.
 */
export default function SoilReportSummaryCard({
  summary,
  variant,
  onView,
  onCreate,
}: {
  summary: SoilReportSummary;
  variant: "full" | "compact";
  /** See full report; shown when a report exists. */
  onView?: () => void;
  /** Create report; shown when the report is missing and can be created. */
  onCreate?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const headingId = useId();
  const full = variant === "full";
  const missing = summary.status === "missing" || !summary.counts;

  return (
    <section
      aria-labelledby={headingId}
      className={`space-y-3 rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900 ${full ? "p-3 sm:p-4" : "p-3"}`}
    >
      <div>
        <h4
          id={headingId}
          className={`font-bold text-gray-950 dark:text-white ${full ? "text-lg" : "text-base"}`}
        >
          {t("summaryTitle")}
        </h4>
        {missing ? (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t("noReportYet")}
          </p>
        ) : (
          summary.basis_line && (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {text.main(summary.basis_line)}
            </p>
          )
        )}
      </div>
      {!missing && summary.counts && (
        <SoilReportCounts
          counts={summary.counts}
          labels={summary.counts_labels}
        />
      )}
      {full && !missing && summary.top_problems.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {summary.top_problems.map((problem) => (
            <li
              key={problem.soil_problem_id}
              className="flex items-center gap-2 rounded-full border border-gray-200 px-3 py-1 text-sm font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
            >
              <span
                aria-hidden="true"
                className={`size-2.5 shrink-0 rounded-full ${dots[problem.colour] ?? dots.amber}`}
              />
              {text.main(problem.name)}
            </li>
          ))}
        </ul>
      )}
      {full && summary.newer_evidence_available && (
        <p className="text-blue-light-700 dark:text-blue-light-300 flex items-center gap-2 text-sm font-semibold">
          <span
            aria-hidden="true"
            className="bg-blue-light-500 size-2.5 shrink-0 rounded-full"
          />
          {t("newerEvidence")}
        </p>
      )}
      {missing
        ? summary.can_create &&
          onCreate && (
            <button
              type="button"
              onClick={onCreate}
              className={`${full ? cropPrimary : cropButton} min-h-12 w-full`}
            >
              {t("createReport")}
            </button>
          )
        : onView && (
            <button
              type="button"
              onClick={onView}
              className={`${cropPrimary} min-h-12 w-full`}
            >
              {t("seeFullReport")}
              <ArrowRightIcon
                aria-hidden="true"
                className="size-4 rtl:rotate-180"
              />
            </button>
          )}
    </section>
  );
}
