"use client";

import { useWatch, type Control } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import { AlertIcon, CheckLineIcon, ClipboardListIcon, InfoIcon } from "@/icons";
import type {
  SoilTestStandardFormValues,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";
import { analyseRanges } from "./standardRanges";
import { statusName } from "./standardForm";

export default function StandardSummary({
  control,
  options,
  savedCode,
  conflictCode,
}: {
  control: Control<SoilTestStandardFormValues>;
  options: SoilTestStandardOptions;
  savedCode: string | null;
  conflictCode: string | null;
}) {
  const t = useTranslations("soilTestStandards"),
    locale = useLocale();
  const values = useWatch({ control }) as SoilTestStandardFormValues;
  const parameter = options.parameters.find(
    (item) => item.code === values.parameter_code,
  );
  const analysis = analyseRanges(values.ranges);
  const unit = parameter?.units.find((item) => item.code === values.unit_code);
  const method = options.methods.find(
    (item) => item.code === values.test_method,
  );
  const states = options.states
    .filter((state) => values.region_ids.includes(state.id))
    .map((state) => state.name);
  const levels = values.ranges
    .filter((range) => range.status_code)
    .map((range) => statusName(range.status_code, options.statuses, locale));

  const details = [
    [t("summary.parameter"), parameter?.label ?? t("basic.selectParameter")],
    [t("summary.code"), savedCode ?? t("basic.codeGenerated")],
    [
      t("summary.unitMethod"),
      `${unit?.label ?? t("none")} · ${method?.label ?? t("noMethod")}`,
    ],
    [
      t("summary.regionScope"),
      values.region_scope === "all"
        ? t("allIndia")
        : states.join(", ") || t("summary.noStates"),
    ],
    [t("summary.levels"), levels.join(", ") || t("summary.noLevels")],
    [
      t("summary.link"),
      values.nutrient_codes.join(", ") || t("summary.notLinked"),
    ],
  ];
  const checks: [boolean, string][] = [
    [
      !!values.parameter_code && !!values.unit_code && !!values.reporting_basis,
      t("summary.checks.basics"),
    ],
    [!!values.test_method, t("summary.checks.method")],
    [
      values.ranges.length > 0 &&
        analysis.rowErrors.every((errors) => !errors.length),
      t("summary.checks.ranges"),
    ],
    [!analysis.overlaps.length, t("summary.checks.overlaps")],
    [!analysis.gaps.length, t("summary.checks.gaps")],
    [
      values.region_scope === "all" || values.region_ids.length > 0,
      t("summary.checks.region"),
    ],
    [!conflictCode, t("summary.checks.conflict")],
  ];

  return (
    <ComponentCard
      title={
        <span className="flex items-center gap-2">
          <ClipboardListIcon
            aria-hidden="true"
            className="text-brand-500 size-5"
          />
          {t("summary.title")}
        </span>
      }
      className="shadow-theme-xs rounded-xl"
    >
      <dl className="divide-y divide-gray-100 dark:divide-gray-800">
        {details.map(([label, value]) => (
          <div key={label} className="py-2.5 first:pt-0">
            <dt className="text-xs text-gray-500 dark:text-gray-400">
              {label}
            </dt>
            <dd className="mt-0.5 text-sm font-semibold break-words text-gray-900 dark:text-gray-100">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("summary.readiness")}
        </h4>
        <ul className="mt-2 space-y-1.5 text-sm">
          {checks.map(([ok, label]) => (
            <li
              key={label}
              className="flex items-start gap-2 text-gray-700 dark:text-gray-300"
            >
              {ok ? (
                <CheckLineIcon
                  aria-hidden="true"
                  className="text-success-600 dark:text-success-400 mt-0.5 size-4 shrink-0"
                />
              ) : (
                <AlertIcon
                  aria-hidden="true"
                  className="text-warning-600 dark:text-warning-400 mt-0.5 size-4 shrink-0"
                />
              )}
              <span>
                <span className="sr-only">
                  {t(ok ? "summary.ready" : "summary.notReady")}:{" "}
                </span>
                {label}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300 flex gap-2 rounded-lg p-3 text-xs leading-5">
        <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t("summary.help")}
      </p>
    </ComponentCard>
  );
}
