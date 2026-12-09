"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import type {
  SoilReportProblemsSection,
  SoilReportText,
  SoilReportTreatment,
  SoilReportTreatmentsSection,
} from "@/types/account/cropTimeline";
import { CropNotice } from "../../../crops/_components/CropUi";
import { showHeading } from "./SoilReportSection";
import SoilReportTreatmentCard from "./SoilReportTreatmentCard";
import { useReportText } from "./soilReportText";

/**
 * Section 5, the soil treatments, grouped by problem as the API lists them
 * (`by_problem`). Each item points at its card in the report's `treatments`.
 * A treatment is described once, where the API gives its card; anywhere
 * else it is a row that moves there (and a reference with no card to move to
 * shows the card). A problem the soil test disagrees with shows the API's
 * note above its treatments.
 */
export default function SoilReportTreatments({
  section,
  treatments,
  findings,
  onHowTo,
  onOpenSoilTest,
  onUpdateReport,
}: {
  section: SoilReportTreatmentsSection;
  /** The report's treatment cards, keyed by id. */
  treatments: Record<string, SoilReportTreatment>;
  /** Section 4's findings: each treatment's owner and each problem's soil-test note. */
  findings: SoilReportProblemsSection["findings"];
  onHowTo: (treatmentId: number) => void;
  onOpenSoilTest?: () => void;
  onUpdateReport?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const idPrefix = useId();
  const headingId = (problemId: number) =>
    `${idPrefix}-treatments-${problemId}`;
  // Where each card is shown: a second item for it is a reference row, never a second card.
  const described = new Map<
    number,
    { soil_problem_id: number; name: SoilReportText }
  >();
  return (
    <div className="space-y-5">
      {section.by_problem.map((problem) => {
        const finding = findings.find(
          (item) => item.soil_problem_id === problem.soil_problem_id,
        );
        return (
          <div key={problem.soil_problem_id} className="space-y-3">
            <h4
              id={headingId(problem.soil_problem_id)}
              tabIndex={-1}
              className="scroll-mt-4 font-bold text-gray-950 focus:outline-none dark:text-white"
            >
              {t("treatmentsFor", { problem: text.main(problem.name) })}
            </h4>
            {finding?.evidence === "requires_confirmation" &&
              finding.lab_note && (
                <CropNotice warning>{text.main(finding.lab_note)}</CropNotice>
              )}
            {problem.groups.map((group) => (
              <div key={group.recommendation_type} className="space-y-2">
                <p className="text-sm font-bold text-gray-800 dark:text-gray-100">
                  {text.main(group.label)}
                </p>
                <ul className="space-y-2">
                  {group.items.map((item) => {
                    const treatment = treatments[item.treatment_id];
                    if (!treatment) return null;
                    const owner =
                      described.get(item.treatment_id) ??
                      (item.reference
                        ? findings.find(
                            (other) =>
                              other.index === treatment.owner_finding_index,
                          )
                        : undefined);
                    if (!owner) described.set(item.treatment_id, problem);
                    return (
                      <li key={item.treatment_id}>
                        <SoilReportTreatmentCard
                          treatment={treatment}
                          describedUnder={owner?.name}
                          onShowProblem={() =>
                            owner &&
                            showHeading(headingId(owner.soil_problem_id))
                          }
                          onHowTo={onHowTo}
                          onOpenSoilTest={onOpenSoilTest}
                          onUpdateReport={onUpdateReport}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
