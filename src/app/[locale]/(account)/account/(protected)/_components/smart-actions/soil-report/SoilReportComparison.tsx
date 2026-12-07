"use client";
import { useTranslations } from "next-intl";
import type { SoilReportComparison as Comparison } from "@/types/account/cropTimeline";
import { ReportChip, type ReportChipTone } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

const groups: { key: "added" | "removed" | "still"; tone: ReportChipTone }[] = [
  { key: "added", tone: "warning" },
  { key: "removed", tone: "success" },
  { key: "still", tone: "gray" },
];

/** New / No longer found / Still found, compared with the earlier report of the same area. */
export default function SoilReportComparison({
  comparison,
}: {
  comparison: Comparison;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const shown = groups.filter(({ key }) => comparison[key].length > 0);
  return (
    <section className="space-y-3 rounded-2xl border border-gray-200 p-4 dark:border-gray-700">
      <h3 className="font-bold text-gray-950 dark:text-white">
        {text.main(comparison.title)}
      </h3>
      {shown.length === 0 ? (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {t("changesNone")}
        </p>
      ) : (
        <dl className="space-y-2">
          {shown.map(({ key, tone }) => (
            <div key={key} className="flex flex-wrap items-center gap-2">
              <dt>
                <ReportChip tone={tone}>
                  {text.main(comparison.labels[key])}
                </ReportChip>
              </dt>
              <dd className="text-sm text-gray-800 dark:text-gray-100">
                {comparison[key].map((item) => text.main(item.name)).join(", ")}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
