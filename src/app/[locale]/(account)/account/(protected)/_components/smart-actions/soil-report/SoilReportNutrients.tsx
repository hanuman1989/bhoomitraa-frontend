"use client";
import { useTranslations } from "next-intl";
import { AlertIcon } from "@/icons";
import type {
  SoilReportFertilizerSection,
  SoilReportNutrientRow,
} from "@/types/account/cropTimeline";
import { ReportChip, type ReportChipTone } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

const groups = {
  soil_test: {
    title: "soilTestRows",
    tone: "success",
    row: "border-gray-200 dark:border-gray-700",
  },
  general: {
    title: "generalRows",
    tone: "warning",
    row: "border-warning-200 bg-warning-25 dark:border-warning-800 dark:bg-warning-950",
  },
  unavailable: {
    title: "unavailableRows",
    tone: "gray",
    row: "border-dashed border-gray-300 dark:border-gray-600",
  },
} as const satisfies Record<
  SoilReportNutrientRow["basis"],
  { title: string; tone: ReportChipTone; row: string }
>;

/**
 * One nutrient as the API gave it: the status word, the reason when it is
 * General or not available (first, so a General amount is never read as the
 * soil test's), the amount per area unit (or the approved zero) and the
 * total for the crop's area. The standard's code is a technical detail
 * (section 8), never shown to the farmer here.
 */
function NutrientRow({ row }: { row: SoilReportNutrientRow }) {
  const text = useReportText();
  const group = groups[row.basis] ?? groups.unavailable;
  const amount = row.none_needed
    ? text.main(row.none_needed_label)
    : text.main(row.quantity_label);
  return (
    <li className={`space-y-1 rounded-2xl border p-3 ${group.row}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-gray-950 dark:text-white">
          {text.main(row.label)}
        </span>
        {row.status_label && (
          <ReportChip>{text.main(row.status_label)}</ReportChip>
        )}
        <ReportChip tone={group.tone}>{text.main(row.basis_label)}</ReportChip>
      </div>
      {row.reason_label && (
        <p
          className={
            row.basis === "general"
              ? "text-warning-800 dark:text-warning-200 text-sm font-semibold"
              : "text-sm text-gray-700 dark:text-gray-200"
          }
        >
          {text.main(row.reason_label)}
        </p>
      )}
      {amount && (
        <p className="text-lg font-bold text-gray-950 dark:text-white">
          {amount}
        </p>
      )}
      {row.crop_total_label && (
        <p className="text-gray-700 dark:text-gray-200">
          {text.main(row.crop_total_label)}
        </p>
      )}
    </li>
  );
}

/**
 * The crop's nutrient needs in three separate groups, never merged: based on
 * your soil test, General advice (tinted, under the API's warning, each with
 * its reason) and not available. A General amount is never added to a
 * soil-test amount, and a missing amount is never shown as zero.
 */
export default function SoilReportNutrients({
  section,
}: {
  section: SoilReportFertilizerSection;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const lists = [
    ["soil_test", section.soil_test_rows],
    ["general", section.general_rows],
    ["unavailable", section.unavailable],
  ] as const;
  if (lists.every(([, rows]) => rows.length === 0)) return null;
  return (
    <div className="space-y-4">
      {lists.map(
        ([basis, rows]) =>
          rows.length > 0 && (
            <div key={basis} className="space-y-2">
              <h4 className="font-bold text-gray-950 dark:text-white">
                {t(groups[basis].title)}
              </h4>
              {basis === "general" && section.warning && (
                <div className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 flex items-start gap-2 rounded-2xl border p-3">
                  <AlertIcon
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0"
                  />
                  <div>
                    <p className="font-bold">
                      {text.main(section.warning.title)}
                    </p>
                    <p className="mt-1 text-sm">
                      {text.main(section.warning.text)}
                    </p>
                  </div>
                </div>
              )}
              <ul className="grid gap-2 sm:grid-cols-2">
                {rows.map((row) => (
                  <NutrientRow key={row.nutrient_code} row={row} />
                ))}
              </ul>
            </div>
          ),
      )}
      {section.crop_total_note && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {text.main(section.crop_total_note)}
        </p>
      )}
    </div>
  );
}
