"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type {
  ExpressionToken,
  RuleProblem,
} from "@/types/admin/soilProblemRule";
import { previewText } from "./soilProblemRuleUtils";

/** "IF … THEN …" in English and Hindi, whatever the interface language. */
export default function RuleConditionPreview({
  tokens,
  problem,
  evidence,
}: {
  tokens: ExpressionToken[];
  problem: RuleProblem | null;
  evidence: { label: string; label_hi: string } | undefined;
}) {
  const t = useTranslations("soilProblemRules.dialog.preview");
  const bold = (chunks: ReactNode) => <strong>{chunks}</strong>;
  return (
    <section
      aria-labelledby="rule-preview-title"
      className="border-success-200 bg-success-50 dark:border-success-800 dark:bg-success-500/10 rounded-xl border p-4"
    >
      <h3
        id="rule-preview-title"
        className="font-semibold text-gray-900 dark:text-white"
      >
        {t("title")}
      </h3>
      <p
        lang="en"
        aria-live="polite"
        className="mt-2 text-base text-gray-900 dark:text-white"
      >
        {t.rich("en", {
          b: bold,
          expression: previewText(tokens, "en") || t("emptyExpression"),
          problem: problem?.name ?? t("problemEn"),
          evidence: evidence?.label ?? "",
        })}
      </p>
      <p lang="hi" className="mt-1 text-sm text-gray-700 dark:text-gray-300">
        {t.rich("hi", {
          b: bold,
          expression: previewText(tokens, "hi") || t("emptyExpression"),
          problem: problem?.name_hi ?? problem?.name ?? t("problemHi"),
          evidence: evidence?.label_hi ?? "",
        })}
      </p>
    </section>
  );
}
