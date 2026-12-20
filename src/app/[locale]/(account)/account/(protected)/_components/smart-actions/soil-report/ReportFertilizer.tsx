"use client";
import { useTranslations } from "next-intl";
import type { SoilReportFertilizer } from "@/types/account/soilReport";
import NutrientCard from "./NutrientCard";
import { ReportEmpty } from "./ReportSection";

/**
 * No amount set for the crop: the API's message. Otherwise one card per
 * nutrient, and the note that other nutrients in a product are not subtracted.
 */
export default function ReportFertilizer({
  fertilizer,
}: {
  fertilizer: SoilReportFertilizer;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  if (fertilizer.status === "no_recommendation")
    return <ReportEmpty>{fertilizer.message}</ReportEmpty>;
  return (
    <div className="space-y-3">
      {fertilizer.nutrients.map((nutrient) => (
        <NutrientCard
          key={nutrient.code}
          nutrient={nutrient}
          areaReason={fertilizer.area_reason_label}
        />
      ))}
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {t("footnote")}
      </p>
    </div>
  );
}
