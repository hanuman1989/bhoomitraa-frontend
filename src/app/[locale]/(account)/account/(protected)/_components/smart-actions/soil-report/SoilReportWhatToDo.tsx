"use client";
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  AlertIcon,
  ArrowRightIcon,
  CalenderIcon,
  CheckLineIcon,
  CircleHelpIcon,
} from "@/icons";
import type {
  SoilReport,
  SoilReportLight,
  SoilReportQuestion,
} from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";
import {
  EvidenceChip,
  LightDot,
  PriorityChip,
  ReportChip,
} from "./SoilReportChips";
import SoilReportListenButton from "./SoilReportListenButton";
import { useReportText } from "./soilReportText";

/** The status circle: a sign and a colour, always next to the status word. */
const circles: Record<
  SoilReportLight,
  { Icon: typeof AlertIcon; className: string }
> = {
  red: { Icon: AlertIcon, className: "bg-error-600 text-white" },
  yellow: { Icon: AlertIcon, className: "bg-warning-400 text-gray-950" },
  green: { Icon: CheckLineIcon, className: "bg-success-600 text-white" },
  grey: {
    Icon: CircleHelpIcon,
    className: "bg-gray-400 text-white dark:bg-gray-600",
  },
};

/** One numbered question card. */
function Question({
  number,
  question,
  children,
}: {
  number: number;
  question: string;
  children: ReactNode;
}) {
  return (
    <li className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
      <h4 className="flex items-center gap-3 text-lg font-bold text-gray-950 dark:text-white">
        <span className="bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-100 flex size-8 shrink-0 items-center justify-center rounded-full text-base">
          {number}
        </span>
        {question}
      </h4>
      {children}
    </li>
  );
}

/** "+2 more", which moves to the section that lists them all. */
function MoreButton({
  count,
  onClick,
}: {
  count: number;
  onClick: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-success-700 hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-300 dark:hover:bg-success-950 inline-flex min-h-12 items-center gap-2 rounded-lg px-2 font-semibold focus-visible:outline-2"
    >
      {t("more", { count })}
      <ArrowRightIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
    </button>
  );
}

/**
 * "क्या करना है?": the report in four plain answers, at the top, with Listen.
 * How is my soil, what problems were found (up to three), what to do and
 * when (How to do it opens a task's steps), and what to be careful about.
 * "+ n more" moves to the problems or treatments section.
 */
export default function SoilReportWhatToDo({
  summary,
  findings,
  onHowTo,
  onShowSection,
}: {
  summary: SoilReport["summary"];
  /** The report's findings, for each listed problem's priority word. */
  findings: SoilReport["findings"];
  /** Opens a task's How to do it sheet; the button is hidden without it. */
  onHowTo?: (treatmentId: number) => void;
  onShowSection: (key: "problems" | "treatments") => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const headingId = useId();

  function answer(question: SoilReportQuestion): ReactNode {
    switch (question.key) {
      case "soil_status": {
        const { light, status_label, basis_sentence, note } = question.answer;
        const { Icon, className } = circles[light] ?? circles.grey;
        return (
          <>
            <div className="flex items-center gap-3">
              <span
                className={`flex size-14 shrink-0 items-center justify-center rounded-full ${className}`}
              >
                <Icon aria-hidden="true" className="size-7" />
              </span>
              <div className="min-w-0">
                <p className="text-xl font-bold text-gray-950 dark:text-white">
                  {text.main(status_label)}
                </p>
                <p className="text-gray-700 dark:text-gray-200">
                  {text.main(basis_sentence)}
                </p>
              </div>
            </div>
            {note && (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {text.main(note)}
              </p>
            )}
          </>
        );
      }
      case "problems": {
        const { items, more_count, empty_text } = question.answer;
        return (
          <>
            {items.length > 0 ? (
              <ul className="space-y-2">
                {items.map((item) => {
                  const finding = findings.find(
                    (found) => found.soil_problem_id === item.soil_problem_id,
                  );
                  return (
                    <li
                      key={item.soil_problem_id}
                      className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1"
                    >
                      <LightDot light={item.light} />
                      <span className="min-w-0 flex-1 font-semibold text-gray-950 dark:text-white">
                        {text.main(item.name)}
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        {finding && <PriorityChip finding={finding} />}
                        <EvidenceChip finding={item} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-gray-700 dark:text-gray-200">
                {text.main(empty_text)}
              </p>
            )}
            {more_count > 0 && (
              <MoreButton
                count={more_count}
                onClick={() => onShowSection("problems")}
              />
            )}
          </>
        );
      }
      case "what_when": {
        const { tasks, more_count, empty_text } = question.answer;
        return (
          <>
            {tasks.length > 0 ? (
              <ol className="space-y-2">
                {tasks.map((task, index) => (
                  <li
                    key={task.treatment_id}
                    className="flex flex-wrap items-start gap-3 rounded-xl bg-gray-50 p-3 dark:bg-gray-800"
                  >
                    <span className="bg-success-700 flex size-8 shrink-0 items-center justify-center rounded-full font-bold text-white">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1 basis-48 space-y-1">
                      <ReportChip tone="success">
                        <CalenderIcon aria-hidden="true" className="size-3.5" />
                        {text.main(task.timing_label)}
                      </ReportChip>
                      <p className="font-bold text-gray-950 dark:text-white">
                        {text.main(task.name)}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        {text.main(task.for_label)}
                      </p>
                    </div>
                    {onHowTo && (
                      <button
                        type="button"
                        onClick={() => onHowTo(task.treatment_id)}
                        className={`${cropButton} min-h-12 bg-white max-sm:w-full dark:bg-gray-900`}
                      >
                        {t("howToDo")}
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-gray-700 dark:text-gray-200">
                {text.main(empty_text)}
              </p>
            )}
            {more_count > 0 && (
              <MoreButton
                count={more_count}
                onClick={() => onShowSection("treatments")}
              />
            )}
          </>
        );
      }
      case "take_care":
        return (
          <ul className="space-y-2">
            {question.answer.lines.map((line) => (
              <li
                key={text.main(line)}
                className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 flex items-start gap-2 rounded-xl border p-3"
              >
                <AlertIcon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0"
                />
                <span>{text.main(line)}</span>
              </li>
            ))}
          </ul>
        );
    }
  }

  return (
    <section
      aria-labelledby={headingId}
      className="bg-success-25 dark:bg-success-950 space-y-3 rounded-3xl p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h3
            id={headingId}
            className="text-2xl font-bold text-gray-950 dark:text-white"
          >
            {text.main(summary.title)}
          </h3>
          <p className="text-gray-500 dark:text-gray-400">
            {text.other(summary.title)}
          </p>
        </div>
        <SoilReportListenButton text={text.main(summary.listen_text)} />
      </div>
      <ol className="space-y-3">
        {summary.questions.map((question, index) => (
          <Question
            key={question.key}
            number={index + 1}
            question={text.main(question.question)}
          >
            {answer(question)}
          </Question>
        ))}
      </ol>
    </section>
  );
}
