"use client";
import { useTranslations } from "next-intl";
import { CalenderIcon } from "@/icons";
import type { SoilReport } from "@/types/account/cropTimeline";
import { useReportText } from "./soilReportText";

/** "Your plan by time": the API's columns, each treatment once. */
export default function SoilReportPlan({
  plan,
  note,
}: {
  plan: SoilReport["plan"];
  note: SoilReport["plan_note"];
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-bold text-gray-950 dark:text-white">
        {t("planTitle")}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {plan.map((column) => (
          <div
            key={column.key}
            className="rounded-2xl border border-gray-200 p-3 dark:border-gray-700"
          >
            <h4 className="flex items-center gap-2 text-sm font-bold text-gray-950 dark:text-white">
              <CalenderIcon
                aria-hidden="true"
                className="text-success-700 dark:text-success-300 size-4 shrink-0"
              />
              {text.main(column.label)}
            </h4>
            <ul className="mt-2 space-y-2">
              {column.items.map((item) => (
                <li
                  key={item.treatment_id}
                  className="rounded-xl bg-gray-50 p-2.5 dark:bg-gray-800"
                >
                  <p className="font-semibold text-gray-950 dark:text-white">
                    {text.main(item.name)}
                  </p>
                  <p className="text-theme-xs text-gray-600 dark:text-gray-300">
                    {text.main(item.for_problems_label)}
                  </p>
                  <p className="text-theme-xs text-success-700 dark:text-success-300 font-semibold">
                    {[
                      text.main(item.timing_label),
                      text.main(item.timing_date_label),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {text.main(note)}
      </p>
    </section>
  );
}
