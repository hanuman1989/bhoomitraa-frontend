"use client";
import { useTranslations } from "next-intl";
import type {
  SoilTestParameter,
  SoilTestResult,
} from "@/types/account/cropTimeline";
import SoilTestParameterIcon from "./SoilTestParameterIcon";

/** One parameter row: its labels and the value exactly as reported, or Not available. */
function ResultRow({
  parameter,
  result,
}: {
  parameter: SoilTestParameter;
  result: SoilTestResult | undefined;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const tc = useTranslations("farmerCrops");
  const notes = [
    result?.basis_label ? t("basisValue", { basis: result.basis_label }) : null,
    result?.test_method
      ? t("methodValue", { method: result.test_method })
      : null,
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-3 py-3">
      <SoilTestParameterIcon parameter={parameter} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-gray-950 dark:text-white">
          {parameter.label}
        </p>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {parameter.other_label}
        </p>
      </div>
      <div className="text-end">
        {result ? (
          <p className="text-success-800 dark:text-success-200 text-lg font-bold break-all">
            {result.display_value}
            {result.unit_label && (
              <span className="ms-1 text-sm font-medium text-gray-600 dark:text-gray-300">
                {result.unit_label}
              </span>
            )}
          </p>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {tc("unavailable")}
          </p>
        )}
        {notes.length > 0 && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {notes.join(" · ")}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * Every parameter of a report in two groups, Main results and More results,
 * in registry order. Values are shown as reported; nothing is rated.
 */
export default function SoilTestResults({
  parameters,
  results,
}: {
  parameters: SoilTestParameter[];
  results: SoilTestResult[];
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const groups = [
    { key: "primary", title: t("mainResults") },
    { key: "more", title: t("moreResults") },
  ] as const;
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section
          key={group.key}
          aria-labelledby={`soil-test-group-${group.key}`}
          className="rounded-2xl border border-gray-200 px-4 dark:border-gray-700"
        >
          <h3
            id={`soil-test-group-${group.key}`}
            className="pt-3 font-bold text-gray-950 dark:text-white"
          >
            {group.title}
          </h3>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {parameters
              .filter((parameter) => parameter.group === group.key)
              .map((parameter) => (
                <ResultRow
                  key={parameter.code}
                  parameter={parameter}
                  result={results.find(
                    (result) => result.code === parameter.code,
                  )}
                />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
