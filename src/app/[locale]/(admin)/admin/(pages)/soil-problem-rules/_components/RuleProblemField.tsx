"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import ImagePreview from "@/components/common/ImagePreview";
import Badge from "@/components/admin/ui/badge/Badge";
import SearchableSelect, {
  type SearchResult,
} from "@/components/admin/common/SearchableSelect";
import { searchSoilProblemOptions } from "@/actions/admin/soilProblemRules";
import type { RuleProblem } from "@/types/admin/soilProblemRule";
import { toRuleProblem } from "./soilProblemRuleUtils";

async function searchProblems(
  text: string,
  page: number,
): Promise<SearchResult<RuleProblem>> {
  const result = await searchSoilProblemOptions(text, page);
  return result.success && result.data
    ? {
        items: result.data.data.map(toRuleProblem),
        lastPage: result.data.pagination.last_page,
      }
    : { error: result.message };
}

const ready = (problem: RuleProblem) =>
  problem.is_active && problem.verification_status === "verified";

export default function RuleProblemField({
  problem,
  locked,
  errors,
  disabled,
  onChange,
}: {
  problem: RuleProblem | null;
  /** A verified rule or a revision keeps its soil problem. */
  locked: boolean;
  errors: string[];
  disabled: boolean;
  onChange: (problem: RuleProblem) => void;
}) {
  const t = useTranslations("soilProblemRules.dialog.problem");
  const [changing, setChanging] = useState(!problem);
  const title = t("title");

  if (!problem || changing)
    return (
      <section>
        <SearchableSelect
          id="rule-problem"
          label={title}
          required
          autoFocus
          value={problem}
          onChange={(next) => {
            if (!next) return;
            onChange(next);
            setChanging(false);
          }}
          search={searchProblems}
          itemKey={(item) => item.id}
          itemLabel={(item) => item.name ?? `#${item.id}`}
          renderItem={(item) => <ProblemSummary problem={item} />}
          placeholder={t("placeholder")}
          hint={t("hint")}
          error={errors.join(" ") || undefined}
          disabled={disabled}
        />
        {problem && (
          <button
            type="button"
            onClick={() => setChanging(false)}
            className="text-brand-600 dark:text-brand-400 mt-1 min-h-9 text-sm font-medium"
          >
            {t("keep")}
          </button>
        )}
      </section>
    );

  return (
    <section aria-labelledby="rule-problem-title">
      <h3
        id="rule-problem-title"
        className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-400"
      >
        {title}{" "}
        <span aria-hidden="true" className="text-error-600">
          *
        </span>
      </h3>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
        <ProblemSummary problem={problem} large />
        {!locked && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setChanging(true)}
            className="min-h-10 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            {t("change")}
          </button>
        )}
      </div>
      {locked && (
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {t("locked")}
        </p>
      )}
      {errors.map((message) => (
        <p
          key={message}
          role="alert"
          className="text-error-600 dark:text-error-400 mt-1 text-xs"
        >
          {message}
        </p>
      ))}
    </section>
  );
}

function ProblemSummary({
  problem,
  large = false,
}: {
  problem: RuleProblem;
  large?: boolean;
}) {
  const t = useTranslations("soilProblemRules.dialog.problem");
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
      <ImagePreview
        src={problem.image_url ?? ""}
        alt=""
        width={large ? 48 : 36}
        height={large ? 48 : 36}
        className={`${large ? "size-12" : "size-9"} shrink-0 rounded-lg object-cover`}
      />
      <span className="min-w-0 flex-1">
        <span
          lang="en"
          className="block font-medium text-gray-900 dark:text-white"
        >
          {problem.name ?? `#${problem.id}`}
        </span>
        {problem.name_hi && (
          <span
            lang="hi"
            className="block text-xs text-gray-500 dark:text-gray-400"
          >
            {problem.name_hi}
          </span>
        )}
      </span>
      <Badge size="sm" color="light">
        {problem.type_label}
      </Badge>
      <Badge size="sm" color={ready(problem) ? "success" : "warning"}>
        {t(ready(problem) ? "ready" : "notReady")}
      </Badge>
    </span>
  );
}
