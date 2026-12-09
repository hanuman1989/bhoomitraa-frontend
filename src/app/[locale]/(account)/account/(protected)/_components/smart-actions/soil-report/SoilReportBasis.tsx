"use client";
import { FlaskConicalIcon } from "@/icons";
import type {
  SoilReportBasisSection,
  SoilReportNextAction,
} from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";
import { ReportChip, type ReportChipTone } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

const basisTones: Record<SoilReportBasisSection["basis"], ReportChipTone> = {
  combined: "success",
  assessment_only: "info",
  lab_only: "info",
  limited: "gray",
};

/**
 * Section 2, what the report is based on: the badge and its sentence, and how
 * the soil test took part (saved but not usable is never shown as used).
 * Add soil test (optional) or Review soil test opens the Soil Test.
 */
export default function SoilReportBasis({
  section,
  soilTestAction,
  onOpenSoilTest,
}: {
  section: SoilReportBasisSection;
  /** Add soil test or Review soil test, when the API offers one. */
  soilTestAction?: SoilReportNextAction;
  onOpenSoilTest?: () => void;
}) {
  const text = useReportText();
  const usage = section.soil_test;
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <ReportChip tone={basisTones[section.basis] ?? "gray"}>
          {text.main(section.label)}
        </ReportChip>
        <p className="text-gray-800 dark:text-gray-100">
          {text.main(section.sentence)}
        </p>
      </div>
      {usage.label && (
        <p
          className={`rounded-xl border p-3 text-sm ${usage.state === "used" ? "border-success-200 bg-success-25 text-success-800 dark:border-success-800 dark:bg-success-950 dark:text-success-200" : "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200"}`}
        >
          {text.main(usage.label)}
        </p>
      )}
      {section.soil_test_note && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {text.main(section.soil_test_note)}
        </p>
      )}
      {soilTestAction && onOpenSoilTest && (
        <button
          type="button"
          onClick={onOpenSoilTest}
          className={`${cropButton} min-h-12`}
        >
          <FlaskConicalIcon aria-hidden="true" className="size-5" />
          {text.main(soilTestAction.label)}
        </button>
      )}
    </div>
  );
}
