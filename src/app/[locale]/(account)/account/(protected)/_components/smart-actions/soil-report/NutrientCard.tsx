"use client";
import { useTranslations } from "next-intl";
import type { SoilReportNutrient } from "@/types/account/soilReport";
import ProductList from "./ProductList";

/**
 * One nutrient: its name and basis chip (from soil test or general), the
 * API's basis label and reason, the amount per hectare and for the field
 * (hidden when the area is unknown, with the API's reason), then products.
 */
export default function NutrientCard({
  nutrient,
  areaReason,
}: {
  nutrient: SoilReportNutrient;
  areaReason: string | null;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const fromTest = nutrient.basis.code === "soil_test";
  const amount = (value: string) =>
    t("amount", { amount: value, unit: nutrient.unit_label });
  return (
    <article
      data-nutrient={nutrient.code}
      className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-gray-950 dark:text-white">
            {nutrient.label}
          </h4>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            {nutrient.basis.label}
          </p>
          {nutrient.basis.reason_label && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {nutrient.basis.reason_label}
            </p>
          )}
        </div>
        <span
          data-basis={nutrient.basis.code}
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            fromTest
              ? "bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300"
              : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200"
          }`}
        >
          {fromTest ? t("fromSoilTest") : t("generalAmount")}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-gray-50 px-3 py-2 dark:bg-gray-800">
          <dt className="text-xs text-gray-500 dark:text-gray-400">
            {t("perHectare")}
          </dt>
          <dd className="text-base font-bold text-gray-950 dark:text-white">
            {amount(nutrient.per_ha)}
          </dd>
        </div>
        {(nutrient.for_field !== null || areaReason) && (
          <div className="rounded-xl bg-gray-50 px-3 py-2 dark:bg-gray-800">
            <dt className="text-xs text-gray-500 dark:text-gray-400">
              {t("forField")}
            </dt>
            {nutrient.for_field !== null ? (
              <dd className="text-base font-bold text-gray-950 dark:text-white">
                {amount(nutrient.for_field)}
              </dd>
            ) : (
              <dd className="text-xs text-gray-600 dark:text-gray-300">
                {areaReason}
              </dd>
            )}
          </div>
        )}
      </dl>
      {nutrient.state === "no_product" ? (
        <p className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 rounded-xl border p-3 text-sm">
          {nutrient.message}
        </p>
      ) : (
        <ProductList nutrient={nutrient} />
      )}
    </article>
  );
}
