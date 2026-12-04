"use client";
import { useEffect, useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { useTranslations, useFormatter } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import Label from "@/components/admin/form/Label";
import Input from "@/components/admin/form/input/InputField";
import { previewCropFieldLayout } from "@/actions/admin/cropFieldLayouts";
import type { FieldLayoutCalculation } from "@/types/account/cropTimeline";
import type {
  CropFieldLayoutFormValues,
  FieldLayoutDefinition,
  FieldLayoutConfiguration,
  FieldLayoutConfigurationField,
} from "@/types/admin/cropFieldLayout";
export function DensityCalculation({
  result,
}: {
  result?: FieldLayoutCalculation | null;
}) {
  const t = useTranslations("cropFieldLayouts.density"),
    format = useFormatter();
  const rows = [
    { key: "units_per_m2_effective", label: t("perM2") },
    { key: "units_per_acre", label: t("perAcre") },
    { key: "units_per_hectare", label: t("perHectare") },
  ];
  if (result?.result_type === "supports_and_plants")
    rows.push(
      { key: "supports", label: t("supports") },
      { key: "plants", label: t("plants") },
    );
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
        {t("check")}
      </h4>
      <dl className="space-y-2">
        {rows.map((row) => (
          <div key={row.key} className="flex justify-between gap-3 text-sm">
            <dt className="text-gray-600 dark:text-gray-400">{row.label}</dt>
            <dd className="font-semibold text-gray-900 dark:text-gray-100">
              {result?.values[row.key] === null ||
              result?.values[row.key] === undefined
                ? "—"
                : format.number(result.values[row.key]!, {
                    maximumFractionDigits: 4,
                  })}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-gray-500 dark:text-gray-400">{t("gross")}</p>
    </div>
  );
}
export default function SeedDensityCard({
  definition,
  fields,
  configuration,
  valid,
  busy,
}: {
  definition: FieldLayoutDefinition;
  fields: FieldLayoutConfigurationField[];
  configuration: FieldLayoutConfiguration;
  valid: boolean;
  busy: boolean;
}) {
  const t = useTranslations("cropFieldLayouts.density");
  const { control } = useFormContext<CropFieldLayoutFormValues>();
  const [attempt, setAttempt] = useState(0),
    [preview, setPreview] = useState<{
      key: string;
      result: FieldLayoutCalculation | null;
      error: string;
    } | null>(null);
  const key = JSON.stringify([definition.value, configuration, attempt]);
  useEffect(() => {
    if (!valid) return;
    let active = true;
    const timer = setTimeout(() => {
      void previewCropFieldLayout(definition.value, configuration)
        .then((result) => {
          if (active)
            setPreview({
              key,
              result: result.success ? (result.data ?? null) : null,
              error: result.success ? "" : result.message,
            });
        })
        .catch(() => {
          if (active) setPreview({ key, result: null, error: t("failed") });
        });
    }, 500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [definition.value, configuration, key, valid, t]);
  const calculationHelp = [
    ...new Set(
      definition.fields
        .filter((field) =>
          [
            "units_per_m2",
            "units_per_metre",
            "units_per_position",
            "plants_per_support",
            "plants_per_container",
            "units_per_site",
            "gap_filling_pct",
          ].includes(field.key),
        )
        .map((field) => field.help_text)
        .filter((text): text is string => Boolean(text)),
    ),
  ];
  const current = valid && preview?.key === key ? preview : null;
  const ready =
    current?.result?.status === "estimated" &&
    current.result.values.planting_units != null;
  return (
    <ComponentCard title={t("title")}>
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300 rounded-full px-2 py-1">
          {t("new")}
        </span>
        <span className="rounded-full bg-gray-100 px-2 py-1 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
          {t("optional")}
        </span>
        <span
          className={
            ready
              ? "bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 rounded-full px-2 py-1"
              : "bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300 rounded-full px-2 py-1"
          }
        >
          {t(ready ? "ready" : "unavailable")}
        </span>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="space-y-4">
          {fields.map((field) => (
            <Controller
              key={field.key}
              name={`configuration.${field.key}`}
              control={control}
              render={({ field: input, fieldState: { error } }) => (
                <div>
                  <Label htmlFor={`density-${field.key}`}>{field.label}</Label>
                  <Input
                    {...input}
                    id={`density-${field.key}`}
                    type="number"
                    value={input.value ?? ""}
                    disabled={busy}
                    min={field.min ?? undefined}
                    max={field.max ?? undefined}
                    step={
                      field.step ?? (field.type === "integer" ? 1 : undefined)
                    }
                    error={!!error}
                    aria-describedby={`density-${field.key}-help density-${field.key}-error`}
                  />
                  {field.help_text && (
                    <p
                      id={`density-${field.key}-help`}
                      className="mt-1 text-xs text-gray-500 dark:text-gray-400"
                    >
                      {field.help_text}
                    </p>
                  )}
                  {error?.message && (
                    <p
                      id={`density-${field.key}-error`}
                      role="alert"
                      className="text-error-600 dark:text-error-400 text-xs"
                    >
                      {error.message}
                    </p>
                  )}
                </div>
              )}
            />
          ))}
          {calculationHelp.length > 0 && (
            <aside className="rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
              <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {t("howCalculated")}
              </h4>
              {calculationHelp.map((text) => (
                <p
                  key={text}
                  className="mt-2 text-sm text-gray-600 dark:text-gray-300"
                >
                  {text}
                </p>
              ))}
            </aside>
          )}
          {definition.value === "pole_based" && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("poleHint")}
            </p>
          )}
        </div>
        <div
          aria-live="polite"
          className="bg-brand-25 dark:bg-brand-500/5 rounded-xl border border-gray-200 p-4 dark:border-gray-700"
        >
          <DensityCalculation result={current?.result} />
          {valid && !current && (
            <p role="status" className="mt-3 text-xs text-gray-500">
              {t("updating")}
            </p>
          )}
          {current?.error && (
            <div
              role="alert"
              className="text-error-600 dark:text-error-400 mt-3 text-sm"
            >
              <p>{current.error}</p>
              <button
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
                className="min-h-11 underline"
              >
                {t("retry")}
              </button>
            </div>
          )}
        </div>
      </div>
    </ComponentCard>
  );
}
