"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { SoilReport } from "@/types/account/cropTimeline";
import SoilReportCounts from "./SoilReportCounts";
import SoilReportListenButton from "./SoilReportListenButton";
import { useReportText } from "./soilReportText";

/**
 * The top of a report: its version ("Version 2 · 9 Dec 2026", or Live
 * report), the notices (`children`), what it is made from (📝 assessment,
 * 🧪 soil test), the three counts and Listen.
 */
export default function SoilReportHeader({
  report,
  children,
}: {
  report: SoilReport;
  children?: ReactNode;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const version =
    report.version_label === "live"
      ? t("liveReport")
      : t("versionLine", {
          revision: report.revision ?? 1,
          date: text.main(report.generated_at_label),
        });
  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500 dark:text-gray-400">{version}</p>
      {children}
      <p className="text-base font-semibold text-gray-900 dark:text-white">
        <span aria-hidden="true">
          {report.basis === "assessment" ? "📝 " : "🧪 "}
        </span>
        {text.main(report.basis_line)}
      </p>
      <SoilReportCounts
        counts={report.counts}
        labels={report.counts_labels}
        size="lg"
      />
      <SoilReportListenButton
        text={text.main(report.listen_text)}
        label={t("listenReport")}
      />
    </div>
  );
}
