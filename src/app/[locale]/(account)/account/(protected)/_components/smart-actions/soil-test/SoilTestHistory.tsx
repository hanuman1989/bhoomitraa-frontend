"use client";
import { useTranslations } from "next-intl";
import { CalenderIcon } from "@/icons";
import type {
  SoilTestHistoryFilter,
  SoilTestHistoryItem,
} from "@/types/account/cropTimeline";
import { CropNotice, cropButton } from "../../../crops/_components/CropUi";
import SoilTestDeleteButton from "./SoilTestDeleteButton";

const filters: SoilTestHistoryFilter[] = ["all", "farm", "crop"];

/**
 * The farm's soil test reports, newest first, with All / Farm / Crop tabs and
 * Load more. Each item shows its date (or when it was saved), source, area,
 * counts and whether it applies here; the report shown now is marked.
 * A report this crop can delete has Delete; otherwise the API says why.
 */
export default function SoilTestHistory({
  filter,
  items,
  loading,
  error,
  hasMore,
  onFilter,
  onLoadMore,
  onRetry,
  onOpen,
  onDelete,
}: {
  filter: SoilTestHistoryFilter;
  items: SoilTestHistoryItem[];
  loading: boolean;
  error: string;
  hasMore: boolean;
  onFilter: (filter: SoilTestHistoryFilter) => void;
  onLoadMore: () => void;
  onRetry: () => void;
  onOpen: (report: SoilTestHistoryItem) => void;
  onDelete: (report: SoilTestHistoryItem) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const tt = useTranslations("farmerCropTimeline");
  const tc = useTranslations("farmerCrops");
  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label={t("filtersLabel")}
        className="flex flex-wrap gap-2"
      >
        {filters.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => onFilter(key)}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
              filter === key
                ? "border-success-600 bg-success-600 text-white"
                : "border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
            }`}
          >
            {t(`filters.${key}`)}
          </button>
        ))}
      </div>
      {items.length === 0 && !loading && !error && (
        <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
          {t("historyEmpty")}
        </p>
      )}
      <ul className="space-y-2">
        {items.map((report) => (
          <li
            key={report.id}
            className={`flex flex-col gap-3 rounded-2xl border p-3 sm:flex-row sm:items-center ${report.is_displayed ? "border-success-300 bg-success-25 dark:border-success-800 dark:bg-success-950" : "border-gray-200 dark:border-gray-700"}`}
          >
            <CalenderIcon
              aria-hidden="true"
              className="text-success-700 dark:text-success-300 size-5 shrink-0 max-sm:hidden"
            />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-gray-950 dark:text-white">
                {report.test_date_label ?? tc("unavailable")}
                {report.is_displayed && (
                  <span className="bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-200 rounded-full px-2 py-0.5 text-xs">
                    {t("shownNow")}
                  </span>
                )}
              </p>
              {!report.date_known && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {report.saved_date_label}
                </p>
              )}
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {[report.crop_label, report.source_label, report.area_label]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {t("filesCount", { count: report.files_count })} ·{" "}
                {t("resultsCount", { count: report.results_count })}
              </p>
              <p
                className={`text-xs ${report.applicability === "applicable" ? "text-success-700 dark:text-success-300" : "text-warning-700 dark:text-warning-300"}`}
              >
                {report.applicability_note}
              </p>
              {!report.can_delete && report.delete_blocker_label && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {report.delete_blocker_label}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => onOpen(report)}
                className={`${cropButton} min-h-11`}
              >
                {t("viewDetails")}
              </button>
              {report.can_delete && (
                <SoilTestDeleteButton onClick={() => onDelete(report)} />
              )}
            </div>
          </li>
        ))}
      </ul>
      {loading && (
        <p
          role="status"
          className="py-3 text-center text-sm text-gray-500 dark:text-gray-400"
        >
          {tt("smartActions.loading")}
        </p>
      )}
      {error && (
        <CropNotice error>
          {error}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={onRetry}
          >
            {tt("retry")}
          </button>
        </CropNotice>
      )}
      {hasMore && !loading && !error && (
        <button
          type="button"
          onClick={onLoadMore}
          className="text-success-700 dark:text-success-300 min-h-11 w-full rounded-xl text-sm font-semibold underline"
        >
          {t("loadMore")}
        </button>
      )}
    </div>
  );
}
