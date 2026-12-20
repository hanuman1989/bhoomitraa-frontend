"use client";
import { useTranslations } from "next-intl";

/** Grey shapes in the report's layout while it loads. */
export default function SoilReportSkeleton() {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const block = "animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800";
  return (
    <div role="status" aria-label={t("loading")} className="space-y-4">
      <div className={`${block} h-12`} />
      <div className={`${block} h-16`} />
      <div className={`${block} h-32`} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={`${block} h-24`} />
        ))}
      </div>
      <div className={`${block} h-40`} />
    </div>
  );
}
