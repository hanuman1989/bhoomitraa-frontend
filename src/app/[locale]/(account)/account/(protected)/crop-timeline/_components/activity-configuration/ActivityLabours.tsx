"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Tooltip from "@/components/common/Tooltip";
import {
  ChevronDownIcon,
  GroupIcon,
  LinkIcon,
  PhoneIcon,
  TrashBinIcon,
  UserIcon,
} from "@/icons";
import type { TimelineActivity } from "@/types/account/cropTimeline";
import type { FarmCropLabour } from "@/types/account/farmCropLabour";
import { formatCropDate } from "../../../crops/_components/CropUi";
import { amountInPaise, formatCurrency } from "./ActivityExpenses";

export default function ActivityLabours({
  labours,
  disabled,
  onDelete,
}: {
  labours: FarmCropLabour[];
  status: TimelineActivity["status"];
  disabled: boolean;
  onDelete: (labour: FarmCropLabour) => void;
}) {
  const t = useTranslations("farmerCropTimeline.records");
  const common = useTranslations("farmerCropTimeline.labourDialog");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);
  const [expandedContactId, setExpandedContactId] = useState<number | null>(
    null,
  );

  if (labours.length === 0) return null;

  const totalPaise = labours.reduce(
    (total, labour) => total + amountInPaise(labour.amount),
    0,
  );
  const panelId = `activity-labours-${labours[0].activity_id ?? labours[0].id}`;

  return (
    <section className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((current) => !current)}
        className="focus-visible:outline-success-600 flex min-h-12 w-full flex-wrap items-center gap-2 bg-gray-50 px-3 py-2 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 dark:bg-gray-800"
      >
        <GroupIcon
          aria-hidden="true"
          className="text-success-700 dark:text-success-300 size-4.5 shrink-0"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-gray-900 dark:text-white">
            {t("labour")}
          </span>
          <span className="text-theme-xs block text-gray-500 dark:text-gray-400">
            {t("laboursRecorded", { count: labours.length })}
          </span>
        </span>
        <span className="text-end">
          <span className="text-theme-xs block text-gray-500 dark:text-gray-400">
            {common("totalPaid")}
          </span>
          <strong className="text-success-700 dark:text-success-300 block text-sm font-bold">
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
          {labours.map((labour) => {
            const name =
              labour.labour_contact?.name ?? common("withoutContact");
            const mobile = labour.labour_contact?.mobile_number;
            const initials = labour.labour_contact?.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((word) => Array.from(word)[0])
              .join("")
              .toLocaleUpperCase(locale);
            const workDate = formatCropDate(labour.work_date, locale);
            const deleteLabel = t("deleteLabour", { name, date: workDate });
            const contactPanelId = `labour-contact-${labour.id}`;
            const contactExpanded = expandedContactId === labour.id;
            return (
              <li key={labour.id} className="space-y-2 px-3 py-3">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                  >
                    {initials || <UserIcon className="size-4.5" />}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:justify-between sm:gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                        {name}
                      </p>
                      <p className="text-theme-xs mt-1 text-gray-500 dark:text-gray-400">
                        {t("workedOn", { date: workDate })}
                      </p>
                    </div>
                    <div className="shrink-0 self-end text-end sm:self-auto">
                      <p className="text-sm font-bold text-gray-900 dark:text-white">
                        {formatCurrency(amountInPaise(labour.amount), locale)}
                      </p>
                      <p className="text-theme-xs mt-1 text-gray-500 dark:text-gray-400">
                        {t("paidOn", {
                          date: formatCropDate(labour.payment_date, locale),
                        })}
                      </p>
                    </div>
                  </div>
                  <Tooltip
                    content={deleteLabel}
                    side="start"
                    className="shrink-0"
                  >
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onDelete(labour)}
                      aria-label={deleteLabel}
                      className="hover:text-error-600 focus-visible:outline-success-600 flex size-9 items-center justify-center rounded-lg text-gray-500 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-400"
                    >
                      <TrashBinIcon aria-hidden="true" className="size-4" />
                    </button>
                  </Tooltip>
                </div>
                {labour.notes && (
                  <p className="text-sm break-words whitespace-pre-line text-gray-700 dark:text-gray-300">
                    {labour.notes}
                  </p>
                )}
                {(mobile || labour.expense) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {mobile && (
                      <button
                        type="button"
                        aria-expanded={contactExpanded}
                        aria-controls={contactPanelId}
                        aria-label={t("contactLabour", { name })}
                        onClick={() =>
                          setExpandedContactId((current) =>
                            current === labour.id ? null : labour.id,
                          )
                        }
                        className="focus-visible:outline-success-600 border-success-600 text-theme-xs text-success-700 hover:bg-success-50 dark:border-success-700 dark:text-success-300 dark:hover:bg-success-950 inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
                      >
                        <PhoneIcon aria-hidden="true" className="size-3.5" />
                        {t("contact")}
                      </button>
                    )}
                    {labour.expense && (
                      <span className="text-theme-xs text-success-700 dark:text-success-300 ms-auto inline-flex items-center gap-1">
                        <LinkIcon aria-hidden="true" className="size-3.5" />
                        {t("expenseLinked")}
                      </span>
                    )}
                  </div>
                )}
                {mobile && contactExpanded && (
                  <div
                    id={contactPanelId}
                    className="rounded-lg bg-gray-50 px-3 py-2 dark:bg-gray-800"
                  >
                    <a
                      href={`tel:${mobile}`}
                      aria-label={t("callLabour", { name, mobile })}
                      className="focus-visible:outline-success-600 text-success-700 dark:text-success-300 inline-flex min-h-9 items-center gap-2 rounded text-sm font-medium underline underline-offset-2 focus-visible:outline-2"
                    >
                      <PhoneIcon aria-hidden="true" className="size-4" />
                      <bdi>{mobile}</bdi>
                    </a>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
