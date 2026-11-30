"use client";
import { useTranslations } from "next-intl";
import type { CropDetailsSmartAction } from "@/types/account/cropTimeline";

const green = "text-success-700 dark:text-success-300";

function DateTile({
  label,
  value,
  note,
  valueClassName = "text-gray-950 dark:text-white",
  noteClassName = "text-gray-500 dark:text-gray-400",
  className = "",
}: {
  label: string;
  value: string;
  note: string | null | undefined;
  valueClassName?: string;
  noteClassName?: string;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-gray-700 dark:bg-gray-800 ${className}`}
    >
      <dt className="text-theme-xs text-gray-500 dark:text-gray-400">
        {label}
      </dt>
      <dd className={`font-bold ${valueClassName}`}>{value}</dd>
      {note && <dd className={`text-theme-xs ${noteClassName}`}>{note}</dd>}
    </div>
  );
}

/** Sowing date, expected harvest and crop duration. On phones the duration moves into the facts list. */
export default function CropDetailsDates({
  dates,
}: {
  dates: CropDetailsSmartAction["dates"];
}) {
  const t = useTranslations("farmerCropTimeline");
  const unavailable = useTranslations("farmerCrops")("unavailable");
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <DateTile
        label={t("summary.sowingDate")}
        value={dates.sowing?.label ?? unavailable}
        note={dates.sowing?.day_label}
        noteClassName={`font-semibold ${green}`}
      />
      <DateTile
        label={t("summary.expectedHarvest")}
        value={dates.expected_harvest?.label ?? unavailable}
        note={dates.expected_harvest?.in_label}
      />
      <DateTile
        className="hidden sm:block"
        label={t("smartActions.cropDetails.duration")}
        value={dates.duration_label ?? unavailable}
        valueClassName={dates.duration_label ? green : undefined}
        note={
          dates.duration_label
            ? t("smartActions.cropDetails.varietyMaturity")
            : null
        }
      />
    </dl>
  );
}
