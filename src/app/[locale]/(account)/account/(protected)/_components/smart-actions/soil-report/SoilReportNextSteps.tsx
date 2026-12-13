"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import Tooltip from "@/components/common/Tooltip";
import {
  ArrowRightIcon,
  ClipboardListIcon,
  FlaskConicalIcon,
  RefreshIcon,
} from "@/icons";
import type { SoilReport } from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";
import { TimingChip } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

const button = `${cropButton} min-h-12 max-sm:w-full`;

/** The callbacks of What next; a button without its callback is left out. */
export interface SoilReportNextHandlers {
  onHowTo: (treatmentId: number) => void;
  /** Add soil test (optional) / View soil test. */
  onOpenSoilTest?: () => void;
  /** Do soil assessment / New assessment. */
  onAssessment?: () => void;
  /** Update report (a saved report the API lets update). */
  onUpdateReport?: () => void;
  /** Refresh (a live report). */
  onRefresh?: () => void;
}

/**
 * ④ What next: every treatment once, in the API's field order (when, name,
 * "ask expert first", ▶ How to do it), then the API's actions: the soil
 * test, the assessment, and Update report or Refresh.
 */
export default function SoilReportNextSteps({
  report,
  onHowTo,
  onOpenSoilTest,
  onAssessment,
  onUpdateReport,
  onRefresh,
}: { report: SoilReport } & SoilReportNextHandlers) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const hintId = useId();
  const { actions } = report;
  return (
    <div className="space-y-4">
      {report.next_steps.length > 0 && (
        <ol className="space-y-2">
          {report.next_steps.map((step, index) => {
            const name = text.main(step.name);
            return (
              <li
                key={step.treatment_id}
                className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900"
              >
                <span className="bg-success-700 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <TimingChip label={step.timing_label} />
                  <p className="font-bold text-gray-950 dark:text-white">
                    {name}
                  </p>
                  {step.ask_expert && (
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      <span aria-hidden="true">👨‍🌾 </span>
                      {t("askExpertFirst")}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={t("howToFor", { name })}
                  onClick={() => onHowTo(step.treatment_id)}
                  className={`${cropButton} min-h-12 min-w-12 px-3`}
                >
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-5 rtl:rotate-180"
                  />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        {onOpenSoilTest && (
          <button type="button" onClick={onOpenSoilTest} className={button}>
            <FlaskConicalIcon aria-hidden="true" className="size-5" />
            {t(actions.soil_test === "view" ? "viewSoilTest" : "addSoilTest")}
          </button>
        )}
        {onAssessment && (
          <button type="button" onClick={onAssessment} className={button}>
            <ClipboardListIcon aria-hidden="true" className="size-5" />
            {t(actions.assessment === "new" ? "newAssessment" : "doAssessment")}
          </button>
        )}
        {actions.update === "update" && onUpdateReport && (
          <Tooltip
            id={hintId}
            side="top"
            content={text.main(report.regenerate_texts.hint)}
            className="max-sm:w-full"
          >
            <button
              type="button"
              aria-describedby={hintId}
              onClick={onUpdateReport}
              className={button}
            >
              <RefreshIcon aria-hidden="true" className="size-4" />
              {text.main(report.regenerate_texts.button) || t("updateReport")}
            </button>
          </Tooltip>
        )}
        {actions.update === "refresh" && onRefresh && (
          <button type="button" onClick={onRefresh} className={button}>
            <RefreshIcon aria-hidden="true" className="size-4" />
            {t("refresh")}
          </button>
        )}
      </div>
    </div>
  );
}
