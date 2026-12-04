"use client";
import { useTranslations } from "next-intl";
import { CheckCircleIcon, PencilIcon } from "@/icons";
import type { SoilAnswer, SoilQuestion } from "@/types/account/cropTimeline";
import SoilAssessmentImage from "./SoilAssessmentImage";
import { firstCode, isUnknown } from "./soilAssessmentWizard";

/**
 * Steps 5–6: moisture and problems describe the field on the day they were
 * recorded, so the farmer confirms they still apply before the previous answer
 * is reused. Nothing is preselected.
 */
export default function SoilAssessmentConditionConfirm({
  question,
  previous,
  source,
  disabled,
  onSame,
  onChanged,
}: {
  question: SoilQuestion;
  previous: SoilAnswer;
  /** e.g. "Assessed on 15 Nov 2026 · Farm Assessment · Entire farm" */
  source: string;
  disabled: boolean;
  onSame: () => void;
  onChanged: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const unknown = isUnknown(previous.value);
  const code = firstCode(previous.value);
  return (
    <section aria-labelledby="soil-condition-question" className="space-y-4">
      <div className="border-success-200 bg-success-25 dark:border-success-800 dark:bg-success-950 flex items-center gap-4 rounded-2xl border p-4">
        {code && (
          <SoilAssessmentImage
            imageKey={`${question.field}_${code}`}
            imageUrl={
              previous?.options?.find((option) => option.slug === code)
                ?.image_url ??
              question.options.find((option) => option.code === code)?.image_url
            }
            className="size-14"
          />
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
            {t("previousCondition", { title: question.title })}
          </p>
          <p className="text-lg font-bold text-gray-950 dark:text-white">
            {t("answerPair", {
              label: previous.label,
              other: previous.other_label,
            })}
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-300">{source}</p>
        </div>
      </div>
      <div>
        <h4
          id="soil-condition-question"
          className="text-xl font-bold text-gray-950 dark:text-white"
        >
          {question.confirmation}
        </h4>
        {question.other_confirmation && (
          <p className="mt-1 text-base text-gray-600 dark:text-gray-300">
            {question.other_confirmation}
          </p>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onSame}
          className="bg-success-700 hover:bg-success-800 focus-visible:outline-success-600 flex min-h-16 items-center gap-3 rounded-2xl px-5 py-3 text-start text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
        >
          <CheckCircleIcon aria-hidden="true" className="size-7 shrink-0" />
          <span>
            <span className="block text-base font-bold">
              {t(unknown ? "stillUnknown" : "stillSame")}
            </span>
            <span className="block text-sm opacity-90">
              {t(unknown ? "stillUnknownHint" : "stillSameHint")}
            </span>
          </span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onChanged}
          className="border-success-600 text-success-800 hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-200 dark:hover:bg-success-950 flex min-h-16 items-center gap-3 rounded-2xl border-2 bg-white px-5 py-3 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 dark:bg-gray-900"
        >
          <PencilIcon aria-hidden="true" className="size-6 shrink-0" />
          <span>
            <span className="block text-base font-bold">{t("changed")}</span>
            <span className="block text-sm text-gray-600 dark:text-gray-300">
              {t("changedHint")}
            </span>
          </span>
        </button>
      </div>
    </section>
  );
}
