"use client";
import { DialogTitle } from "@headlessui/react";
import { useTranslations } from "next-intl";
import { CloseLineIcon, LocationPinIcon, SproutIcon } from "@/icons";
import { cn } from "@/utils";
import type { FarmWithDetails } from "@/types/account/farm";
import { farmButton } from "../farmFormTypes";
import FarmDetailsChip from "./FarmDetailsChip";

const closeButton =
  "text-success-700 hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-300 flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 dark:hover:bg-gray-800";

/** Farm name, status and boundary chips, a one-line summary, Show on map and Close. */
export default function FarmDetailsHeader({
  farm,
  onShowOnMap,
  onClose,
}: {
  farm: FarmWithDetails;
  onShowOnMap: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("farmDetails");
  const { details } = farm;
  const summary = [
    [farm.village, farm.district?.name, farm.state?.name]
      .filter(Boolean)
      .join(", "),
    (details.area.actual ?? details.area.recorded).label,
    details.created_at_label && t("added", { date: details.created_at_label }),
    details.updated_at_label &&
      t("updated", { date: details.updated_at_label }),
  ].filter(Boolean);
  return (
    <header className="flex shrink-0 items-start gap-3 border-b border-gray-200 bg-white px-4 py-4 sm:gap-4 sm:px-6 sm:py-5 dark:border-gray-700 dark:bg-gray-900">
      <span
        aria-hidden="true"
        className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 hidden size-12 shrink-0 items-center justify-center rounded-xl sm:flex"
      >
        <SproutIcon className="size-7" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle className="min-w-0 text-xl font-bold break-words sm:text-2xl">
            {farm.name}
          </DialogTitle>
          <FarmDetailsChip tone={farm.is_active ? "success" : "warning"}>
            {details.status_label}
          </FarmDetailsChip>
          <FarmDetailsChip tone={farm.has_boundary ? "info" : "warning"}>
            {t(farm.has_boundary ? "boundaryMapped" : "noBoundary")}
          </FarmDetailsChip>
        </div>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          {summary.join(" · ")}
        </p>
      </div>
      {farm.has_boundary && (
        <button
          type="button"
          onClick={onShowOnMap}
          className={cn(
            farmButton,
            "hidden shrink-0 border-gray-300 px-4 text-gray-900 sm:inline-flex dark:border-gray-600 dark:text-gray-100",
          )}
        >
          <LocationPinIcon aria-hidden="true" className="size-5" />
          {t("showOnMap")}
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label={t("closeDialog")}
        className={closeButton}
      >
        <CloseLineIcon aria-hidden="true" className="size-6" />
      </button>
    </header>
  );
}

/** The header while the farm loads or can't be shown. */
export function FarmDetailsPlainHeader({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) {
  const t = useTranslations("farmDetails");
  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-gray-200 bg-white px-4 py-4 sm:px-6 dark:border-gray-700 dark:bg-gray-900">
      <DialogTitle className="min-w-0 flex-1 text-xl font-bold break-words sm:text-2xl">
        {title}
      </DialogTitle>
      <button
        type="button"
        onClick={onClose}
        aria-label={t("closeDialog")}
        className={closeButton}
      >
        <CloseLineIcon aria-hidden="true" className="size-6" />
      </button>
    </header>
  );
}
