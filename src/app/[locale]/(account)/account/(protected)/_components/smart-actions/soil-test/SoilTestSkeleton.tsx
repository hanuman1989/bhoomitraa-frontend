"use client";
import { useTranslations } from "next-intl";

/** Grey shapes in the summary's layout while the soil test loads. */
export default function SoilTestSkeleton() {
  const t = useTranslations("farmerCropTimeline.smartActions");
  const block = "animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800";
  return (
    <div role="status" aria-label={t("loading")} className="space-y-4">
      <div className={`${block} h-20`} />
      <div className={`${block} h-28`} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className={`${block} h-32`} />
        ))}
      </div>
    </div>
  );
}
