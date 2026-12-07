"use client";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import Tooltip from "@/components/common/Tooltip";
import {
  AlertIcon,
  CheckLineIcon,
  ChevronDownIcon,
  RefreshIcon,
} from "@/icons";
import type { SoilReport } from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";
import SoilAssessmentImage from "../soil-assessment/SoilAssessmentImage";
import { useReportText } from "./soilReportText";

/** The saved answers the report was built from, in the Review row style. */
function ReportAnswers({
  id,
  answers,
}: {
  id: string;
  answers: SoilReport["answers"];
}) {
  const text = useReportText();
  return (
    <ul id={id} className="space-y-2">
      {answers.map((answer) => (
        <li
          key={answer.category}
          className="flex items-center gap-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700"
        >
          <SoilAssessmentImage
            imageKey={answer.image_key ?? answer.category}
            imageUrl={answer.image_url}
            className="size-12"
          />
          <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2 sm:gap-4">
            <div className="min-w-0">
              <p className="font-semibold text-gray-950 dark:text-white">
                {text.main(answer.label)}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {text.other(answer.label)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-950 dark:text-white">
                {text.main(answer.value)}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {text.other(answer.value)}
              </p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const tileTones = {
  warning:
    "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200",
  success:
    "border-success-200 bg-success-50 text-success-800 dark:border-success-800 dark:bg-success-950 dark:text-success-200",
  gray: "border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200",
} as const;

function CountTile({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: keyof typeof tileTones;
}) {
  return (
    // The number is shown above its label; the term still comes first for screen readers.
    <div
      className={`flex flex-col-reverse rounded-2xl border p-2.5 sm:p-3 ${tileTones[tone]}`}
    >
      <dt className="text-theme-xs font-semibold sm:text-sm">{label}</dt>
      <dd className="text-2xl font-bold sm:text-3xl">{value}</dd>
    </div>
  );
}

/**
 * The top of the report: the older-report notice, the assessment it is based
 * on (with its answers behind View answers, and Update report), the version
 * line, the title in both languages, the basis sentence and the three counts.
 */
export default function SoilReportHeader({
  report,
  onOpenLatest,
  onUpdateReport,
}: {
  report: SoilReport;
  /** Opens the newest assessment's report from an older one. */
  onOpenLatest?: () => void;
  /** Update report; the button is hidden without it. */
  onUpdateReport?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const answersId = useId();
  const updateHintId = useId();
  const [showAnswers, setShowAnswers] = useState(false);
  const generated = text.main(report.generated_at_label);
  return (
    <div className="space-y-4">
      {!report.is_latest && report.older_notice && (
        <div className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 flex flex-wrap items-center gap-3 rounded-2xl border p-3">
          <AlertIcon aria-hidden="true" className="size-5 shrink-0" />
          <p className="min-w-0 flex-1 basis-56 text-sm font-semibold">
            {text.main(report.older_notice)}
          </p>
          {onOpenLatest && (
            <button
              type="button"
              onClick={onOpenLatest}
              className={`${cropButton} min-h-11 bg-white dark:bg-gray-900`}
            >
              {t("openLatest")}
            </button>
          )}
        </div>
      )}
      <div className="border-success-200 bg-success-25 dark:border-success-800 dark:bg-success-950 flex flex-wrap items-center gap-3 rounded-2xl border p-3">
        <span className="bg-success-700 flex size-7 shrink-0 items-center justify-center rounded-full text-white">
          <CheckLineIcon aria-hidden="true" className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-56 text-sm">
          <p className="font-semibold text-gray-950 dark:text-white">
            {t("basedOn", {
              date: text.main(report.assessed_at_time_label),
              area: text.main(report.area_label),
            })}
          </p>
          {/* An updated report says when in its version line below. */}
          {!report.updated_label &&
            generated !== text.main(report.assessed_at_label) && (
              <p className="text-gray-600 dark:text-gray-300">
                {t("createdOn", { date: generated })}
              </p>
            )}
        </div>
        {onUpdateReport && (
          <Tooltip
            id={updateHintId}
            side="bottom"
            content={text.main(report.regenerate_texts.hint)}
          >
            <button
              type="button"
              aria-describedby={updateHintId}
              onClick={onUpdateReport}
              className={`${cropButton} min-h-11 bg-white dark:bg-gray-900`}
            >
              <RefreshIcon aria-hidden="true" className="size-4" />
              {text.main(report.regenerate_texts.button)}
            </button>
          </Tooltip>
        )}
        <button
          type="button"
          aria-expanded={showAnswers}
          aria-controls={answersId}
          onClick={() => setShowAnswers((shown) => !shown)}
          className={`${cropButton} min-h-11 bg-white dark:bg-gray-900`}
        >
          {t(showAnswers ? "hideAnswers" : "viewAnswers")}
          <ChevronDownIcon
            aria-hidden="true"
            className={`size-4 transition ${showAnswers ? "rotate-180" : ""}`}
          />
        </button>
      </div>
      {report.updated_label && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {text.main(report.updated_label)}
        </p>
      )}
      {showAnswers && <ReportAnswers id={answersId} answers={report.answers} />}
      <div>
        <h3 className="text-xl font-bold text-gray-950 dark:text-white">
          {text.main(report.title)}
        </h3>
        <p className="text-base text-gray-500 dark:text-gray-400">
          {text.other(report.title)}
        </p>
        <p className="mt-2 text-sm text-gray-700 dark:text-gray-200">
          {text.main(report.basis_note)}
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        <CountTile
          value={report.counts.findings}
          label={t("countFindings")}
          tone={report.counts.findings ? "warning" : "success"}
        />
        <CountTile
          value={report.counts.treatments}
          label={t("countTreatments")}
          tone="success"
        />
        <CountTile
          value={report.counts.locked}
          label={text.main(report.locked_label)}
          tone="gray"
        />
      </dl>
    </div>
  );
}
