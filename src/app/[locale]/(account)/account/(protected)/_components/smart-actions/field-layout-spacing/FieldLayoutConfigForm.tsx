"use client";
import { useTranslations } from "next-intl";
import { InfoIcon, SlidersIcon } from "@/icons";
import type {
  FieldLayoutField,
  FieldLayoutOption,
} from "@/types/account/cropTimeline";
import type { LayoutValues, ValueProblem } from "./fieldLayoutForm";

const control =
  "h-11 w-full min-w-0 border border-gray-300 bg-white px-3 text-sm text-gray-900 shadow-theme-xs outline-none focus:border-success-500 focus:ring-3 focus:ring-success-500/15 disabled:opacity-50 aria-invalid:border-error-500 dark:border-gray-600 dark:bg-gray-900 dark:text-white";

/**
 * The chosen layout's values, one input per registry field in display units.
 * A value that differs from the master shows the recommended one; Reset puts
 * them all back.
 */
export default function FieldLayoutConfigForm({
  layout,
  fields,
  values,
  recommended,
  problems,
  serverErrors,
  disabled,
  onChange,
  onReset,
}: {
  layout: FieldLayoutOption | null;
  /** The fields that apply to the current values. */
  fields: FieldLayoutField[];
  values: LayoutValues;
  /** The master's values, in display units. */
  recommended: LayoutValues;
  problems: Record<string, ValueProblem>;
  /** Messages from the server, keyed by field. */
  serverErrors: Record<string, string>;
  disabled: boolean;
  onChange: (key: string, value: string) => void;
  onReset: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const customized = fields.some(
    (field) => (values[field.key] ?? "") !== (recommended[field.key] ?? ""),
  );
  const message = (key: string) => {
    const problem = problems[key];
    if (problem)
      return t(
        `errors.${problem.key}`,
        "limit" in problem ? { limit: problem.limit } : {},
      );
    return serverErrors[key];
  };

  return (
    <section
      aria-labelledby="field-layout-config"
      className="space-y-4 rounded-2xl border border-gray-200 p-4 dark:border-gray-700"
    >
      <div className="flex items-start gap-3">
        <SlidersIcon
          aria-hidden="true"
          className="text-success-700 dark:text-success-300 mt-0.5 size-5 shrink-0"
        />
        <div>
          <h4
            id="field-layout-config"
            className="font-semibold text-gray-950 dark:text-white"
          >
            {t("configTitle")}
          </h4>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t("configHint")}
          </p>
        </div>
      </div>

      {!layout ? (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {t("chooseLayout")}
        </p>
      ) : fields.length === 0 ? (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {t("noSpacing")}
        </p>
      ) : (
        fields.map((field) => {
          const id = `field-layout-${field.key}`;
          const error = message(field.key);
          const suggested = recommended[field.key] ?? "";
          const shownSuggestion =
            suggested !== "" && suggested !== (values[field.key] ?? "");
          const suggestion =
            field.type === "select"
              ? field.choices.find((choice) => choice.value === suggested)
                  ?.label
              : [suggested, field.unit_label].filter(Boolean).join(" ");
          return (
            <div key={field.key}>
              <label
                htmlFor={id}
                className="block text-sm font-semibold text-gray-900 dark:text-white"
              >
                {field.label}
                {(field.required || field.required_when) && (
                  <span aria-hidden="true" className="text-error-600 ms-0.5">
                    *
                  </span>
                )}
                <span className="block text-xs font-normal text-gray-500 dark:text-gray-400">
                  {field.label_alt}
                </span>
              </label>
              <div className="mt-1 flex">
                {field.type === "select" ? (
                  <select
                    id={id}
                    value={values[field.key] ?? ""}
                    disabled={disabled}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    onChange={(event) =>
                      onChange(field.key, event.target.value)
                    }
                    className={`${control} rounded-lg`}
                  >
                    {field.choices.map((choice) => (
                      <option key={choice.value} value={choice.value}>
                        {choice.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <input
                      id={id}
                      type="number"
                      inputMode={
                        field.type === "integer" ? "numeric" : "decimal"
                      }
                      step={field.type === "integer" ? 1 : "any"}
                      value={values[field.key] ?? ""}
                      disabled={disabled}
                      aria-invalid={Boolean(error) || undefined}
                      aria-describedby={error ? `${id}-error` : undefined}
                      onChange={(event) =>
                        onChange(field.key, event.target.value)
                      }
                      className={`${control} ${field.unit_label ? "rounded-s-lg" : "rounded-lg"}`}
                    />
                    {field.unit_label && (
                      <span className="flex h-11 shrink-0 items-center rounded-e-lg border border-s-0 border-gray-300 bg-gray-50 px-3 text-sm text-gray-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        {field.unit_label}
                      </span>
                    )}
                  </>
                )}
              </div>
              {error && (
                <p
                  id={`${id}-error`}
                  className="text-error-600 dark:text-error-400 mt-1 text-sm"
                >
                  {error}
                </p>
              )}
              {shownSuggestion && suggestion && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {t("recommended", { value: suggestion })}
                </p>
              )}
            </div>
          );
        })
      )}

      {layout && customized && !disabled && (
        <button
          type="button"
          onClick={onReset}
          className="text-success-700 dark:text-success-300 min-h-11 text-sm font-semibold underline"
        >
          {t("reset")}
        </button>
      )}
      {layout && (layout.is_method_specific || layout.reference_note) && (
        <div className="bg-success-50 text-success-800 dark:bg-success-950 dark:text-success-200 flex items-start gap-2 rounded-xl px-3 py-2 text-sm">
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div>
            {layout.is_method_specific && <p>{t("recommendedForMethod")}</p>}
            {layout.reference_note && <p>{layout.reference_note}</p>}
          </div>
        </div>
      )}
    </section>
  );
}
