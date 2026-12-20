"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import Tooltip from "@/components/common/Tooltip";
import { AlertIcon } from "@/icons";
import type { CalculatorReadiness } from "@/types/admin/calculatorReadiness";

/**
 * Seed Calculator readiness exactly as the backend decided it. Issue labels go in a
 * tooltip, or below the chip with `showIssues`. A ready record that still has issues
 * (a warning such as missing viability) gets a warning icon.
 */
export default function CalculatorReadinessChip({
  readiness,
  showIssues = false,
}: {
  readiness: CalculatorReadiness;
  showIssues?: boolean;
}) {
  const t = useTranslations("ui.calculatorReadiness");
  const id = useId();
  const { calculator_ready: ready, calculator_issues: issues } = readiness;
  const labels = issues.map(
    (code) => readiness.calculator_issue_labels[code] ?? code,
  );
  const chip = (
    <span
      className={`text-theme-xs inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
        ready
          ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400"
          : "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-orange-400"
      }`}
    >
      {t(ready ? "ready" : "notReady")}
      {ready && labels.length > 0 && (
        <AlertIcon
          aria-hidden="true"
          className="text-warning-600 size-3.5 dark:text-orange-400"
        />
      )}
    </span>
  );

  if (showIssues) {
    return (
      <div className="space-y-2">
        {chip}
        {labels.length > 0 && (
          <ul
            aria-label={t(ready ? "warnings" : "issues")}
            className={`list-disc space-y-0.5 ps-5 text-sm ${
              ready
                ? "text-warning-700 dark:text-orange-400"
                : "text-gray-700 dark:text-gray-300"
            }`}
          >
            {labels.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (labels.length === 0) return chip;
  return (
    <Tooltip content={labels.join(" · ")} id={id} side="start">
      <span
        tabIndex={0}
        aria-describedby={id}
        className="focus-visible:shadow-focus-ring rounded-full outline-none"
      >
        {chip}
      </span>
    </Tooltip>
  );
}
