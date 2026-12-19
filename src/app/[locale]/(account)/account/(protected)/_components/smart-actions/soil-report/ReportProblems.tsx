"use client";
import { useTranslations } from "next-intl";
import { CheckLineIcon } from "@/icons";
import type {
  SoilReportProblem,
  SoilReportTreatment,
} from "@/types/account/soilReport";
import { ReportEmpty } from "./ReportSection";

const evidenceTones: Record<string, string> = {
  confirmed_by_test:
    "bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300",
  needs_check:
    "bg-warning-50 text-warning-800 dark:bg-warning-950 dark:text-warning-300",
  ruled_out_by_test:
    "bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300",
};
const neutralTone =
  "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200";

function Treatment({ treatment }: { treatment: SoilReportTreatment }) {
  return (
    <li className="flex items-start gap-2">
      <CheckLineIcon
        aria-hidden="true"
        className="text-success-700 dark:text-success-300 mt-0.5 size-4 shrink-0"
      />
      <div className="min-w-0 text-sm">
        <p className="font-semibold text-gray-950 dark:text-white">
          {treatment.name}
        </p>
        <p className="text-gray-600 dark:text-gray-300">
          {treatment.timing_label}
        </p>
        {treatment.amount_note_label && (
          <p className="text-warning-800 dark:text-warning-300">
            {treatment.amount_note_label}
          </p>
        )}
      </div>
    </li>
  );
}

/** One problem: evidence chips, where it came from, the reason and its fixes. */
function Problem({ problem }: { problem: SoilReportProblem }) {
  return (
    <article
      data-ruled-out={problem.ruled_out}
      className={`space-y-2 rounded-2xl border border-gray-200 p-3 dark:border-gray-700 ${problem.ruled_out ? "bg-gray-50 dark:bg-gray-800/50" : ""}`}
    >
      <h4 className="text-sm font-bold text-gray-950 dark:text-white">
        {problem.name}
      </h4>
      <ul className="flex flex-wrap gap-1.5">
        {problem.evidence_labels.map((label, index) => (
          <li
            key={label}
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${evidenceTones[problem.evidence[index]] ?? neutralTone}`}
          >
            {label}
          </li>
        ))}
      </ul>
      {problem.from && (
        <p className="text-sm text-gray-700 dark:text-gray-300">
          {problem.from}
        </p>
      )}
      {problem.reason && (
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {problem.reason}
        </p>
      )}
      {!problem.ruled_out && problem.treatments.length > 0 && (
        <ul className="space-y-2 border-t border-gray-100 pt-2 dark:border-gray-800">
          {problem.treatments.map((treatment) => (
            <Treatment key={treatment.id} treatment={treatment} />
          ))}
        </ul>
      )}
    </article>
  );
}

/**
 * The API's problems in its order. A ruled-out problem keeps its reason and
 * shows no treatments. Without an assessment there is nothing to find yet.
 */
export default function ReportProblems({
  problems,
  hasAssessment,
}: {
  problems: SoilReportProblem[];
  hasAssessment: boolean;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  if (!problems.length)
    return (
      <ReportEmpty>
        {hasAssessment ? t("noProblems") : t("problemsNeedAssessment")}
      </ReportEmpty>
    );
  return (
    <div className="space-y-3">
      {problems.map((problem) => (
        <Problem key={problem.id} problem={problem} />
      ))}
    </div>
  );
}
