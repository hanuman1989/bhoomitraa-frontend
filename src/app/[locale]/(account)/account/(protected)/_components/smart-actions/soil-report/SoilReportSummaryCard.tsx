"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, TimeIcon } from "@/icons";
import type {
  SoilReportChanges,
  SoilReportSummary,
} from "@/types/account/cropTimeline";
import { cropButton, cropPrimary } from "../../../crops/_components/CropUi";
import SoilAssessmentImage from "../soil-assessment/SoilAssessmentImage";
import { EvidenceChip, ReportChip, SummaryCountChip } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

const button = "min-h-12";

/** "Since 24 Nov 2026: New: Salinity · No longer found: Hardpan". */
function ChangesLine({ changes }: { changes: SoilReportChanges }) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const names = (items: SoilReportChanges["added"]) =>
    items.map((item) => text.main(item.name)).join(", ");
  return (
    <p className="text-sm text-gray-600 dark:text-gray-300">
      <span className="font-semibold">
        {t("changesSince", { date: text.main(changes.since_label) })}
      </span>{" "}
      {changes.added.length > 0 && (
        <span className="text-warning-700 dark:text-warning-300">
          {t("changesNew", { names: names(changes.added) })}
        </span>
      )}
      {changes.added.length > 0 && changes.removed.length > 0 && " · "}
      {changes.removed.length > 0 && (
        <span className="text-success-700 dark:text-success-300">
          {t("changesRemoved", { names: names(changes.removed) })}
        </span>
      )}
      {!changes.added.length && !changes.removed.length && t("changesNone")}
    </p>
  );
}

/**
 * One assessment's soil report at a glance, with the button that opens or
 * creates it. `timeline`: the panel under the Smart Action tiles (latest
 * assessment, finding chips, changes, All assessments & reports), or, with
 * no saved assessment (`summary` null), View soil report: the crop's report
 * is always there, from a soil test alone or with nothing to go on yet.
 * `banner`: above the saved answers. `history`: the footer row of a history
 * section.
 */
export default function SoilReportSummaryCard({
  summary,
  variant,
  onView,
  onCreate,
  onHistory,
}: {
  summary: SoilReportSummary | null;
  variant: "timeline" | "banner" | "history";
  /** View report (See what to do on the timeline); shown when the report is ready. */
  onView?: () => void;
  /** Create report; shown when the report is missing and can be created. */
  onCreate?: () => void;
  /** All assessments & reports (timeline only). */
  onHistory?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const headingId = useId();
  if (!summary)
    return (
      <section
        aria-labelledby={headingId}
        className="space-y-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900"
      >
        <div>
          <h4
            id={headingId}
            className="font-bold text-gray-950 dark:text-white"
          >
            {t("title")}{" "}
            <span className="font-normal text-gray-500 dark:text-gray-400">
              · {t("titleOther")}
            </span>
          </h4>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t("noAssessmentYet")}
          </p>
        </div>
        {onView && (
          <button
            type="button"
            onClick={onView}
            className={`${cropPrimary} ${button}`}
          >
            {t("viewSoilReport")}
            <ArrowRightIcon
              aria-hidden="true"
              className="size-4 rtl:rotate-180"
            />
          </button>
        )}
      </section>
    );
  const ready = summary.status === "ready";
  const names = [
    summary.top_findings.map((finding) => text.main(finding.name)).join(", "),
    summary.more_count > 0 ? t("more", { count: summary.more_count }) : "",
  ]
    .filter(Boolean)
    .join(" ");
  const findings = !ready
    ? t(variant === "history" ? "savedBeforeReports" : "noReportYet")
    : names || t("nothingFound");
  const action = ready
    ? onView && (
        <button
          type="button"
          onClick={onView}
          className={`${cropPrimary} ${button}`}
        >
          {variant === "timeline" ? (
            <>
              {t("seeWhatToDo")}
              <ArrowRightIcon
                aria-hidden="true"
                className="size-4 rtl:rotate-180"
              />
            </>
          ) : (
            t("viewReport")
          )}
        </button>
      )
    : summary.can_create &&
      onCreate && (
        <button
          type="button"
          onClick={onCreate}
          className={`${variant === "history" ? cropButton : cropPrimary} ${button}`}
        >
          {t("createReport")}
        </button>
      );

  if (variant === "history")
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-b-2xl border-t border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-gray-700 dark:bg-gray-800">
        <p className="min-w-0 flex-1 basis-56 text-sm text-gray-600 dark:text-gray-300">
          {findings}
        </p>
        {action}
      </div>
    );

  if (variant === "banner")
    return (
      <div className="border-success-200 bg-success-25 dark:border-success-800 dark:bg-success-950 flex flex-wrap items-center gap-3 rounded-2xl border p-3">
        <div className="min-w-0 flex-1 basis-64">
          <p className="font-semibold text-gray-950 dark:text-white">
            {t("bannerTitle", { summary: text.main(summary.summary_label) })}
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-300">{findings}</p>
        </div>
        {action}
      </div>
    );

  return (
    <section
      aria-labelledby={headingId}
      className="border-success-200 bg-success-25 dark:border-success-800 dark:bg-success-950 space-y-3 rounded-xl border p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <h4
            id={headingId}
            className="font-bold text-gray-950 dark:text-white"
          >
            {t("title")}{" "}
            <span className="font-normal text-gray-500 dark:text-gray-400">
              · {t("titleOther")}
            </span>
          </h4>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t("fromAssessment", {
              date: text.main(summary.assessed_at_label),
              area: text.main(summary.area_label),
            })}
          </p>
        </div>
        <ReportChip tone="success">{t("latest")}</ReportChip>
        <SummaryCountChip summary={summary} />
      </div>
      {ready && summary.top_findings.length > 0 ? (
        <ul className="flex flex-wrap items-center gap-2">
          {summary.top_findings.map((finding) => (
            <li
              key={finding.soil_problem_id}
              className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white py-1 ps-1 pe-2 dark:border-gray-700 dark:bg-gray-900"
            >
              <SoilAssessmentImage
                imageKey="soil_problem"
                imageUrl={finding.image_url}
                className="size-7"
                sizes="28px"
              />
              <span className="text-sm font-semibold text-gray-900 dark:text-white">
                {text.main(finding.name)}
              </span>
              <EvidenceChip finding={finding} />
            </li>
          ))}
          {summary.more_count > 0 && (
            <li className="text-sm text-gray-500 dark:text-gray-400">
              {t("more", { count: summary.more_count })}
            </li>
          )}
        </ul>
      ) : (
        <p className="text-sm text-gray-700 dark:text-gray-200">{findings}</p>
      )}
      {ready && summary.changes && <ChangesLine changes={summary.changes} />}
      <div className="flex flex-wrap gap-2">
        {action}
        {ready && onHistory && (
          <button
            type="button"
            onClick={onHistory}
            className={`${cropButton} ${button}`}
          >
            <TimeIcon aria-hidden="true" className="size-4" />
            {t("allReports")}
          </button>
        )}
      </div>
    </section>
  );
}
