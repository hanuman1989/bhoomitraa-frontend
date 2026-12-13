"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type {
  SoilReportProblem,
  SoilReportTreatment,
} from "@/types/account/cropTimeline";
import SoilReportProblemCard from "./SoilReportProblemCard";

/**
 * ② Problems: every problem the API lists, each with its own treatments;
 * the first is open. Problems the soil test disagrees with are already here
 * with their message, so `not_confirmed` is not listed again.
 */
export default function SoilReportProblems({
  count,
  problems,
  treatments,
  onHowTo,
}: {
  /** The API's problem count. */
  count: number;
  problems: SoilReportProblem[];
  treatments: Record<string, SoilReportTreatment>;
  onHowTo: (treatmentId: number) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const [open, setOpen] = useState<ReadonlySet<number>>(
    () =>
      new Set(problems.slice(0, 1).map((problem) => problem.soil_problem_id)),
  );
  if (problems.length === 0)
    return (
      <p className="rounded-2xl border border-dashed border-gray-300 p-4 text-gray-700 dark:border-gray-600 dark:text-gray-200">
        {t("noProblems")}
      </p>
    );

  function toggle(id: number) {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-3">
      <p className="text-gray-700 dark:text-gray-200">
        {t("problemsIntro", { count })}
      </p>
      <ul className="space-y-3">
        {problems.map((problem) => (
          <SoilReportProblemCard
            key={problem.soil_problem_id}
            problem={problem}
            treatments={treatments}
            open={open.has(problem.soil_problem_id)}
            onToggle={() => toggle(problem.soil_problem_id)}
            onHowTo={onHowTo}
          />
        ))}
      </ul>
    </div>
  );
}
