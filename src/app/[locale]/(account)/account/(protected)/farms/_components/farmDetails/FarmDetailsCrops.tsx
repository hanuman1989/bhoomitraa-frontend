"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PlusIcon, SproutIcon } from "@/icons";
import { cn } from "@/utils";
import type { FarmDetails } from "@/types/account/farm";
import { farmPrimaryButton } from "../farmFormTypes";
import FarmDetailsChip from "./FarmDetailsChip";
import { farmDetailsCard, farmDetailsLink } from "./FarmDetailsSection";

/** One card per active crop on the farm, and a link to all its crops in Crop Manager. */
export default function FarmDetailsCrops({
  farmId,
  crops,
  canAddCrop,
  onTimeline,
  onAddCrop,
  onCropManager,
}: {
  farmId: number;
  crops: FarmDetails["crops"];
  /** Inactive farms can't take a new crop. */
  canAddCrop: boolean;
  onTimeline: (cycleId: number) => void;
  onAddCrop: () => void;
  /** Called as the Crop Manager link navigates. */
  onCropManager: () => void;
}) {
  const t = useTranslations("farmDetails.crops");
  const id = useId();
  const named = (...parts: (string | null)[]) =>
    parts.filter(Boolean).join(" · ");
  return (
    <section aria-labelledby={id} className={farmDetailsCard}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={id} className="text-lg font-bold">
          {t("title")}
        </h3>
        <Link
          href={`/account/crops?farm_id=${farmId}`}
          onClick={onCropManager}
          className={cn(farmDetailsLink, "-me-2")}
        >
          {t("viewAll")}
        </Link>
      </div>
      <ul className="mt-3 space-y-3">
        {crops.map((crop) => (
          <li
            key={crop.id}
            className="border-success-500 bg-success-50/60 dark:border-success-700 dark:bg-success-950/40 flex flex-wrap items-center gap-3 rounded-xl border p-3 sm:flex-nowrap"
          >
            <span
              aria-hidden="true"
              className="bg-success-100 text-success-700 dark:bg-success-900 dark:text-success-300 flex size-11 shrink-0 items-center justify-center rounded-xl"
            >
              <SproutIcon className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2">
                <strong className="text-base font-bold break-words">
                  {named(crop.crop, crop.variety)}
                </strong>
                <FarmDetailsChip tone="success">{t("current")}</FarmDetailsChip>
              </p>
              <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">
                {named(
                  crop.season,
                  crop.sowing_date_label &&
                    t("sown", { date: crop.sowing_date_label }),
                  crop.day_label,
                  crop.stage_label,
                )}
              </p>
            </div>
            {crop.has_timeline && (
              <button
                type="button"
                onClick={() => onTimeline(crop.id)}
                aria-label={
                  crops.length > 1
                    ? t("viewTimelineFor", {
                        crop: named(crop.crop, crop.variety),
                      })
                    : undefined
                }
                className={cn(farmPrimaryButton, "w-full sm:w-auto")}
              >
                {t("viewTimeline")}
              </button>
            )}
          </li>
        ))}
        {crops.length === 0 && (
          <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-gray-300 p-4 dark:border-gray-600">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {t("empty")}
            </p>
            {canAddCrop && (
              <button
                type="button"
                onClick={onAddCrop}
                className={farmPrimaryButton}
              >
                <PlusIcon aria-hidden="true" className="size-4" />
                {t("add")}
              </button>
            )}
          </li>
        )}
      </ul>
    </section>
  );
}
