"use client";
import { useTranslations } from "next-intl";
import { CheckCircleIcon } from "@/icons";
import { CropNotice } from "../../../crops/_components/CropUi";

/**
 * The report could not be read: the API's message, and that the report itself
 * is saved. Try again, Enter Manually and View Report are the dialog's footer
 * buttons.
 */
export default function SoilTestExtractionFailed({
  message,
}: {
  message: string | null;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  return (
    <div className="space-y-4">
      <CropNotice error>{message ?? t("failed.title")}</CropNotice>
      <p className="text-success-800 dark:text-success-200 flex items-center gap-2 font-semibold">
        <CheckCircleIcon aria-hidden="true" className="size-5 shrink-0" />
        {t("failed.reportSaved")}
      </p>
    </div>
  );
}
