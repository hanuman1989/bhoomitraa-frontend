"use client";
import { useTranslations } from "next-intl";

/** Loading placeholder shaped like the Crop Details body. */
export default function CropDetailsSkeleton() {
  const t = useTranslations("farmerCropTimeline.smartActions");
  return (
    <div role="status" className="animate-pulse space-y-4">
      <div className="flex items-center gap-4">
        <div className="size-16 rounded-2xl bg-gray-100 sm:size-22 dark:bg-gray-800" />
        <div className="flex-1 space-y-2">
          <div className="h-6 w-40 rounded-lg bg-gray-100 dark:bg-gray-800" />
          <div className="h-4 w-56 rounded-lg bg-gray-100 dark:bg-gray-800" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((tile) => (
          <div
            key={tile}
            className={`h-20 rounded-xl bg-gray-100 dark:bg-gray-800 ${tile === 3 ? "hidden sm:block" : ""}`}
          />
        ))}
      </div>
      <div className="h-20 rounded-xl bg-gray-100 dark:bg-gray-800" />
      <div className="h-36 rounded-xl bg-gray-100 dark:bg-gray-800" />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
