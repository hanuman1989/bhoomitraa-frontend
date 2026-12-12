"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRightIcon,
  ChartNoAxesColumnIncreasingIcon,
  HarvestingIcon,
  WalletIcon,
} from "@/icons";
import type {
  TimelineCrop,
  TimelineSection,
} from "@/types/account/cropTimeline";
import {
  amountInPaise,
  formatCurrency,
} from "./activity-configuration/ActivityExpenses";
import TimelineCropExpensesDialog from "./TimelineCropExpensesDialog";

export default function TimelineCropFinancialOverview({
  crop,
  totalExpenses,
  sections,
}: {
  crop: TimelineCrop;
  totalExpenses?: string;
  sections: TimelineSection[];
}) {
  const t = useTranslations("farmerCropTimeline.financialOverview");
  const expenseText = useTranslations("farmerCropTimeline.cropExpenses");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const records = new Map<
    number,
    {
      expense: TimelineSection["activities"][number]["expenses"][number];
      activityName: string | null;
    }
  >();
  for (const section of sections) {
    for (const activity of section.activities) {
      for (const expense of activity.expenses ?? []) {
        if (!records.has(expense.id))
          records.set(expense.id, { expense, activityName: activity.title });
      }
    }
  }
  const totalPaise =
    totalExpenses && /^\d+\.\d{2}$/.test(totalExpenses)
      ? amountInPaise(totalExpenses)
      : null;
  const totalLabel =
    totalPaise === null ? "—" : formatCurrency(totalPaise, locale);
  const cards = [
    {
      expense: true,
      value: totalLabel,
      title: t("expenses"),
      detail: expenseText("availableCount", { count: records.size }),
      footer: t("viewExpenses"),
      Icon: WalletIcon,
      surface:
        "border-warning-200 bg-warning-25 dark:border-warning-800 dark:bg-warning-950",
      accent: "text-warning-800 dark:text-warning-300",
      tile: "bg-warning-100 dark:bg-warning-900",
    },
    {
      title: t("yield"),
      detail: t("harvestPending"),
      footer: t("viewYield"),
      Icon: HarvestingIcon,
      surface:
        "border-lime-200 bg-lime-50 dark:border-lime-800 dark:bg-lime-950",
      accent: "text-lime-800 dark:text-lime-300",
      tile: "bg-lime-100 dark:bg-lime-900",
    },
    {
      title: t("profit"),
      detail: t("salesPending"),
      footer: t("viewSummary"),
      Icon: ChartNoAxesColumnIncreasingIcon,
      surface:
        "border-success-200 bg-success-25 dark:border-success-800 dark:bg-success-950",
      accent: "text-success-800 dark:text-success-300",
      tile: "bg-success-100 dark:bg-success-900",
    },
  ];

  return (
    <section aria-label={t("title")} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
          <ChartNoAxesColumnIncreasingIcon
            aria-hidden="true"
            className="text-success-700 dark:text-success-300 size-4 shrink-0"
          />
          {t("title")}
        </h4>
        <p className="text-theme-xs text-gray-500 dark:text-gray-400">
          {t("season")}
        </p>
      </div>
      <div className="@container">
        <ul className="grid gap-3 @xl:grid-cols-3">
          {cards.map(
            ({
              title,
              detail,
              footer,
              Icon,
              surface,
              accent,
              tile,
              expense,
              value,
            }) => (
              <li
                key={title}
                className={`flex min-w-0 flex-col gap-2 rounded-xl border p-3 ${surface}`}
              >
                <span
                  className={`flex size-9 items-center justify-center rounded-lg ${tile} ${accent}`}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h5 className="text-sm font-semibold text-gray-900 dark:text-white">
                  {title}
                </h5>
                <p
                  aria-hidden={!expense || totalPaise === null}
                  className={`text-2xl leading-none font-bold break-words ${accent}`}
                >
                  {value ?? "—"}
                </p>
                <p className="text-theme-xs grow text-gray-600 dark:text-gray-300">
                  {expense && totalPaise === null && (
                    <span className="block">{t("unavailable")}</span>
                  )}
                  {detail}
                </p>
                <p className="text-theme-xs mt-1 border-t border-current/15 pt-2 text-gray-600 dark:text-gray-400">
                  {expense ? (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => setOpen(true)}
                      className="focus-visible:outline-success-600 text-warning-800 dark:text-warning-300 inline-flex min-h-8 items-center gap-1 rounded font-semibold hover:underline focus-visible:outline-2"
                    >
                      {footer}
                      <ArrowRightIcon
                        aria-hidden="true"
                        className="size-4 rtl:rotate-180"
                      />
                    </button>
                  ) : (
                    footer
                  )}
                </p>
              </li>
            ),
          )}
        </ul>
      </div>
      {open && (
        <TimelineCropExpensesDialog
          records={[...records.values()]}
          totalPaise={totalPaise}
          crop={crop}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
