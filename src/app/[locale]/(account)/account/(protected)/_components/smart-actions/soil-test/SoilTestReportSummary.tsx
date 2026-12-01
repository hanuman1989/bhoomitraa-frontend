"use client";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  AlertIcon,
  CheckCircleIcon,
  PlusIcon,
  ScanEyeIcon,
  SproutIcon,
} from "@/icons";
import type {
  SoilTestParameter,
  SoilTestResult,
  SoilTestSmartAction,
} from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";
import SoilTestParameterIcon from "./SoilTestParameterIcon";
import SoilTestReportCard from "./SoilTestReportCard";

/** One saved result as a tile: badge, both labels, the value as reported and its unit. */
function ResultTile({
  result,
  parameter,
}: {
  result: SoilTestResult;
  parameter: SoilTestParameter | undefined;
}) {
  return (
    <li className="bg-success-25 dark:bg-success-950 flex flex-col items-center gap-1 rounded-2xl p-3 text-center">
      <SoilTestParameterIcon parameter={parameter} />
      <p className="text-sm font-semibold text-gray-950 dark:text-white">
        {result.short_label}
      </p>
      <p className="text-xs text-gray-600 dark:text-gray-300">
        {result.other_short_label}
      </p>
      <p className="text-success-800 dark:text-success-200 mt-1 text-2xl font-bold break-all">
        {result.display_value}
        {result.unit_label && (
          <span className="ms-1 text-sm font-medium text-gray-600 dark:text-gray-300">
            {result.unit_label}
          </span>
        )}
      </p>
    </li>
  );
}

/** A notice about the report's reading, with the button that opens it. */
function ReadingBanner({
  icon,
  text,
  otherText,
  action,
  warning,
  onAction,
}: {
  icon: ReactNode;
  text: string;
  otherText: string;
  action: string;
  warning: boolean;
  onAction: () => void;
}) {
  return (
    <div
      role="status"
      className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${warning ? "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200" : "border-blue-light-200 bg-blue-light-50 text-blue-light-800 dark:border-blue-light-800 dark:text-blue-light-200 dark:bg-gray-800"}`}
    >
      <span className="flex flex-1 items-start gap-3">
        {icon}
        <span>
          <span className="block font-semibold">{text}</span>
          <span className="block text-sm">{otherText}</span>
        </span>
      </span>
      <button
        type="button"
        onClick={onAction}
        className={`${cropButton} min-h-11`}
      >
        {action}
      </button>
    </div>
  );
}

/**
 * The report shown for this crop: the API's banner, the report card and its
 * saved primary results, in registry order. Missing results are not shown as
 * tiles; no value is rated. While the report is being read, or its read values
 * wait for the farmer's check, a banner opens that screen (`onOpenReading`). A
 * report with only files can be read on request (`onReadValues`) when the API
 * allows it.
 */
export default function SoilTestReportSummary({
  data,
  onViewReport,
  onAttach,
  onAddResults,
  onOpenReading,
  onReadValues,
}: {
  data: SoilTestSmartAction;
  onViewReport: () => void;
  onAttach: () => void;
  onAddResults: () => void;
  onOpenReading?: () => void;
  onReadValues?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const report = data.displayed_report;
  if (!report) return null;
  const parameter = (code: string) =>
    data.parameters.find((item) => item.code === code);
  // Reports saved before reading existed may come without it.
  const reading = report.extraction?.status;
  return (
    <div className="space-y-4">
      {data.banner && (
        <div
          role="status"
          className="bg-success-50 dark:bg-success-950 flex items-center gap-3 rounded-2xl p-4"
        >
          <CheckCircleIcon
            aria-hidden="true"
            className="text-success-700 dark:text-success-300 size-8 shrink-0"
          />
          <div>
            <p className="text-success-800 dark:text-success-200 text-lg font-bold">
              {data.banner.text}
            </p>
            <p className="text-sm text-gray-700 dark:text-gray-200">
              {data.banner.other_text}
            </p>
          </div>
        </div>
      )}
      {reading === "review_required" &&
        data.permissions.can_edit_results &&
        onOpenReading && (
          <ReadingBanner
            icon={<AlertIcon aria-hidden="true" className="size-6 shrink-0" />}
            text={t("summary.pendingReview")}
            otherText={t("summary.pendingReviewOther")}
            action={t("summary.reviewValues")}
            warning
            onAction={onOpenReading}
          />
        )}
      {(reading === "pending" || reading === "processing") && onOpenReading && (
        <ReadingBanner
          icon={<ScanEyeIcon aria-hidden="true" className="size-6 shrink-0" />}
          text={t("summary.readingBanner")}
          otherText={t("summary.readingBannerOther")}
          action={t("summary.viewProgress")}
          warning={false}
          onAction={onOpenReading}
        />
      )}
      {report.applicability === "uncertain" && (
        <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200">
          {report.applicability_note}
        </p>
      )}
      <SoilTestReportCard
        report={report}
        canAttach={data.permissions.can_add_report}
        onViewReport={onViewReport}
        onAttach={onAttach}
      />
      <section aria-labelledby="soil-test-results" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="soil-test-results"
            className="flex flex-wrap items-center gap-2 text-lg font-bold text-gray-950 dark:text-white"
          >
            <SproutIcon
              aria-hidden="true"
              className="text-success-700 dark:text-success-300 size-5"
            />
            {t("resultsHeading")}
            <span className="text-base font-normal text-gray-500 dark:text-gray-400">
              {t("resultsHeadingOther")}
            </span>
          </h3>
          {report.results_count > 0 && (
            <span className="bg-success-50 text-success-800 dark:bg-success-950 dark:text-success-200 rounded-full px-3 py-1 text-sm font-semibold">
              {t("parametersCount", { count: report.results_count })}
            </span>
          )}
        </div>
        {report.results_count === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl bg-gray-50 p-4 dark:bg-gray-800">
            <div>
              <p className="font-semibold text-gray-950 dark:text-white">
                {t("noResults")}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {t("noResultsOther")}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {report.extraction?.can_start && onReadValues && (
                <button
                  type="button"
                  onClick={onReadValues}
                  className={`${cropButton} min-h-11`}
                >
                  <ScanEyeIcon aria-hidden="true" className="size-4" />
                  {t("summary.readValues")}
                </button>
              )}
              {data.permissions.can_edit_results && (
                <button
                  type="button"
                  onClick={onAddResults}
                  className={`${cropButton} min-h-11`}
                >
                  <PlusIcon aria-hidden="true" className="size-4" />
                  {t("addResults")}
                </button>
              )}
            </div>
          </div>
        ) : report.primary_results.length === 0 ? (
          <p className="rounded-2xl bg-gray-50 p-4 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200">
            {t("onlyMoreResults")}
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {report.primary_results.map((result) => (
              <ResultTile
                key={result.code}
                result={result}
                parameter={parameter(result.code)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
