"use client";

import { useTranslations } from "next-intl";
import type {
  EvidenceStatus,
  RuleBuilderOptions,
} from "@/types/admin/soilProblemRule";
import type { EvidenceBlock } from "./soilProblemRuleUtils";

export default function RuleEvidenceField({
  options,
  value,
  blocks,
  changed,
  errors,
  disabled,
  onChange,
}: {
  options: RuleBuilderOptions["evidence_statuses"];
  value: EvidenceStatus;
  /** Why each level is not allowed for the current shape; null when allowed. */
  blocks: Record<EvidenceStatus, EvidenceBlock | null>;
  /** The evidence fell back to Suspected after an edit. */
  changed: boolean;
  errors: string[];
  disabled: boolean;
  onChange: (value: EvidenceStatus) => void;
}) {
  const t = useTranslations("soilProblemRules.dialog.evidence");
  return (
    <fieldset
      aria-describedby={errors.length ? "rule-evidence-error" : undefined}
    >
      <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-400">
        {t("title")}{" "}
        <span aria-hidden="true" className="text-error-600">
          *
        </span>
      </legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {options.map((option) => {
          const block = blocks[option.value];
          return (
            <label
              key={option.value}
              className="has-checked:border-brand-500 has-checked:bg-brand-25 has-focus-visible:outline-brand-500 dark:has-checked:bg-brand-500/10 has-checked:ring-brand-500 flex cursor-pointer flex-col gap-0.5 rounded-xl border border-gray-200 p-3 has-checked:ring-1 has-focus-visible:outline-2 has-disabled:cursor-not-allowed has-disabled:opacity-50 dark:border-gray-700"
            >
              <input
                type="radio"
                name="rule-evidence"
                value={option.value}
                checked={value === option.value}
                disabled={disabled || block !== null}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span
                lang="en"
                className="text-sm font-semibold text-gray-900 dark:text-white"
              >
                {option.label}
              </span>
              <span
                lang="hi"
                className="text-xs text-gray-500 dark:text-gray-400"
              >
                {option.label_hi}
              </span>
              <span className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                {block ? t(`blocked.${block}`) : option.help}
              </span>
            </label>
          );
        })}
      </div>
      {changed && (
        <p
          role="status"
          className="text-warning-700 dark:text-warning-400 mt-2 text-sm"
        >
          {t("changedNotice")}
        </p>
      )}
      {errors.length > 0 && (
        <p
          id="rule-evidence-error"
          role="alert"
          className="text-error-600 dark:text-error-400 mt-2 text-xs"
        >
          {errors.join(" ")}
        </p>
      )}
    </fieldset>
  );
}
