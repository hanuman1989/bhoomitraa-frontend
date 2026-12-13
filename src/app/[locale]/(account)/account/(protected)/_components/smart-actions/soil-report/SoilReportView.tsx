"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import type { SoilReport } from "@/types/account/cropTimeline";
import SoilReportFertilizer from "./SoilReportFertilizer";
import SoilReportHeader from "./SoilReportHeader";
import SoilReportJumpBar, { type ReportSectionKey } from "./SoilReportJumpBar";
import SoilReportNextSteps, {
  type SoilReportNextHandlers,
} from "./SoilReportNextSteps";
import SoilReportNotices from "./SoilReportNotices";
import SoilReportProblems from "./SoilReportProblems";
import SoilReportSection from "./SoilReportSection";
import SoilReportTechnical from "./SoilReportTechnical";
import SoilReportYourSoil from "./SoilReportYourSoil";

/**
 * A whole soil report, top to bottom as prototype v7: the version, notices,
 * what it is made from, the three counts and Listen, the jump bar, ① Your soil, ②
 * Problems with their treatments, ③ Fertilizer, ④ What next and Technical
 * details. It never fetches; the screen passes the actions. Update report is
 * offered only for a saved report the API lets update.
 */
export default function SoilReportView({
  report,
  onOpenLatest,
  onUpdateReport,
  ...next
}: {
  report: SoilReport;
  /** From an older report: opens the newest assessment's report. */
  onOpenLatest?: () => void;
} & SoilReportNextHandlers) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const idPrefix = useId();
  const sectionId = (key: ReportSectionKey) => `${idPrefix}-${key}`;
  const updateReport =
    report.can_regenerate && report.actions.update === "update"
      ? onUpdateReport
      : undefined;
  const section = (key: ReportSectionKey, number: number) => ({
    id: sectionId(key),
    number,
    title: t(`sections.${key}.title`),
  });

  return (
    <div className="space-y-5">
      <SoilReportHeader report={report}>
        <SoilReportNotices
          report={report}
          onUpdateReport={updateReport}
          onOpenLatest={onOpenLatest}
        />
      </SoilReportHeader>
      <SoilReportJumpBar sectionId={sectionId} />
      <SoilReportSection {...section("soil", 1)}>
        <SoilReportYourSoil soil={report.soil} />
      </SoilReportSection>
      <SoilReportSection {...section("problems", 2)}>
        <SoilReportProblems
          count={report.counts.problems}
          problems={report.problems}
          treatments={report.treatments}
          onHowTo={next.onHowTo}
        />
      </SoilReportSection>
      <SoilReportSection {...section("fertilizer", 3)}>
        <SoilReportFertilizer fertilizer={report.fertilizer} />
      </SoilReportSection>
      <SoilReportSection {...section("next", 4)}>
        <SoilReportNextSteps
          report={report}
          {...next}
          onUpdateReport={updateReport}
        />
      </SoilReportSection>
      <SoilReportTechnical technical={report.technical} lab={report.soil.lab} />
    </div>
  );
}
