"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { SoilTestParameter } from "@/types/account/cropTimeline";
import { cropControl } from "../../../crops/_components/CropUi";
import SoilTestParameterIcon from "./SoilTestParameterIcon";
import type { ResultDraft } from "./soilTestForm";

/**
 * One parameter of the results form: its badge and labels, the value as the
 * report writes it ("7.4", "< 0.1", "Trace") and its unit. pH has no unit
 * choice. A reporting basis (P or P₂O₅) is offered only where the registry
 * has one, behind a small link. A `hint` (where a read value came from, or
 * why to check it) shows under the field and is read with it.
 */
export default function SoilTestParameterField({
  parameter,
  draft,
  error,
  hint,
  disabled,
  onChange,
}: {
  parameter: SoilTestParameter;
  draft: ResultDraft;
  error: string | undefined;
  hint?: ReactNode;
  disabled: boolean;
  onChange: (draft: ResultDraft) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const [basisOpen, setBasisOpen] = useState(draft.basis !== "");
  const inputId = `soil-test-${parameter.code}`;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy =
    [hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ") ||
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
      {parameter.basis_options.length > 0 &&
        (basisOpen ? (
          <div className="grid grid-cols-5 items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
            <span className="col-span-3">{t("basisToggle")}</span>
            <select
              aria-label={t("basisLabel", { parameter: parameter.label })}
              value={draft.basis}
              disabled={disabled}
              onChange={(event) =>
                onChange({ ...draft, basis: event.target.value })
              }
              className={`${cropControl} col-span-2 min-h-11`}
            >
              <option value="">{t("basisNotStated")}</option>
              {parameter.basis_options.map((basis) => (
                <option key={basis.code} value={basis.code}>
                  {basis.label}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setBasisOpen(true)}
            className="text-success-700 dark:text-success-300 min-h-11 text-sm font-semibold underline"
          >
            {t("basisToggle")}
          </button>
        ))}
      {hint && (
        <div id={hintId} className="text-sm">
          {hint}
        </div>
      )}
      {error && (
        <p id={errorId} className="text-error-700 dark:text-error-300 text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
