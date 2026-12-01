"use client";
import { useTranslations } from "next-intl";
import { FileIcon, ScanEyeIcon } from "@/icons";
import { CropNotice } from "../../../crops/_components/CropUi";

/**
 * "Reading your report…": a report picture that pulses gently (not when the
 * farmer asks for less motion), the status announced to screen readers, and
 * no percentage or made-up steps. After a long wait it says reading goes on
 * without the farmer; a lost connection shows a small notice while it retries.
 */
export default function SoilTestExtractionProgress({
  slow,
  connectionProblem,
}: {
  slow: boolean;
  connectionProblem: boolean;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  return (
    <div className="flex flex-col items-center gap-5 py-6 text-center">
      <div aria-hidden="true" className="relative">
        <span className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 flex size-28 items-center justify-center rounded-3xl motion-safe:animate-pulse">
          <FileIcon className="size-14" />
        </span>
        <span className="bg-success-700 shadow-theme-md absolute -end-2 -bottom-2 flex size-11 items-center justify-center rounded-full text-white">
          <ScanEyeIcon className="size-6" />
        </span>
      </div>
      <div role="status" aria-live="polite" className="space-y-1">
        <p className="text-success-800 dark:text-success-200 text-xl font-bold">
          {t("extraction.reading")}
        </p>
        <p className="text-gray-600 dark:text-gray-300">
          {t("extraction.readingOther")}
        </p>
        {slow && (
          <p className="pt-2 text-sm font-medium text-gray-800 dark:text-gray-100">
            {t("extraction.stillReading")}
          </p>
        )}
      </div>
      <p className="max-w-md text-sm text-gray-600 dark:text-gray-300">
        {t("extraction.readingHelp")}
      </p>
      {connectionProblem && (
        <CropNotice warning>{t("extraction.pollingError")}</CropNotice>
      )}
    </div>
  );
}
