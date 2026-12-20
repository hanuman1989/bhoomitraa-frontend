"use client";
import { Fragment } from "react";
import { useTranslations } from "next-intl";
import type {
  SoilReportNutrient,
  SoilReportProduct,
} from "@/types/account/soilReport";

/**
 * A solid product: the amount for the field (when the area is known) and per
 * area, in the product's own unit labels. `ask_expert`: the API's note in
 * place of a number.
 */
function Product({
  product,
  nutrient,
}: {
  product: SoilReportProduct;
  nutrient: SoilReportNutrient;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const amount = (value: string) =>
    t("amount", { amount: value, unit: product.unit_label });
  return (
    <li
      data-state={product.state}
      className="rounded-xl border border-gray-200 p-3 dark:border-gray-700"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-950 dark:text-white">
            {product.name}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t("productContent", {
              nutrient: nutrient.short_label,
              content: product.content,
              unit: product.content_unit_label,
            })}
          </p>
        </div>
        {product.state === "ask_expert" ? (
          <p className="text-warning-800 dark:text-warning-300 max-w-56 text-end text-sm font-semibold">
            {product.note}
          </p>
        ) : (
          <div className="text-end">
            {product.for_field !== null && (
              <p className="text-base font-bold text-gray-950 dark:text-white">
                {amount(product.for_field)}
              </p>
            )}
            {product.per_ha !== null && (
              <p className="text-xs text-gray-600 dark:text-gray-300">
                {t("amountPerArea", {
                  amount: product.per_ha,
                  unit: product.unit_label,
                  area: product.area_unit_label,
                })}
              </p>
            )}
          </div>
        )}
      </div>
      {product.also.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {product.also.map((other) => (
            <li
              key={other.code}
              className="bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-950 dark:text-blue-light-300 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            >
              {t("also", {
                nutrient: other.short_label,
                content: other.content,
                unit: other.content_unit_label,
              })}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** The nutrient's products as "any one of these", with "or" between them. */
export default function ProductList({
  nutrient,
}: {
  nutrient: SoilReportNutrient;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const products = nutrient.products;
  return (
    <div className="space-y-2">
      {products.length > 1 && (
        <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
          {t("anyOne")}
        </p>
      )}
      <ul className="space-y-2">
        {products.map((product, index) => (
          <Fragment key={product.id}>
            {index > 0 && (
              <li
                aria-hidden="true"
                className="text-center text-xs font-semibold text-gray-500 uppercase dark:text-gray-400"
              >
                {t("or")}
              </li>
            )}
            <Product product={product} nutrient={nutrient} />
          </Fragment>
        ))}
      </ul>
    </div>
  );
}
