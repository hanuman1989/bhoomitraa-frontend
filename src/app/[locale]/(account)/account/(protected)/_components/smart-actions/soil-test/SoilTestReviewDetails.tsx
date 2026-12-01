"use client";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@/icons";
import { cropControl } from "../../../crops/_components/CropUi";
import type { ReportDetailsDraft } from "./soilTestForm";

/** One labelled detail input with its error, linked for screen readers. */
function DetailField({
  id,
  label,
  type,
  value,
  max,
  maxLength,
  error,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  type: "date" | "text";
  value: string;
  max?: string;
  maxLength?: number;
  error: string | undefined;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1 text-sm">
      <label
        htmlFor={id}
        className="block font-medium text-gray-700 dark:text-gray-200"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        max={max}
        maxLength={maxLength}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={cropControl}
      />
      {error && (
        <p id={`${id}-error`} className="text-error-700 dark:text-error-300">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * "More details (optional)" of the review form, folded away: the test date,
 * sample date, laboratory and report number read from the report. Each can be
 * changed or cleared; a blank one is not saved.
 */
export default function SoilTestReviewDetails({
  details,
  fromReport,
  open,
  errors,
  disabled,
  onToggle,
  onChange,
}: {
  details: ReportDetailsDraft;
  /** The reading found at least one detail. */
  fromReport: boolean;
  open: boolean;
  errors: Partial<Record<keyof ReportDetailsDraft, string>>;
  disabled: boolean;
  onToggle: () => void;
  onChange: (details: ReportDetailsDraft) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const today = new Date().toLocaleDateString("en-CA");
  return (
    <section className="rounded-2xl border border-gray-200 dark:border-gray-700">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="soil-test-review-details"
        onClick={onToggle}
        className="focus-visible:outline-success-600 flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-3 text-start font-semibold text-gray-800 focus-visible:outline-2 dark:text-gray-100"
      >
        <span className="flex-1">
          {t("moreDetails")}
          {fromReport && (
            <span className="block text-sm font-normal text-gray-500 dark:text-gray-400">
              {t("review.detailsFromReport")}
            </span>
          )}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-5 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          id="soil-test-review-details"
          className="grid gap-3 border-t border-gray-200 p-4 sm:grid-cols-2 dark:border-gray-700"
        >
          <DetailField
            id="soil-test-review-test-date"
            label={t("testDate")}
            type="date"
            value={details.testDate}
            max={today}
            error={errors.testDate}
            disabled={disabled}
            onChange={(testDate) => onChange({ ...details, testDate })}
          />
          <DetailField
            id="soil-test-review-sample-date"
            label={t("review.sampleDate")}
            type="date"
            value={details.sampleDate}
            max={today}
            error={errors.sampleDate}
            disabled={disabled}
            onChange={(sampleDate) => onChange({ ...details, sampleDate })}
          />
          <DetailField
            id="soil-test-review-laboratory"
            label={t("laboratory")}
            type="text"
            value={details.laboratory}
            maxLength={200}
            error={errors.laboratory}
            disabled={disabled}
            onChange={(laboratory) => onChange({ ...details, laboratory })}
          />
          <DetailField
            id="soil-test-review-report-number"
            label={t("review.reportNumber")}
            type="text"
            value={details.reportNumber}
            maxLength={100}
            error={errors.reportNumber}
            disabled={disabled}
            onChange={(reportNumber) => onChange({ ...details, reportNumber })}
          />
        </div>
      )}
    </section>
  );
}
