"use client";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@/icons";
import type {
  SoilReportProblem,
  SoilReportTreatment,
} from "@/types/account/cropTimeline";
import { EvidenceChip, ReportChip } from "./SoilReportChips";
import SoilReportTreatmentCard from "./SoilReportTreatmentCard";
import { useReportText } from "./soilReportText";

const colours = {
  red: "border-s-error-500 dark:border-s-error-400",
  amber: "border-s-warning-400 dark:border-s-warning-500",
} as const;

const detailKeys = [
  ["causes", "causes"],
  ["crop_impact", "cropImpact"],
  ["signs", "signs"],
  ["how_to_confirm", "howToConfirm"],
] as const;

/** More about this problem: causes, effect on the crop, signs, how to confirm. */
function ProblemDetails({ problem }: { problem: SoilReportProblem }) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const details = detailKeys.filter(([key]) => problem.details[key]);
  if (details.length === 0) return null;
  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((shown) => !shown)}
        className="text-success-700 hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-300 dark:hover:bg-success-950 inline-flex min-h-12 items-center gap-2 rounded-lg px-2 font-semibold focus-visible:outline-2"
      >
        {t("moreAboutProblem")}
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-4 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <dl id={panelId} className="grid gap-3 sm:grid-cols-2">
          {details.map(([key, label]) => (
            <div key={key}>
              <dt className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                {t(`details.${label}`)}
              </dt>
              <dd className="whitespace-pre-line text-gray-800 dark:text-gray-100">
                {text.main(problem.details[key])}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/**
 * One problem as an accordion card: closed, its number, name, meaning and
 * tags; open, the soil test's message, why it is shown, its treatments in
 * the given order (a repeated one is one "explained above" line) and More
 * about this problem.
 */
export default function SoilReportProblemCard({
  problem,
  treatments,
  open,
  onToggle,
  onHowTo,
}: {
  problem: SoilReportProblem;
  treatments: Record<string, SoilReportTreatment>;
  open: boolean;
  onToggle: () => void;
  onHowTo: (treatmentId: number) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const panelId = useId();
  return (
    <li
      className={`rounded-2xl border border-s-4 border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900 ${colours[problem.colour] ?? colours.amber}`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="focus-visible:outline-success-600 flex min-h-12 w-full items-start gap-3 rounded-2xl p-3 text-start focus-visible:outline-2"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gray-900 text-sm font-bold text-white dark:bg-white dark:text-gray-900">
          {problem.number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold text-gray-950 dark:text-white">
            {text.main(problem.name)}
          </span>
          {problem.meaning && (
            <span className="block text-sm text-gray-600 dark:text-gray-300">
              {text.main(problem.meaning)}
            </span>
          )}
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            <EvidenceChip
              evidence={problem.evidence}
              label={problem.evidence_label}
            />
            <ReportChip>
              {t("treatmentCount", { count: problem.treatments.length })}
            </ReportChip>
          </span>
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`mt-1 size-5 shrink-0 text-gray-500 transition dark:text-gray-400 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div id={panelId} className="space-y-3 px-3 pb-3">
          {problem.message && (
            <p className="border-blue-light-200 bg-blue-light-50 text-blue-light-900 dark:border-blue-light-800 dark:bg-blue-light-950 dark:text-blue-light-100 rounded-xl border p-3 text-sm">
              {text.main(problem.message)}
            </p>
          )}
          {problem.why.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="text-gray-600 dark:text-gray-300">
                {t("whyTitle")}
              </span>
              {problem.why.map((why, index) => (
                <ReportChip
                  key={index}
                  tone={why.source === "lab" ? "success" : "gray"}
                >
                  <span aria-hidden="true">
                    {why.source === "lab" ? "🧪" : "📝"}
                  </span>
                  {text.main(why.label)}
                </ReportChip>
              ))}
            </div>
          )}
          <h4 className="font-bold text-gray-950 dark:text-white">
            {t("treatment")}
          </h4>
          {problem.treatments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-300 p-3 text-gray-700 dark:border-gray-600 dark:text-gray-200">
              {text.main(problem.no_treatment_text)}
            </p>
          ) : (
            <ul className="space-y-2">
              {problem.treatments.map((link) => {
                const treatment = treatments[String(link.treatment_id)];
                if (!treatment) return null;
                return (
                  <li key={link.treatment_id}>
                    {link.reference ? (
                      <p className="text-gray-700 dark:text-gray-200">
                        •{" "}
                        {t("explainedAbove", {
                          name: text.main(treatment.name),
                        })}
                      </p>
                    ) : (
                      <SoilReportTreatmentCard
                        treatment={treatment}
                        onHowTo={onHowTo}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <ProblemDetails problem={problem} />
        </div>
      )}
    </li>
  );
}
