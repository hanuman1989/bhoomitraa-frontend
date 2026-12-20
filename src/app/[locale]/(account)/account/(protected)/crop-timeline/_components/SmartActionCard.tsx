"use client";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, CheckLineIcon } from "@/icons";
import type { TimelineSmartAction } from "@/types/account/cropTimeline";
import { IconTile } from "./CategoryIcon";

export default function SmartActionCard({
  action,
  onClick,
}: {
  action: TimelineSmartAction;
  onClick: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions");
  // The API says whether the action's data is saved; the date shows only when known.
  const used = action.used;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`focus-visible:outline-success-600 flex min-h-15 w-full items-center gap-3 rounded-xl border px-3 py-2 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 ${used ? "border-success-200 bg-success-50 dark:border-success-800 dark:bg-success-950" : "hover:border-success-400 border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"}`}
    >
      <IconTile
        icon={action.icon}
        tone={action.tone}
        className="size-9 rounded-lg"
        iconClassName="size-4.5"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-gray-900 dark:text-white">
          {action.label}
        </span>
        <span
          className={`text-theme-xs block ${used ? "text-success-700 dark:text-success-300" : "text-gray-500 dark:text-gray-400"}`}
        >
          {used
            ? action.used_at_label
              ? t("used", { date: action.used_at_label })
              : t("usedUndated")
            : action.description}
        </span>
      </span>
      {used ? (
        <span className="bg-success-700 flex size-6 shrink-0 items-center justify-center rounded-full text-white">
          <CheckLineIcon aria-hidden="true" className="size-3.5" />
        </span>
      ) : (
        <ArrowRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-gray-400 rtl:rotate-180"
        />
      )}
    </button>
  );
}
