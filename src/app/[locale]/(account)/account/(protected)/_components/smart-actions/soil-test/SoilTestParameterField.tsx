"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@/icons";
import type { SoilTestParameter } from "@/types/account/cropTimeline";
import { cropControl } from "../../../crops/_components/CropUi";
import SoilTestParameterIcon from "./SoilTestParameterIcon";
import type { ResultDraft } from "./soilTestForm";

/** The method choice that shows the text field for a method the list does not have. */
const WRITTEN_OTHER = "written_other";

/**
 * One parameter of the results form: its badge and labels, the value as the
 * report writes it ("7.4", "< 0.1", "Trace") and its unit. pH has no unit
 * choice. More details from your report holds the reporting basis (only
 * where the parameter has options) and the test method, with the API's
 * labels; "Not written on report" sends nothing, and a method the list does
 * not have is typed as written. It opens by itself when a detail is set.
 */
export default function SoilTestParameterField({
  parameter,
  draft,
  error,
  warning,
  disabled,
  onChange,
}: {
  parameter: SoilTestParameter;
  draft: ResultDraft;
  error: string | undefined;
  /** What to check in a value read from the report, as the API words it. */
  warning?: string;
  disabled: boolean;
  onChange: (draft: ResultDraft) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const [detailsOpen, setDetailsOpen] = useState(
    draft.basis !== "" || draft.method !== "",
  );
  // Chosen before the method is typed; a typed method not in the list keeps it chosen.
  const [otherChosen, setOtherChosen] = useState(false);
  const methodListed = parameter.method_options.some(
    (method) => method.code === draft.method,
  );
  const writtenOther = otherChosen || (draft.method !== "" && !methodListed);
  const inputId = `soil-test-${parameter.code}`;
  const errorId = `${inputId}-error`;
  const warningId = `${inputId}-warning`;
  const detailsId = `${inputId}-details`;
  const describedBy =
    [error && errorId, warning && warningId].filter(Boolean).join(" ") ||
    undefined;
  return (
    <div className="bg-success-25 dark:bg-success-950 space-y-3 rounded-2xl p-3">
      <div className="flex items-center gap-3">
        <SoilTestParameterIcon parameter={parameter} />
        <label htmlFor={inputId} className="min-w-0">
          <span className="block font-semibold text-gray-950 dark:text-white">
            {parameter.label}
          </span>
          <span className="block text-sm text-gray-600 dark:text-gray-300">
            {parameter.other_label}
          </span>
        </label>
      </div>
      {/*
        The value takes three fifths of the row and its unit the rest; pH has
        no unit, so its value takes the whole row. The grid sets the widths:
        `cropControl` is already `w-full`, so no width class is added to it.
      */}
      <div className="grid grid-cols-5 gap-2">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={100}
          placeholder={t("enterValue")}
          value={draft.value}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(event) =>
            onChange({ ...draft, value: event.target.value })
          }
          className={`${cropControl} min-h-11 ${parameter.unitless ? "col-span-5" : "col-span-3"}`}
        />
        {!parameter.unitless && (
          <select
            aria-label={t("unitLabel", { parameter: parameter.label })}
            value={draft.unit}
            disabled={disabled}
            onChange={(event) =>
              onChange({ ...draft, unit: event.target.value })
            }
            className={`${cropControl} col-span-2 min-h-11`}
          >
            {parameter.units.map((unit) => (
              <option key={unit.code} value={unit.code}>
                {unit.label}
              </option>
            ))}
            <option value="">{t("unitNotKnown")}</option>
          </select>
        )}
      </div>
      <button
        type="button"
        aria-expanded={detailsOpen}
        aria-controls={detailsId}
        onClick={() => setDetailsOpen((open) => !open)}
        className="text-success-700 dark:text-success-300 inline-flex min-h-12 items-center gap-2 text-sm font-semibold underline"
      >
        {t("moreDetailsFromReport")}
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-4 transition ${detailsOpen ? "rotate-180" : ""}`}
        />
      </button>
      {detailsOpen && (
        <div
          id={detailsId}
          className="space-y-3 rounded-xl border border-gray-200 bg-white p-3 text-sm dark:border-gray-700 dark:bg-gray-900"
        >
          {parameter.basis_options.length > 0 && (
            <div className="space-y-1">
              <label
                htmlFor={`${inputId}-basis`}
                className="block font-semibold text-gray-800 dark:text-gray-100"
              >
                {t("reportingBasis")}
              </label>
              <select
                id={`${inputId}-basis`}
                value={draft.basis}
                disabled={disabled}
                onChange={(event) =>
                  onChange({ ...draft, basis: event.target.value })
                }
                className={`${cropControl} min-h-12`}
              >
                <option value="">{t("notWritten")}</option>
                {parameter.basis_options.map((basis) => (
                  <option key={basis.code} value={basis.code}>
                    {basis.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="space-y-1">
            <label
              htmlFor={`${inputId}-method`}
              className="block font-semibold text-gray-800 dark:text-gray-100"
            >
              {t("testMethod")}
            </label>
            <select
              id={`${inputId}-method`}
              value={writtenOther ? WRITTEN_OTHER : draft.method}
              disabled={disabled}
              onChange={(event) => {
                const other = event.target.value === WRITTEN_OTHER;
                setOtherChosen(other);
                onChange({ ...draft, method: other ? "" : event.target.value });
              }}
              className={`${cropControl} min-h-12`}
            >
              <option value="">{t("notWritten")}</option>
              {parameter.method_options.map((method) => (
                <option key={method.code} value={method.code}>
                  {method.label}
                </option>
              ))}
              <option value={WRITTEN_OTHER}>{t("methodWrittenOther")}</option>
            </select>
          </div>
          {writtenOther && (
            <div className="space-y-1">
              <label
                htmlFor={`${inputId}-method-text`}
                className="block font-semibold text-gray-800 dark:text-gray-100"
              >
                {t("methodAsWritten")}
              </label>
              <input
                id={`${inputId}-method-text`}
                type="text"
                autoComplete="off"
                maxLength={150}
                value={draft.method}
                disabled={disabled}
                onChange={(event) =>
                  onChange({ ...draft, method: event.target.value })
                }
                className={`${cropControl} min-h-12`}
              />
            </div>
          )}
          <p className="text-gray-600 dark:text-gray-300">{t("detailsHelp")}</p>
        </div>
      )}
      {warning && (
        <p
          id={warningId}
          className="border-warning-300 bg-warning-50 text-warning-800 dark:border-warning-700 dark:bg-warning-950 dark:text-warning-200 rounded-lg border p-2 text-sm"
        >
          {warning}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-error-700 dark:text-error-300 text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
