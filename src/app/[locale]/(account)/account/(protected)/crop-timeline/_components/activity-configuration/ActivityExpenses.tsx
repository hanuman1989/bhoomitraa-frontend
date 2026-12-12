"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ChevronDownIcon,
  PaperclipIcon,
  TrashBinIcon,
  WalletIcon,
} from "@/icons";
import type { TimelineActivity } from "@/types/account/cropTimeline";
import type { FarmCropExpense } from "@/types/account/farmCropExpense";
import ExpenseCategoryIcon from "./ExpenseCategoryIcon";

export function amountInPaise(amount: string): number {
  const match = /^(\d+)\.(\d{2})$/.exec(amount);
  if (!match) throw new Error("Invalid expense amount");
  return Number(match[1]) * 100 + Number(match[2]);
}

export function formatCurrency(paise: number, locale: string): string {
  return new Intl.NumberFormat(locale.startsWith("hi") ? "hi-IN" : "en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

function formatDate(value: string, locale: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat(locale.startsWith("hi") ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export function authorizedAttachmentUrl(imageUrl: string): string | null {
  try {
    const pathname = new URL(imageUrl).pathname;
    const start = pathname.indexOf("/account/farm-crop-expenses/");
    if (start < 0) return null;
    const localPath = pathname.slice(start);
    return /^\/account\/farm-crop-expenses\/\d+\/attachments\/\d+$/.test(
      localPath,
    )
      ? localPath
      : null;
  } catch {
    return null;
  }
}

export default function ActivityExpenses({
  expenses,
  disabled,
  onDelete,
}: {
  expenses: FarmCropExpense[];
  status: TimelineActivity["status"];
  disabled: boolean;
  onDelete: (expense: FarmCropExpense) => void;
}) {
  const t = useTranslations("farmerCropTimeline.records");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);

  if (expenses.length === 0) return null;

  const totalPaise = expenses.reduce(
    (total, expense) => total + amountInPaise(expense.amount),
    0,
  );
  const panelId = `activity-expenses-${expenses[0].activity_id ?? expenses[0].id}`;

  return (
    <section className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((current) => !current)}
        className="focus-visible:outline-success-600 flex min-h-12 w-full flex-wrap items-center gap-2 bg-gray-50 px-3 py-2 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 dark:bg-gray-800"
      >
        <WalletIcon
          aria-hidden="true"
          className="size-4.5 text-success-700 dark:text-success-300"
        />
        <span className="flex-1 text-sm font-semibold text-gray-900 dark:text-white">
          {t("expenses")}
        </span>
        <span className="text-theme-xs text-gray-500 dark:text-gray-400">
          {t("expensesRecorded", { count: expenses.length })}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="text-theme-xs text-gray-500 dark:text-gray-400">
            {t("expensesTotal")}
          </span>
          <strong className="text-sm font-bold text-success-700 dark:text-success-300">
            {formatCurrency(totalPaise, locale)}
          </strong>
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>
      {expanded && (
        <ul
          id={panelId}
          className="divide-y divide-gray-200 dark:divide-gray-700"
        >
          {expenses.map((expense) => {
            const otherLocale = locale.startsWith("hi") ? "en" : "hi";
            const secondaryLabel =
              expense.category.translations[otherLocale] ?? "";
            const amount = formatCurrency(amountInPaise(expense.amount), locale);
            const categoryColor = /^#[\da-f]{6}$/i.test(expense.category.color)
              ? expense.category.color
              : undefined;

            return (
              <li
                key={expense.id}
                className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-start"
              >
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-800"
                  style={categoryColor ? { color: categoryColor } : undefined}
                >
                  <ExpenseCategoryIcon
                    icon={expense.category.icon}
                    className="size-4.5"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {expense.category.label}
                  </p>
                  {secondaryLabel &&
                    secondaryLabel !== expense.category.label && (
                      <p className="text-theme-xs text-gray-500 dark:text-gray-400">
                        {secondaryLabel}
                      </p>
                    )}
                  <p className="text-theme-xs mt-1 text-gray-500 dark:text-gray-400">
                    {formatDate(expense.expense_date, locale)}
                  </p>
                  {expense.notes && (
                    <p className="mt-2 break-words whitespace-pre-line text-sm text-gray-700 dark:text-gray-300">
                      {expense.notes}
                    </p>
                  )}
                  {expense.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-theme-xs text-gray-600 dark:text-gray-400">
                      <span className="inline-flex items-center gap-1">
                        <PaperclipIcon aria-hidden="true" className="size-3.5" />
                        {t("expenseAttachments", {
                          count: expense.attachments.length,
                        })}
                      </span>
                      {expense.attachments.map((attachment, index) => {
                        const url = authorizedAttachmentUrl(attachment.image);
                        return url ? (
                          <a
                            key={attachment.id}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={t("openExpenseAttachment", {
                              number: index + 1,
                            })}
                            className="inline-flex items-center gap-1 rounded text-blue-light-700 hover:underline focus-visible:outline-success-600 focus-visible:outline-2 dark:text-blue-light-300"
                          >
                            <PaperclipIcon
                              aria-hidden="true"
                              className="size-3.5"
                            />
                            {t("openExpenseAttachment", {
                              number: index + 1,
                            })}
                          </a>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                    {amount}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onDelete(expense)}
                    aria-label={t("deleteExpense", {
                      category: expense.category.label,
                      date: formatDate(expense.expense_date, locale),
                    })}
                    className="hover:text-error-600 focus-visible:outline-success-600 flex size-9 items-center justify-center rounded-lg text-gray-500 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-400"
                  >
                    <TrashBinIcon aria-hidden="true" className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
