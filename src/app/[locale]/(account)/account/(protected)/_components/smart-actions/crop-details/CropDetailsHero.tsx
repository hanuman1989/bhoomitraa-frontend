"use client";
import type { CropDetailsSmartAction } from "@/types/account/cropTimeline";
import { CropImage } from "../../../crops/_components/CropUi";

const statusClasses: Record<CropDetailsSmartAction["cycle"]["status"], string> =
  {
    active:
      "bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-200",
    draft:
      "bg-warning-100 text-warning-800 dark:bg-warning-900 dark:text-warning-200",
    completed:
      "bg-blue-light-100 text-blue-light-800 dark:bg-blue-light-900 dark:text-blue-light-200",
    cancelled: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  };

/** Crop image, name in both languages with its status, then variety · season and farm · location. */
export default function CropDetailsHero({
  crop,
  cycle,
  variety,
  season,
  farm,
}: Pick<
  CropDetailsSmartAction,
  "crop" | "cycle" | "variety" | "season" | "farm"
>) {
  const varietyLine = [variety?.name, season?.name].filter(Boolean).join(" · ");
  const placeLine = [farm.name, farm.location_label]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="flex items-start gap-4">
      <CropImage
        src={crop.image}
        name={crop.name}
        className="size-16 rounded-2xl sm:size-22"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-xl font-bold text-gray-950 sm:text-2xl dark:text-white">
            {crop.name}
            {crop.other_name && (
              <span className="ms-1.5 text-base font-medium text-gray-500 dark:text-gray-400">
                · {crop.other_name}
              </span>
            )}
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusClasses[cycle.status]}`}
          >
            {cycle.status_label}
          </span>
        </div>
        {varietyLine && (
          <p className="mt-0.5 font-semibold text-gray-700 dark:text-gray-200">
            {varietyLine}
          </p>
        )}
        {placeLine && (
          <p className="text-theme-sm text-gray-500 dark:text-gray-400">
            {placeLine}
          </p>
        )}
      </div>
    </div>
  );
}
