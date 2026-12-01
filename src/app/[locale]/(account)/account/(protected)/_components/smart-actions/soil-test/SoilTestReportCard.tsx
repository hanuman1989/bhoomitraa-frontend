"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  CalenderIcon,
  CheckCircleIcon,
  EyeIcon,
  FileIcon,
  FlaskConicalIcon,
  PlusIcon,
  SproutIcon,
} from "@/icons";
import type { SoilTestReportSummary } from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";

function Fact({
  icon,
  value,
  label,
}: {
  icon: ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="text-success-700 dark:text-success-300 mt-0.5 shrink-0">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="font-semibold break-words text-gray-950 dark:text-white">
          {value}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </div>
  );
}

/**
 * One report's card: where it came from, its test date (or when it was saved),
 * the area and the lab, with View Report when it has files, or Attach Report
 * when it has none and the farmer may add one. Values the farmer checked after
 * a reading carry the API's "Checked by you" label beside the source.
 */
export default function SoilTestReportCard({
  report,
  canAttach,
  onViewReport,
  onAttach,
}: {
  report: SoilTestReportSummary;
  canAttach: boolean;
  onViewReport: () => void;
  onAttach: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const tc = useTranslations("farmerCrops");
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-gray-200 p-4 sm:flex-row sm:items-center dark:border-gray-700">
      <span className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 flex size-16 shrink-0 items-center justify-center rounded-2xl max-sm:hidden">
        <FileIcon aria-hidden="true" className="size-8" />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <h3 className="text-lg font-bold text-gray-950 dark:text-white">
            {report.source_label}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {report.other_source_label}
          </p>
          {report.confirmation_label && (
            <p className="bg-success-50 text-success-800 dark:bg-success-950 dark:text-success-200 mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold">
              <CheckCircleIcon aria-hidden="true" className="size-4" />
              {report.confirmation_label}
            </p>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Fact
            icon={<CalenderIcon aria-hidden="true" className="size-5" />}
            value={report.test_date_label ?? tc("unavailable")}
            label={
              report.date_known
                ? `${t("testDateLabel")} · ${t("testDateLabelOther")}`
                : report.saved_date_label
            }
          />
          <Fact
            icon={<SproutIcon aria-hidden="true" className="size-5" />}
            value={report.area_label}
            label={report.other_area_label}
          />
          {report.laboratory_name && (
            <Fact
              icon={<FlaskConicalIcon aria-hidden="true" className="size-5" />}
              value={report.laboratory_name}
              label={`${t("laboratoryLabel")} · ${t("laboratoryLabelOther")}`}
            />
          )}
        </div>
      </div>
      {report.files_count > 0 ? (
        <button
          type="button"
          onClick={onViewReport}
          className={`${cropButton} min-h-11 shrink-0`}
        >
          <EyeIcon aria-hidden="true" className="size-4" />
          <span className="text-start">
            <span className="block">{t("viewReport")}</span>
            <span className="block text-xs font-normal">
              {t("viewReportOther")}
            </span>
          </span>
        </button>
      ) : (
        canAttach && (
          <button
            type="button"
            onClick={onAttach}
            className={`${cropButton} min-h-11 shrink-0`}
          >
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("attachReport")}
          </button>
        )
      )}
    </section>
  );
}
