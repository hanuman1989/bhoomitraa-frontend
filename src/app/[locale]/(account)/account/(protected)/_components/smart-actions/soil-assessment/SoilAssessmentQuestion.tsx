"use client";
import { useRef, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { SproutIcon, TimeIcon, UndoIcon } from "@/icons";
import type {
  SoilAnswer,
  SoilAnswerValue,
  SoilQuestion,
} from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";
import SoilAssessmentConditionConfirm from "./SoilAssessmentConditionConfirm";
import SoilAssessmentOptionCard from "./SoilAssessmentOptionCard";
import type { Reuse } from "./soilAssessmentWizard";

const arrowDirections: Record<string, "next" | "previous"> = {
  ArrowRight: "next",
  ArrowDown: "next",
  ArrowLeft: "previous",
  ArrowUp: "previous",
};

/**
 * One question: its heading with Use Previous Answer and History, the previous
 * answer, then the illustrated choices (radio group, or checkboxes for Soil
 * Problems). Steps 5–6 ask for confirmation before a previous answer is reused.
 */
export default function SoilAssessmentQuestion({
  question,
  selection,
  reuse,
  previous,
  previousUnavailable = false,
  previousSource,
  confirming,
  disabled,
  historyAvailable,
  onSelect,
  onUsePrevious,
  onConfirmSame,
  onConfirmChanged,
  onHistory,
}: {
  question: SoilQuestion;
  selection: SoilAnswerValue | undefined;
  reuse: Reuse | undefined;
  /** The fixed reference's answer, only when it can be reused. */
  previous: SoilAnswer | null;
  previousUnavailable?: boolean;
  previousSource: string;
  confirming: boolean;
  disabled: boolean;
  historyAvailable: boolean;
  onSelect: (code: string) => void;
  onUsePrevious: () => void;
  onConfirmSame: () => void;
  onConfirmChanged: () => void;
  onHistory: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const multiple = question.mode === "multiple";
  const chosen = (code: string) =>
    Array.isArray(selection) ? selection.includes(code) : selection === code;
  const selectedIndex = question.options.findIndex((option) =>
    chosen(option.code),
  );
  const headingId = `soil-question-${question.field}`;

  // Radio groups: arrow keys move to and select the next or previous choice.
  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const direction = arrowDirections[event.key];
    if (multiple || !direction) return;
    event.preventDefault();
    const count = question.options.length;
    const next = (index + (direction === "next" ? 1 : -1) + count) % count;
    onSelect(question.options[next].code);
    cards.current[next]?.focus();
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3
            id={headingId}
            className="text-xl font-bold text-gray-950 dark:text-white"
          >
            {t("stepHeading", { step: question.step, title: question.title })}
          </h3>
          <p className="text-base text-gray-500 dark:text-gray-400">
            {question.other_title}
          </p>
        </div>
        {(previous || historyAvailable) && (
          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
            {previous && (
              <button
                type="button"
                disabled={disabled || confirming || previousUnavailable}
                onClick={onUsePrevious}
                className={`${cropButton} min-h-11`}
              >
                <UndoIcon aria-hidden="true" className="size-4" />
                {t("usePrevious")}
              </button>
            )}
            {historyAvailable && (
              <button
                type="button"
                disabled={disabled}
                onClick={onHistory}
                className={`${cropButton} min-h-11`}
              >
                <TimeIcon aria-hidden="true" className="size-4" />
                {t("history")}
              </button>
            )}
          </div>
        )}
      </div>

      {confirming && previous ? (
        <SoilAssessmentConditionConfirm
          question={question}
          previous={previous}
          source={previousSource}
          disabled={disabled}
          onSame={onConfirmSame}
          onChanged={onConfirmChanged}
        />
      ) : (
        <>
          {previous && (
            <div className="bg-success-50 dark:bg-success-950 flex items-start gap-3 rounded-2xl px-4 py-3">
              <TimeIcon
                aria-hidden="true"
                className="text-success-700 dark:text-success-300 mt-0.5 size-5 shrink-0"
              />
              <div className="min-w-0">
                <p className="font-semibold text-gray-950 dark:text-white">
                  {t("previousAnswer", {
                    label: previous.label,
                    other: previous.other_label,
                  })}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {previousSource}
                </p>
              </div>
            </div>
          )}
          {previousUnavailable && (
            <p
              role="status"
              className="text-warning-700 dark:text-warning-300 text-sm"
            >
              {t("previousUnavailable")}
            </p>
          )}
          {reuse?.reused && (
            <p className="bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-200 inline-flex rounded-full px-3 py-1 text-sm font-semibold">
              {t(reuse.confirmed ? "previousConfirmed" : "previousUsed")}
            </p>
          )}
          <p className="bg-success-25 dark:bg-success-950 flex items-start gap-2 rounded-xl px-4 py-2 text-sm text-gray-700 dark:text-gray-200">
            <SproutIcon
              aria-hidden="true"
              className="text-success-700 dark:text-success-300 mt-0.5 size-4 shrink-0"
            />
            {t(multiple ? "hintMultiple" : "hint")}
          </p>
          <div>
            <p className="text-xl font-bold text-gray-950 dark:text-white">
              {question.question}
            </p>
            <p className="mt-1 text-lg text-gray-700 dark:text-gray-200">
              {question.other_question}
            </p>
          </div>
          {question.options.length === 0 && (
            <p
              role="status"
              className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-300"
            >
              {t("noOptions")}
            </p>
          )}
          <div
            role={multiple ? "group" : "radiogroup"}
            aria-labelledby={headingId}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          >
            {question.options.map((option, index) => (
              <SoilAssessmentOptionCard
                key={option.id}
                option={option}
                multiple={multiple}
                selected={chosen(option.code)}
                disabled={disabled}
                // One tab stop in a radio group: the chosen card, or the first.
                tabIndex={
                  multiple || index === Math.max(selectedIndex, 0) ? 0 : -1
                }
                buttonRef={(element) => {
                  cards.current[index] = element;
                }}
                onToggle={() => onSelect(option.code)}
                onKeyDown={(event) => moveFocus(event, index)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
