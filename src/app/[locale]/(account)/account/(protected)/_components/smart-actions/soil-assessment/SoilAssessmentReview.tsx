"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PencilIcon, TimeIcon, UndoIcon } from "@/icons";
import type {
  SoilAnswer,
  SoilField,
  SoilQuestion,
} from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";
import SoilAssessmentImage from "./SoilAssessmentImage";
import { firstCode, type Reuse } from "./soilAssessmentWizard";

/**
 * Step 7 (Review & Save) and, read-only, the saved summary: the six answers
 * with their question names in both languages. Skipped answers show "Not
 * available"; Soil Problems "No Problem" comes from the API.
 */
export default function SoilAssessmentReview({
  questions,
  answers,
  reuse,
  heading,
  subheading,
  meta,
  banner,
  historyAvailable,
  onAllHistory,
  onEdit,
  children,
}: {
  questions: SoilQuestion[];
  /** `null` for a question that was skipped or not answered. */
  answers: Partial<Record<SoilField, SoilAnswer | null>>;
  reuse?: Partial<Record<SoilField, Reuse>>;
  heading: string;
  subheading?: string;
  /** Farm, crop and area, or the saved date and source. */
  meta: string;
  /** Above the answers, e.g. the saved assessment's soil report. */
  banner?: ReactNode;
  historyAvailable: boolean;
  onAllHistory: () => void;
  /** Omitted in the read-only summary. */
  onEdit?: (step: number) => void;
  /** Notes and photos. */
  children?: ReactNode;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const tc = useTranslations("farmerCrops");
  return (
    <section aria-labelledby="soil-review-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3
            id="soil-review-heading"
            className="text-xl font-bold text-gray-950 dark:text-white"
          >
            {heading}
          </h3>
          {subheading && (
            <p className="text-base text-gray-500 dark:text-gray-400">
              {subheading}
            </p>
          )}
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            {meta}
          </p>
        </div>
        {historyAvailable && (
          <button
            type="button"
            onClick={onAllHistory}
            className={`${cropButton} min-h-11 sm:shrink-0`}
          >
            <TimeIcon aria-hidden="true" className="size-4" />
            {t("allHistory")}
          </button>
        )}
      </div>
      {banner}
      <ul className="space-y-2">
        {questions.map((question) => {
          const answer = answers[question.field] ?? null;
          const value = answer?.value ?? null;
          const code = firstCode(value);
          const flags = reuse?.[question.field];
          return (
            <li
              key={question.field}
              className="flex items-center gap-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700"
            >
              {code ? (
                <SoilAssessmentImage
                  imageKey={`${question.field}_${code}`}
                  imageUrl={
                    answer?.options?.find((option) => option.slug === code)
                      ?.image_url ??
                    question.options.find((option) => option.code === code)
                      ?.image_url
                  }
                  className="size-12"
                />
              ) : (
                <span className="size-12 shrink-0 rounded-2xl bg-gray-100 dark:bg-gray-800" />
              )}
              <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2 sm:gap-4">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-950 dark:text-white">
                    {question.title}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {question.other_title}
                  </p>
                </div>
                <div className="min-w-0">
                  {answer && value !== null ? (
                    <>
                      <p className="font-semibold text-gray-950 dark:text-white">
                        {answer.label}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        {answer.other_label}
                      </p>
                    </>
                  ) : (
                    <p className="text-gray-500 dark:text-gray-400">
                      {tc("unavailable")}
                    </p>
                  )}
                  {flags?.reused && (
                    <p className="text-success-700 dark:text-success-300 mt-1 inline-flex items-center gap-1 text-xs font-semibold">
                      <UndoIcon aria-hidden="true" className="size-3.5" />
                      {t(
                        flags.confirmed ? "previousConfirmed" : "previousUsed",
                      )}
                    </p>
                  )}
                </div>
              </div>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(question.step)}
                  aria-label={t("editAnswer", { question: question.title })}
                  className="text-success-700 hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-300 dark:hover:bg-success-950 flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2"
                >
                  <PencilIcon aria-hidden="true" className="size-5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {children}
    </section>
  );
}
