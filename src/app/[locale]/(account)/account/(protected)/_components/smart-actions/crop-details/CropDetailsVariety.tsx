"use client";
import { useTranslations } from "next-intl";
import type { CropDetailsSmartAction } from "@/types/account/cropTimeline";

/** "About this variety" from the variety master; hidden when the variety has no description. */
export default function CropDetailsVariety({
  variety,
  durationLabel,
}: {
  variety: CropDetailsSmartAction["variety"];
  durationLabel: string | null;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.cropDetails");
  if (!variety?.description) return null;
  return (
    <section className="border-blue-light-200 bg-blue-light-25 dark:border-blue-light-800 dark:bg-blue-light-950 rounded-xl border px-4 py-3">
      <h4 className="text-blue-light-700 dark:text-blue-light-300 text-sm font-bold">
        {t("aboutVariety")}
      </h4>
      <div className="mt-1 space-y-0.5 text-sm text-gray-700 dark:text-gray-200">
        <p>{variety.description}</p>
        {durationLabel && <p>{t("maturityIn", { duration: durationLabel })}</p>}
      </div>
      {variety.description_source_label && (
        <p className="text-theme-xs mt-1.5 text-gray-500 dark:text-gray-400">
          {variety.description_source_label}
        </p>
      )}
    </section>
  );
}
