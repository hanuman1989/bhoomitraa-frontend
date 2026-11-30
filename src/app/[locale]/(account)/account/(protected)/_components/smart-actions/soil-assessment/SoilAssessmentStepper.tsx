"use client";
import { useTranslations } from "next-intl";
import { CheckLineIcon } from "@/icons";
import type { SoilQuestion, SoilStepState } from "@/types/account/cropTimeline";

const pillTones = {
  current:
    "border-success-600 bg-success-50 text-success-800 dark:border-success-500 dark:bg-success-950 dark:text-success-200",
  answered:
    "border-success-200 bg-white text-gray-800 dark:border-success-800 dark:bg-gray-900 dark:text-gray-100",
  skipped:
    "border-dashed border-gray-300 bg-white text-gray-600 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-300",
  not_visited:
    "border-gray-200 bg-white text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400",
};
const numberTones = {
  current: "bg-success-700 text-white",
  answered:
    "bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-200",
  skipped: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
  not_visited: "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
};

/**
 * The progress bar and seven numbered steps. Only reached steps can be opened;
 * on phones the steps become compact circles with a short label below.
 */
export default function SoilAssessmentStepper({
  questions,
  reviewTitle,
  current,
  total,
  states,
  canVisit,
  disabled = false,
  onSelect,
}: {
  questions: SoilQuestion[];
  reviewTitle: string;
  current: number;
  total: number;
  /** Steps 1–6 from the server draft. */
  states: SoilStepState[];
  canVisit: (step: number) => boolean;
  disabled?: boolean;
  onSelect: (step: number) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const steps = [
    ...questions.map((question, index) => ({
      step: question.step,
      title: question.title,
      state: states[index] ?? "not_visited",
    })),
    { step: total, title: reviewTitle, state: "not_visited" as SoilStepState },
  ];
  return (
    <nav aria-label={t("stepsLabel")} className="space-y-3">
      <div
        role="progressbar"
        aria-label={t("progressLabel")}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-valuetext={t("stepOf", { step: current, total })}
        className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
      >
        <div
          className="bg-success-600 h-full rounded-full transition-all"
          style={{ width: `${(current / total) * 100}%` }}
        />
      </div>
      <ol className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:gap-2">
        {steps.map((item) => {
          const tone = item.step === current ? "current" : item.state;
          const done = item.step !== current && item.state === "answered";
          return (
            <li key={item.step} className="min-w-0">
              <button
                type="button"
                disabled={disabled || !canVisit(item.step)}
                aria-current={item.step === current ? "step" : undefined}
                onClick={() => onSelect(item.step)}
                className={`focus-visible:outline-success-600 flex w-full items-center gap-2 rounded-full border text-start transition focus-visible:outline-2 disabled:cursor-not-allowed max-sm:min-h-11 max-sm:flex-col max-sm:gap-1 max-sm:border-0 max-sm:bg-transparent max-sm:p-0 sm:min-h-11 sm:py-1.5 sm:ps-1.5 sm:pe-3 max-sm:dark:bg-transparent ${pillTones[tone]}`}
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${numberTones[tone]}`}
                >
                  {done ? (
                    <CheckLineIcon aria-hidden="true" className="size-4" />
                  ) : (
                    item.step
                  )}
                </span>
                <span className="text-theme-xs leading-tight font-medium max-sm:line-clamp-2 max-sm:text-center sm:text-sm">
                  {item.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
