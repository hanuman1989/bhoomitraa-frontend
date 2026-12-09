"use client";
import { useTranslations } from "next-intl";
import { AlertIcon, RefreshIcon } from "@/icons";
import type { SoilReport } from "@/types/account/cropTimeline";
import { cropButton, cropPrimary } from "../../../crops/_components/CropUi";
import { ReportChip } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

const bannerTone =
  "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200";

/**
 * The top of the report: the older-report notice, the title in both
 * languages, then "Version n · date" for a saved report, or the Live report
 * label (no version, no history). A saved report built before newer
 * information shows the banner with Update report.
 */
export default function SoilReportHeader({
  report,
  onOpenLatest,
  onUpdateReport,
}: {
  report: SoilReport;
  /** Opens the newest assessment's report from an older one. */
  onOpenLatest?: () => void;
  /** Update report; the banner's button is hidden without it. */
  onUpdateReport?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const live = report.version_label === "live";
  return (
    <div className="space-y-3">
      {!report.is_latest && report.older_notice && (
        <div
          className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${bannerTone}`}
        >
          <AlertIcon aria-hidden="true" className="size-5 shrink-0" />
          <p className="min-w-0 flex-1 basis-56 text-sm font-semibold">
            {text.main(report.older_notice)}
          </p>
          {onOpenLatest && (
            <button
              type="button"
              onClick={onOpenLatest}
              className={`${cropButton} min-h-12 bg-white dark:bg-gray-900`}
            >
              {t("openLatest")}
            </button>
          )}
        </div>
      )}
      <div>
        <h3 className="text-xl font-bold text-gray-950 dark:text-white">
          {text.main(report.title)}
        </h3>
        <p className="text-gray-500 dark:text-gray-400">
          {text.other(report.title)}
        </p>
        {live ? (
          <p className="mt-1">
            <ReportChip tone="info">{t("liveReport")}</ReportChip>
          </p>
        ) : (
          report.revision !== null && (
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              {t("versionLine", {
                revision: report.revision,
                date: text.main(report.generated_at_label),
              })}
            </p>
          )
        )}
      </div>
      {!live &&
        report.newer_evidence_available &&
        report.newer_evidence_notice && (
          <div
            className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${bannerTone}`}
          >
            <AlertIcon aria-hidden="true" className="size-5 shrink-0" />
            <p className="min-w-0 flex-1 basis-56 font-semibold">
              {text.main(report.newer_evidence_notice)}
            </p>
            {onUpdateReport && (
              <button
                type="button"
                onClick={onUpdateReport}
                className={`${cropPrimary} min-h-12 max-sm:w-full`}
              >
                <RefreshIcon aria-hidden="true" className="size-4" />
                {text.main(report.regenerate_texts.button)}
              </button>
            )}
          </div>
        )}
    </div>
  );
}
