"use client";
import { useTranslations } from "next-intl";
import type { SoilReport } from "@/types/account/soilReport";
import ReportAssessment from "./ReportAssessment";
import ReportContext from "./ReportContext";
import ReportFertilizer from "./ReportFertilizer";
import ReportNext from "./ReportNext";
import ReportProblems from "./ReportProblems";
import ReportSection, { type SoilReportOpeners } from "./ReportSection";
import ReportSoilTest from "./ReportSoilTest";
import ReportTechnical from "./ReportTechnical";
import ReportTodo from "./ReportTodo";

/**
 * The full Soil Report, each section from its API block, in this order:
 * context and basis, what to do, the assessment, the soil test, problems and
 * fixes, fertilizer, what next, and the technical details (collapsed).
 */
export default function SoilReportContent({
  report,
  openers,
}: {
  report: SoilReport;
  openers: SoilReportOpeners;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  return (
    <div className="space-y-6">
      <ReportContext context={report.context} basis={report.basis} />
      {report.todo.length > 0 && (
        <ReportSection title={t("todoHeading")}>
          <ReportTodo todo={report.todo} />
        </ReportSection>
      )}
      <ReportSection title={t("assessmentHeading")}>
        <ReportAssessment
          assessment={report.assessment}
          onAdd={openers.soil_assessment}
        />
      </ReportSection>
      <ReportSection title={t("soilTestHeading")}>
        <ReportSoilTest
          soilTest={report.soil_test}
          evidence={report.evidence.soil_test}
          onAdd={openers.soil_test}
        />
      </ReportSection>
      <ReportSection title={t("problemsHeading")}>
        <ReportProblems
          problems={report.problems}
          hasAssessment={report.assessment !== null}
        />
      </ReportSection>
      <ReportSection title={t("fertilizerHeading")}>
        <ReportFertilizer fertilizer={report.fertilizer} />
      </ReportSection>
      {(openers.soil_test || openers.soil_assessment) && (
        <ReportSection title={t("nextHeading")}>
          <ReportNext evidence={report.evidence} openers={openers} />
        </ReportSection>
      )}
      <ReportTechnical rows={report.technical} />
    </div>
  );
}
