"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, ClipboardCheckIcon } from "@/icons";
import type { SoilReportSummary } from "@/types/account/soilReport";
import SoilReportCounts from "./SoilReportCounts";
import SoilReportEvidenceChips from "./SoilReportEvidenceChips";

/**
 * The crop's soil report at a glance, below an activity's Smart Actions:
 * title and update date, the two evidence chips, the API's sentence, the four
 * counts, the first thing to do, and the button that opens the full report.
 */
export default function SoilReportSummaryCard({
  summary,
  onOpen,
}: {
  summary: SoilReportSummary;
  onOpen: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3 sm:p-4 dark:border-gray-700 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-start gap-3">
        <span className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 flex size-10 shrink-0 items-center justify-center rounded-xl">
          <ClipboardCheckIcon aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h4
            id={headingId}
            className="text-base font-bold text-gray-950 dark:text-white"
          >
            {t("title")}
          </h4>
          {summary.updated_at && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t("updated", { date: summary.updated_at.label })}
            </p>
          )}
        </div>
        <SoilReportEvidenceChips evidence={summary.evidence} />
      </div>
      <p className="text-sm text-gray-700 dark:text-gray-300">
        {summary.sentence}
      </p>
      <SoilReportCounts counts={summary.counts} />
      {summary.first_action && (
        <p className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 rounded-xl border px-3 py-2 text-sm">
          <span className="font-bold">{t("first")}</span>{" "}
          {summary.first_action.title}
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onOpen}
          className="bg-success-700 hover:bg-success-800 focus-visible:outline-success-600 inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t("viewFull")}
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 rtl:rotate-180"
          />
        </button>
      </div>
    </section>
  );
}
