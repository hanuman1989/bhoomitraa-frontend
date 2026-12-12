"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PaperclipIcon, WalletIcon } from "@/icons";
import type { TimelineCrop } from "@/types/account/cropTimeline";
import type {
  ExpenseCategory,
  FarmCropExpense,
} from "@/types/account/farmCropExpense";
import { cropControl, formatCropDate } from "../../crops/_components/CropUi";
import TimelineDialogShell from "./TimelineDialogShell";
import ExpenseCategoryIcon from "./activity-configuration/ExpenseCategoryIcon";
import {
  amountInPaise,
  authorizedAttachmentUrl,
  formatCurrency,
} from "./activity-configuration/ActivityExpenses";

export default function TimelineCropExpensesDialog({
  records,
  totalPaise,
  crop,
  onClose,
}: {
  records: { expense: FarmCropExpense; activityName: string | null }[];
  totalPaise: number | null;
  crop: TimelineCrop;
  onClose: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.cropExpenses");
  const overview = useTranslations("farmerCropTimeline.financialOverview");
  const recordText = useTranslations("farmerCropTimeline.records");
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const [categoryKey, setCategoryKey] = useState("");
  const categories = new Map<
    string,
    { category: ExpenseCategory; paise: number }
  >();
  let listedPaise = 0;
  for (const { expense } of records) {
    const paise = amountInPaise(expense.amount);
    listedPaise += paise;
    const { category } = expense;
    const group = categories.get(category.key);
    if (group) group.paise += paise;
    else categories.set(category.key, { category, paise });
  }
  const breakdown = [...categories.values()].sort((a, b) => b.paise - a.paise);
  const query = search.trim().toLocaleLowerCase(locale);
  const filtered = records
    .filter(({ expense, activityName }) => {
      if (categoryKey && expense.category.key !== categoryKey) return false;
      return (
        !query ||
        [expense.category.label, activityName, expense.notes].some((value) =>
          value?.toLocaleLowerCase(locale).includes(query),
        )
      );
    })
    .sort(
      (a, b) =>
        b.expense.expense_date.localeCompare(a.expense.expense_date) ||
        b.expense.id - a.expense.id,
    );
  const currency = (paise: number) => formatCurrency(paise, locale);

  return (
    <TimelineDialogShell
      title={t("title")}
      subtitle={[crop.name, crop.variety].filter(Boolean).join(" · ")}
      icon={
        <WalletIcon
          aria-hidden="true"
          className="text-warning-700 dark:text-warning-300 size-6"
        />
      }
      size="lg"
      onClose={onClose}
    >
      <section className="border-warning-200 bg-warning-25 dark:border-warning-800 dark:bg-warning-950 space-y-2 rounded-xl border p-4">
        <h3 className="text-sm font-semibold">{overview("expenses")}</h3>
        <p className="text-warning-800 dark:text-warning-300 text-2xl font-bold break-words">
          {totalPaise === null ? overview("unavailable") : currency(totalPaise)}
        </p>
        <div className="text-theme-sm flex flex-wrap gap-x-4 gap-y-1 text-gray-600 dark:text-gray-300">
          <span>{t("availableCount", { count: records.length })}</span>
          <span>{t("categoryCount", { count: categories.size })}</span>
        </div>
        {totalPaise !== null && totalPaise !== listedPaise && (
          <p className="text-theme-sm">
            {t("incomplete", { amount: currency(listedPaise) })}
          </p>
        )}
      </section>
      {breakdown.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">{t("breakdown")}</h3>
          <ul className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
            {breakdown.map(({ category, paise }) => {
              const share = listedPaise ? paise / listedPaise : 0;
              const percentage = new Intl.NumberFormat(locale, {
                style: "percent",
                maximumFractionDigits: 1,
              }).format(share);
              const color = /^#[\da-f]{6}$/i.test(category.color)
                ? category.color
                : undefined;
              return (
                <li key={category.key} className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span
                      className="flex size-7 shrink-0 items-center justify-center rounded bg-gray-100 dark:bg-gray-800"
                      style={{ color }}
                    >
                      <ExpenseCategoryIcon
                        icon={category.icon}
                        className="size-4"
                      />
                    </span>
                    <span className="min-w-0 flex-1 break-words">
                      {category.label}
                    </span>
                    <span className="font-semibold break-all">
                      {currency(paise)}
                    </span>
                    <span className="text-theme-xs text-gray-600 dark:text-gray-400">
                      {percentage}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
                  >
                    <div
                      className="bg-success-600 h-full rounded-full"
                      style={{
                        width: `${share * 100}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">{t("allExpenses")}</h3>
        {records.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="search"
              className={cropControl}
              aria-label={t("search")}
              placeholder={t("search")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select
              className={cropControl}
              aria-label={t("category")}
              value={categoryKey}
              onChange={(event) => setCategoryKey(event.target.value)}
            >
              <option value="">{t("allCategories")}</option>
              {breakdown.map(({ category }) => (
                <option key={category.key} value={category.key}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {(query || categoryKey) && (
          <p
            role="status"
            className="text-theme-sm text-gray-600 dark:text-gray-300"
          >
            {t("filtered", {
              count: filtered.length,
              amount: currency(
                filtered.reduce(
                  (sum, { expense }) => sum + amountInPaise(expense.amount),
                  0,
                ),
              ),
            })}
          </p>
        )}
        {filtered.length === 0 ? (
          <p className="text-theme-sm text-gray-600 dark:text-gray-300">
            {t(records.length ? "noMatches" : "empty")}
          </p>
        ) : (
          <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
            {filtered.map(({ expense, activityName }) => {
              const { category, attachments } = expense;
              const color = /^#[\da-f]{6}$/i.test(category.color)
                ? category.color
                : undefined;
              return (
                <li key={expense.id} className="flex items-start gap-3 p-3">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-800"
                    style={{ color }}
                  >
                    <ExpenseCategoryIcon
                      icon={category.icon}
                      className="size-4.5"
                    />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm font-semibold">
                      <span className="break-words">{category.label}</span>
                      <span className="break-all">
                        {currency(amountInPaise(expense.amount))}
                      </span>
                    </div>
                    <p className="text-theme-xs text-gray-600 dark:text-gray-400">
                      {formatCropDate(expense.expense_date, locale)}
                    </p>
                    {activityName && (
                      <p className="text-theme-xs break-words text-gray-600 dark:text-gray-400">
                        {t("activity", { name: activityName })}
                      </p>
                    )}
                    {expense.notes && (
                      <p className="text-sm break-words whitespace-pre-line">
                        {expense.notes}
                      </p>
                    )}
                    {attachments.length > 0 && (
                      <div className="text-theme-xs mt-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-gray-600 dark:text-gray-400">
                          <PaperclipIcon
                            aria-hidden="true"
                            className="size-3.5"
                          />
                          {recordText("expenseAttachments", {
                            count: attachments.length,
                          })}
                        </span>
                        {attachments.map((attachment, index) => {
                          const url = authorizedAttachmentUrl(attachment.image);
                          return (
                            url && (
                              <a
                                key={attachment.id}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-light-700 focus-visible:outline-success-600 dark:text-blue-light-300 rounded hover:underline focus-visible:outline-2"
                              >
                                {recordText("openExpenseAttachment", {
                                  number: index + 1,
                                })}
                              </a>
                            )
                          );
                        })}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </TimelineDialogShell>
  );
}
