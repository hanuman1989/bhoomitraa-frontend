"use client";
import { useId } from "react";
import type {
  SoilReport,
  SoilReportSections,
} from "@/types/account/cropTimeline";
import SoilReportBasis from "./SoilReportBasis";
import SoilReportDetails from "./SoilReportDetails";
import SoilReportFertilizer from "./SoilReportFertilizer";
import SoilReportHeader from "./SoilReportHeader";
import SoilReportNextActions from "./SoilReportNextActions";
import SoilReportProblems from "./SoilReportProblems";
import SoilReportSection, {
  sectionHeadingId,
  showHeading,
} from "./SoilReportSection";
import SoilReportSoilCondition from "./SoilReportSoilCondition";
import SoilReportTechnical from "./SoilReportTechnical";
import SoilReportTreatments from "./SoilReportTreatments";
import SoilReportWhatToDo from "./SoilReportWhatToDo";
import { useReportText } from "./soilReportText";

type Section = SoilReportSections[keyof SoilReportSections];

/**
 * A whole soil report, as the API built it: the header line, "What to do?",
 * then the 8 sections in the API's order (an empty one shows its empty state)
 * and the disclaimer. It never fetches; the screen passes the actions.
 */
export default function SoilReportView({
  report,
  onHowTo,
  onOpenLatest,
  onOpenSoilTest,
  onNewAssessment,
  onUpdateReport,
  onRefresh,
}: {
  report: SoilReport;
  /** Opens a treatment's How to do it sheet. */
  onHowTo: (treatmentId: number) => void;
  /** From an older report: opens the newest assessment's report. */
  onOpenLatest?: () => void;
  /** Opens the Soil Test smart action; its buttons are hidden without it. */
  onOpenSoilTest?: () => void;
  onNewAssessment?: () => void;
  /** Asks to update a saved report; offered only when the API allows it. */
  onUpdateReport?: () => void;
  /** Reloads a live report. */
  onRefresh?: () => void;
}) {
  const text = useReportText();
  const idPrefix = useId();
  const sectionId = (key: Section["key"]) => `${idPrefix}-${key}`;
  const updateReport = report.can_regenerate ? onUpdateReport : undefined;
  const { sections } = report;
  const soilTestAction = sections.next_actions.actions.find(
    (action) =>
      action.available &&
      (action.key === "add_soil_test" || action.key === "review_soil_test"),
  );

  function content(section: Section) {
    switch (section.key) {
      case "header":
        return <SoilReportDetails section={section} />;
      case "basis":
        return (
          <SoilReportBasis
            section={section}
            soilTestAction={soilTestAction}
            onOpenSoilTest={onOpenSoilTest}
          />
        );
      case "soil_condition":
        return (
          <SoilReportSoilCondition
            section={section}
            missingNotice={report.missing_notice}
          />
        );
      case "problems":
        return <SoilReportProblems section={section} />;
      case "treatments":
        return (
          <SoilReportTreatments
            section={section}
            treatments={report.treatments}
            findings={sections.problems.findings}
            onHowTo={onHowTo}
            onOpenSoilTest={onOpenSoilTest}
            onUpdateReport={updateReport}
          />
        );
      case "fertilizer":
        return (
          <SoilReportFertilizer
            section={section}
            onUpdateReport={updateReport}
          />
        );
      case "next_actions":
        return (
          <SoilReportNextActions
            section={section}
            live={report.version_label === "live"}
            updateHint={report.regenerate_texts.hint}
            onOpenSoilTest={onOpenSoilTest}
            onNewAssessment={onNewAssessment}
            onUpdateReport={updateReport}
            onRefresh={onRefresh}
          />
        );
      case "technical":
        return <SoilReportTechnical section={section} />;
    }
  }

  return (
    <div className="space-y-6">
      <SoilReportHeader
        report={report}
        onOpenLatest={onOpenLatest}
        onUpdateReport={updateReport}
      />
      <SoilReportWhatToDo
        summary={report.summary}
        findings={report.findings}
        onHowTo={onHowTo}
        onShowSection={(key) => showHeading(sectionHeadingId(sectionId(key)))}
      />
      {Object.values(sections)
        .sort((first: Section, second: Section) => first.number - second.number)
        .map((section: Section) => (
          <SoilReportSection
            key={section.key}
            id={sectionId(section.key)}
            number={section.number}
            title={section.title}
            emptyState={section.empty_state}
          >
            {content(section)}
          </SoilReportSection>
        ))}
      <p className="text-theme-xs text-gray-500 dark:text-gray-400">
        {text.main(report.disclaimer)}
      </p>
    </div>
  );
}
