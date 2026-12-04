"use client";
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/utils";

export const farmDetailsCard =
  "rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 dark:border-gray-700 dark:bg-gray-900";
export const farmDetailsLink =
  "text-success-700 hover:text-success-800 focus-visible:outline-success-600 dark:text-success-300 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold underline underline-offset-2 focus-visible:outline-2";

/** A titled card of farm facts with an Edit link to its Edit Farm step. */
export default function FarmDetailsSection({
  title,
  editLabel,
  onEdit,
  empty,
  children,
}: {
  title: string;
  /** A visible label that names the action, such as "Add boundary"; defaults to "Edit". */
  editLabel?: string;
  onEdit: () => void;
  /** Shown instead of the facts when there are none. */
  empty?: string;
  children?: ReactNode;
}) {
  const t = useTranslations("farmDetails");
  const id = useId();
  return (
    <section aria-labelledby={id} className={farmDetailsCard}>
      <div className="flex items-center justify-between gap-3">
        <h3 id={id} className="text-lg font-bold">
          {title}
        </h3>
        <button
          type="button"
          onClick={onEdit}
          aria-label={
            editLabel ? undefined : t("editSection", { section: title })
          }
          className={cn(farmDetailsLink, "-me-2")}
        >
          {editLabel ?? t("edit")}
        </button>
      </div>
      {empty ? (
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{empty}</p>
      ) : (
        <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-4">{children}</dl>
      )}
    </section>
  );
}

/** One fact; an empty value reads "Not provided" (or `empty`) in grey. */
export function FarmDetailsItem({
  label,
  value,
  empty,
  wide = false,
}: {
  label: string;
  value?: string | number | null;
  empty?: string;
  wide?: boolean;
}) {
  const t = useTranslations("farmDetails");
  const missing = value === null || value === undefined || value === "";
  return (
    <div className={cn("min-w-0", wide && "col-span-2")}>
      <dt className="text-sm text-gray-500 dark:text-gray-400">{label}</dt>
      <dd
        className={cn(
          "mt-0.5 break-words whitespace-pre-line",
          missing
            ? "text-gray-400 dark:text-gray-500"
            : "font-semibold text-gray-900 dark:text-gray-100",
        )}
      >
        {missing ? (empty ?? t("notProvided")) : value}
      </dd>
    </div>
  );
}
