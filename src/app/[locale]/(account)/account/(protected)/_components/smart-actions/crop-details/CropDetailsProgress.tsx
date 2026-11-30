"use client";
import { useTranslations } from "next-intl";
import { SproutIcon } from "@/icons";
import type { CropDetailsSmartAction } from "@/types/account/cropTimeline";

type Stage = CropDetailsSmartAction["stage"];
type Progress = CropDetailsSmartAction["progress"];

/** The current growth stage, or the crop's phase (e.g. Before sowing) when no stage holds today. */
function StageBlock({
  stage,
  phaseLabel,
}: {
  stage: Stage;
  phaseLabel: string | null;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.cropDetails");
  const unavailable = useTranslations("farmerCrops")("unavailable");
  const line = [stage?.sequence_label, stage?.day_range_label]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="sm:border-success-200 sm:bg-success-25 sm:dark:border-success-800 sm:dark:bg-success-950 flex items-start gap-3 sm:rounded-xl sm:border sm:p-3">
      <span className="bg-success-700 hidden size-10 shrink-0 items-center justify-center rounded-xl text-white sm:flex">
        <SproutIcon aria-hidden="true" className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-theme-xs text-gray-500 dark:text-gray-400">
          {t("currentStage")}
        </p>
        <p className="font-bold text-gray-950 dark:text-white">
          {stage
            ? [stage.name, stage.other_name].filter(Boolean).join(" · ")
            : (phaseLabel ?? unavailable)}
        </p>
        {line && (
          <p className="text-theme-xs text-gray-600 dark:text-gray-300">
            {line}
          </p>
        )}
      </div>
    </div>
  );
}

function ProgressBlock({ progress }: { progress: Progress }) {
  const t = useTranslations("farmerCropTimeline.smartActions.cropDetails");
  return (
    <div className="max-sm:border-success-200 max-sm:dark:border-success-800 max-sm:mt-3 max-sm:border-t max-sm:pt-3 sm:rounded-xl sm:border sm:border-gray-200 sm:bg-white sm:p-3 sm:dark:border-gray-700 sm:dark:bg-gray-900">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-theme-xs text-gray-500 dark:text-gray-400">
          {t("progress")}
        </p>
        <p className="text-theme-sm font-semibold text-gray-950 dark:text-white">
          {progress.label}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={t("progress")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-valuetext={progress.label}
        className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
      >
        <div
          className="bg-success-700 h-full min-w-2 rounded-full transition-all"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      {progress.due_late_label && (
        <p className="text-theme-xs text-warning-700 dark:text-warning-300 mt-2 font-semibold">
          {progress.due_late_label}
        </p>
      )}
    </div>
  );
}

/**
 * The current growth stage and the timeline's progress: two cards from `sm`,
 * one green card on phones.
 */
export default function CropDetailsProgress({
  stage,
  phaseLabel,
  progress,
}: {
  stage: Stage;
  phaseLabel: string | null;
  progress: Progress;
}) {
  return (
    <div className="max-sm:border-success-200 max-sm:bg-success-25 max-sm:dark:border-success-800 max-sm:dark:bg-success-950 max-sm:rounded-xl max-sm:border max-sm:p-3 sm:grid sm:grid-cols-2 sm:gap-3">
      <StageBlock stage={stage} phaseLabel={phaseLabel} />
      <ProgressBlock progress={progress} />
    </div>
  );
}
