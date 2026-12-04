"use client";
import { useTranslations } from "next-intl";
import type { CropSeed } from "@/types/account/farmCrop";
export default function CropDetailsSeed({ seed }: { seed?: CropSeed }) {
  const t = useTranslations("farmerCrops"),
    empty = t("unavailable");
  return (
    <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
      <h4 className="font-semibold text-gray-950 dark:text-white">
        {t("seed.title")}
      </h4>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-gray-500 dark:text-gray-400">{t("seed.name")}</dt>
          <dd>{seed?.name ?? empty}</dd>
        </div>
        <div>
          <dt className="text-gray-500 dark:text-gray-400">
            {t("seed.source")}
          </dt>
          <dd>{seed?.source_label ?? empty}</dd>
        </div>
        <div>
          <dt className="text-gray-500 dark:text-gray-400">
            {t("seed.quantity")}
          </dt>
          <dd>
            {seed?.quantity !== null && seed?.quantity !== undefined
              ? t("seed.quantityValue", {
                  quantity: seed.quantity,
                  unit: seed.quantity_unit_label ?? "",
                })
              : empty}
          </dd>
        </div>
        <div>
          <dt className="text-gray-500 dark:text-gray-400">
            {t("seed.notes")}
          </dt>
          <dd className="break-words whitespace-pre-wrap">
            {seed?.notes ?? empty}
          </dd>
        </div>
      </dl>
    </section>
  );
}
