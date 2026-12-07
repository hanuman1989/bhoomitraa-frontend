"use client";
import { useTranslations } from "next-intl";
import { ArrowRightIcon } from "@/icons";
import type { SoilReportFinding } from "@/types/account/cropTimeline";
import SoilAssessmentImage from "../soil-assessment/SoilAssessmentImage";
import { EvidenceChip, PriorityChip } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

/** "Problems found": one row per finding that moves to its section below. */
export default function SoilReportProblemList({
  findings,
  onSelect,
}: {
  findings: SoilReportFinding[];
  /** Opens the finding's section, scrolls to it and focuses its heading. */
  onSelect: (index: number) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-bold text-gray-950 dark:text-white">
        {t("problemsFound")}
      </h3>
      <ul className="divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
        {findings.map((finding) => (
          <li key={finding.index}>
            <button
              type="button"
              onClick={() => onSelect(finding.index)}
              className="focus-visible:outline-success-600 flex min-h-14 w-full items-center gap-3 p-3 text-start transition hover:bg-gray-50 focus-visible:outline-2 focus-visible:-outline-offset-2 dark:hover:bg-gray-800"
            >
              <SoilAssessmentImage
                imageKey="soil_problem"
                imageUrl={finding.image_url}
                className="size-11"
                sizes="44px"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-gray-950 dark:text-white">
                  {text.main(finding.name)}
                </span>
                <span className="block text-sm text-gray-500 dark:text-gray-400">
                  {text.other(finding.name)}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-1.5">
                  <PriorityChip finding={finding} />
                  <EvidenceChip finding={finding} />
                  <span className="text-theme-xs text-gray-500 dark:text-gray-400">
                    {t("treatmentsCount", { count: finding.treatments_count })}
                  </span>
                </span>
              </span>
              <ArrowRightIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-gray-400 rtl:rotate-180"
              />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
