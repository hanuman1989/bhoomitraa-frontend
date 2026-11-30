"use client";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, InfoIcon } from "@/icons";
import type { SowingMethodOption } from "@/types/account/cropTimeline";
import { hasDetails } from "./sowingMethods";

/**
 * The chosen method under the grid: its titles in both languages, its short
 * description and, when the API has more, the link to the full details.
 */
export default function SowingMethodInfo({
  method,
  focusDetails,
  onDetails,
}: {
  method: SowingMethodOption;
  /** Back from the details view: the link takes focus, so it scrolls into view. */
  focusDetails: boolean;
  onDetails: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.sowingMethod");
  const tc = useTranslations("farmerCrops");
  const title = method.title ?? tc("unavailable");
  return (
    <div className="bg-success-50 dark:bg-success-950 rounded-2xl px-4 py-3">
      <div className="flex items-start gap-3">
        <InfoIcon
          aria-hidden="true"
          className="text-success-700 dark:text-success-300 mt-0.5 size-5 shrink-0"
        />
        <div className="min-w-0">
          <p className="text-lg font-bold text-gray-950 dark:text-white">
            {method.other_title
              ? t("methodPair", { title, other: method.other_title })
              : title}
          </p>
          {method.short_description && (
            <p className="mt-1 text-gray-700 dark:text-gray-200">
              {method.short_description}
            </p>
          )}
          {!method.available && (
            <p className="text-warning-700 dark:text-warning-300 mt-1 text-sm font-semibold">
              {method.unavailable_label}
            </p>
          )}
        </div>
      </div>
      {hasDetails(method) && (
        <button
          type="button"
          autoFocus={focusDetails}
          onClick={onDetails}
          className="border-success-200 text-success-700 hover:text-success-800 focus-visible:outline-success-600 dark:border-success-800 dark:text-success-300 mt-3 flex min-h-11 w-full items-center justify-between gap-3 border-t pt-3 text-start font-semibold focus-visible:outline-2"
        >
          {t("fullDetails")}
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 shrink-0 rtl:rotate-180"
          />
        </button>
      )}
    </div>
  );
}
