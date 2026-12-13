"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { InfoIcon, RefreshIcon } from "@/icons";
import type { SoilReport } from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";
import { useReportText } from "./soilReportText";

const button = `${cropButton} min-h-12 bg-white dark:bg-gray-900`;

function Banner({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      role="status"
      className="border-blue-light-200 bg-blue-light-50 text-blue-light-900 dark:border-blue-light-800 dark:bg-blue-light-950 dark:text-blue-light-100 flex flex-wrap items-center gap-3 rounded-2xl border p-3"
    >
      <p className="flex min-w-0 flex-1 basis-56 items-start gap-2">
        <InfoIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <span>{children}</span>
      </p>
      {action}
    </div>
  );
}

/**
 * The API's notices, each only when present: an old report (`update_notice`)
 * and new information (`newer_evidence_notice`) with Update report, an older
 * report with Open latest report, and the old soil test note.
 */
export default function SoilReportNotices({
  report,
  onUpdateReport,
  onOpenLatest,
}: {
  report: SoilReport;
  /** Offered only when the report can be updated. */
  onUpdateReport?: () => void;
  onOpenLatest?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const update = onUpdateReport && (
    <button type="button" onClick={onUpdateReport} className={button}>
      <RefreshIcon aria-hidden="true" className="size-4" />
      {text.main(report.regenerate_texts.button) || t("updateReport")}
    </button>
  );
  const newer = report.newer_evidence_available
    ? report.newer_evidence_notice
    : null;
  return (
    <>
      {report.update_notice && (
        <Banner action={update}>{text.main(report.update_notice)}</Banner>
      )}
      {newer && (
        <Banner action={report.update_notice ? undefined : update}>
          {text.main(newer)}
        </Banner>
      )}
      {report.older_notice && (
        <Banner
          action={
            onOpenLatest && (
              <button type="button" onClick={onOpenLatest} className={button}>
                {t("openLatest")}
              </button>
            )
          }
        >
          {text.main(report.older_notice)}
        </Banner>
      )}
      {report.soil.old_test_note && (
        <Banner>{text.main(report.soil.old_test_note)}</Banner>
      )}
    </>
  );
}
