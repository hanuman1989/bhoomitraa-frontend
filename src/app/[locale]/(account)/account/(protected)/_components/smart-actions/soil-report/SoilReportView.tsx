"use client";
import { useId, useState } from "react";
import type { SoilReport } from "@/types/account/cropTimeline";
import { CropNotice } from "../../../crops/_components/CropUi";
import SoilReportComparison from "./SoilReportComparison";
import SoilReportHeader from "./SoilReportHeader";
import SoilReportPlan from "./SoilReportPlan";
import SoilReportProblemList from "./SoilReportProblemList";
import SoilReportProblemSection from "./SoilReportProblemSection";
import { SoilReportNoFindings } from "./SoilReportStates";
import { UploadSoilTest } from "./SoilReportTreatmentCard";
import { useReportText } from "./soilReportText";

/**
 * A whole soil report, as the API built it: header, comparison, notices, the
 * problems overview, the plan by time, one section per problem, and what was
 * not checked. Only the first problem starts open.
 */
export default function SoilReportView({
  report,
  onOpenLatest,
  onUploadSoilTest,
  onUpdateReport,
}: {
  report: SoilReport;
  /** From an older report: opens the newest assessment's report. */
  onOpenLatest?: () => void;
  /** Opens the Soil Test smart action; its buttons are hidden without it. */
  onUploadSoilTest?: () => void;
  /** Asks to update the report; offered only when the API allows it. */
  onUpdateReport?: () => void;
}) {
  const text = useReportText();
  const idPrefix = useId();
  const updateReport = report.can_regenerate ? onUpdateReport : undefined;
  const [open, setOpen] = useState<number[]>(() =>
    report.findings.slice(0, 1).map((finding) => finding.index),
  );
  const headingId = (index: number) => `${idPrefix}-problem-${index}`;

  function toggle(index: number) {
    setOpen((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index],
    );
  }

  /** Opens a problem and moves to its heading (overview and reference rows). */
  function showProblem(index: number) {
    setOpen((current) =>
      current.includes(index) ? current : [...current, index],
    );
    const heading = document.getElementById(headingId(index));
    if (!heading) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  return (
    <div className="space-y-6">
      <SoilReportHeader
        report={report}
        onOpenLatest={onOpenLatest}
        onUpdateReport={updateReport}
      />
      {report.comparison && (
        <SoilReportComparison comparison={report.comparison} />
      )}
      {report.missing_notice && (
        <CropNotice warning>{text.main(report.missing_notice)}</CropNotice>
      )}
      {report.no_findings && (
        <SoilReportNoFindings noFindings={report.no_findings} />
      )}
      {report.findings.length > 0 && (
        <SoilReportProblemList
          findings={report.findings}
          onSelect={showProblem}
        />
      )}
      {report.plan.length > 0 && (
        <SoilReportPlan plan={report.plan} note={report.plan_note} />
      )}
      {report.findings.map((finding) => (
        <SoilReportProblemSection
          key={finding.index}
          finding={finding}
          headingId={headingId(finding.index)}
          open={open.includes(finding.index)}
          onToggle={() => toggle(finding.index)}
          onShowProblem={showProblem}
          onUploadSoilTest={onUploadSoilTest}
          onUpdateReport={updateReport}
        />
      ))}
      <section className="space-y-2 rounded-2xl border border-dashed border-gray-300 p-4 dark:border-gray-600">
        <h3 className="font-bold text-gray-950 dark:text-white">
          {text.main(report.not_checked.title)}
        </h3>
        <p className="text-sm text-gray-700 dark:text-gray-200">
          {text.main(report.not_checked.text)}
        </p>
        {onUploadSoilTest && (
          <>
            <p className="text-sm text-gray-700 dark:text-gray-200">
              {text.main(report.soil_test_cta.text)}
            </p>
            <UploadSoilTest onClick={onUploadSoilTest} />
          </>
        )}
      </section>
      <p className="text-theme-xs text-gray-500 dark:text-gray-400">
        {text.main(report.disclaimer)}
      </p>
    </div>
  );
}
