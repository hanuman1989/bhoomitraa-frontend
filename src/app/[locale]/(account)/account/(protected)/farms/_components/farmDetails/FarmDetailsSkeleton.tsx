"use client";
import { useTranslations } from "next-intl";

const block = "animate-pulse rounded-2xl bg-white dark:bg-gray-800";

/** The dialog's layout while the farm loads. */
export default function FarmDetailsSkeleton() {
  const t = useTranslations("farmDetails");
  return (
    <div role="status" className="grid gap-4 lg:grid-cols-2">
      <span className="sr-only">{t("loading")}</span>
      <div className="space-y-4">
        <div className={`${block} aspect-10/7`} />
        <div className={`${block} h-40`} />
      </div>
      <div className="space-y-4">
        {[0, 1, 2].map((item) => (
          <div key={item} className={`${block} h-36`} />
        ))}
      </div>
      <div className={`${block} h-32 lg:col-span-2`} />
    </div>
  );
}
