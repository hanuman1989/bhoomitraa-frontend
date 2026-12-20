"use client";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@/icons";
import type {
  SoilReportQuantityBasis,
  SoilReportTechnicalRow,
} from "@/types/account/soilReport";

/**
 * Collapsed by default: parameter, value, method, standard and quantity
 * basis. On a phone each row stacks, every cell under its column name.
 */
export default function ReportTechnical({
  rows,
}: {
  rows: SoilReportTechnicalRow[];
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  // "P2O5 · low → 80.0 kg / ha": codes as the API names them, the API's unit labels.
  const quantityLine = (basis: SoilReportQuantityBasis) =>
    `${basis.nutrient_code} · ${basis.level ?? basis.basis} → ${t(
      "amountPerArea",
      {
        amount: basis.per_ha,
        unit: basis.unit_label,
        area: basis.area_unit_label,
      },
    )}`;
  const columns = [
    t("parameter"),
    t("value"),
    t("method"),
    t("standard"),
    t("quantityBasis"),
  ];
  return (
    <details className="group rounded-2xl border border-gray-200 dark:border-gray-700">
      <summary className="focus-visible:outline-success-600 flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-base font-bold text-gray-950 focus-visible:outline-2 dark:text-white">
        {t("technicalHeading")}
        <ChevronDownIcon
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-gray-200 p-3 dark:border-gray-700">
        {rows.length === 0 ? (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t("noTechnical")}
          </p>
        ) : (
          <table className="w-full text-start text-sm">
            <thead className="sr-only sm:not-sr-only">
              <tr className="text-xs text-gray-500 dark:text-gray-400">
                {columns.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="px-2 py-1 text-start font-semibold"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const cells = [
                  row.label,
                  row.value === null
                    ? "—"
                    : [row.value, row.unit_label].filter(Boolean).join(" "),
                  row.method ?? "—",
                  row.standard_code ?? "—",
                  row.quantity_basis.length
                    ? row.quantity_basis.map(quantityLine).join("; ")
                    : "—",
                ];
                return (
                  <tr
                    key={row.code}
                    className="grid border-t border-gray-100 py-2 sm:table-row sm:py-0 dark:border-gray-800"
                  >
                    {cells.map((cell, index) => (
                      <td
                        key={columns[index]}
                        className="flex gap-2 px-2 py-0.5 text-gray-800 sm:table-cell sm:py-2 dark:text-gray-200"
                      >
                        <span
                          aria-hidden="true"
                          className="w-28 shrink-0 text-gray-500 sm:hidden dark:text-gray-400"
                        >
                          {columns[index]}
                        </span>
                        <span className="min-w-0 break-words">{cell}</span>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </details>
  );
}
