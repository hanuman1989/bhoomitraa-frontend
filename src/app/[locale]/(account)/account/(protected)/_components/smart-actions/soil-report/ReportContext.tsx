"use client";
import { useTranslations } from "next-intl";
import type { SoilReport } from "@/types/account/soilReport";

/**
 * The crop, variety, season, place and area, then the basis sentence: green
 * when the report has both a soil test and an assessment, amber otherwise.
 */
export default function ReportContext({
  context,
  basis,
}: {
  context: SoilReport["context"];
  basis: SoilReport["basis"];
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const area =
    context.area && context.area_unit_label
      ? t("area", { value: context.area, unit: context.area_unit_label })
      : null;
  const meta = [context.variety, context.season, context.place, area].filter(
    Boolean,
  );
  const both = basis.code === "both";
  return (
    <div className="space-y-3">
      <div>
        <p className="text-lg font-bold text-gray-950 dark:text-white">
          {context.crop}
        </p>
        {meta.length > 0 && (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {meta.join(" · ")}
          </p>
        )}
      </div>
      <div
        data-basis={basis.code}
        className={`rounded-xl border p-3 text-sm ${
          both
            ? "border-success-200 bg-success-50 text-success-800 dark:border-success-800 dark:bg-success-950 dark:text-success-200"
            : "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200"
        }`}
      >
        <p className="font-semibold">{basis.label}</p>
        <p>{basis.sentence}</p>
      </div>
    </div>
  );
}
