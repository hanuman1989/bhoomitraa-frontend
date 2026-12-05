"use client";

import type { Dispatch } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/utils";
import type { BuilderOption, RuleDraft } from "@/types/admin/soilProblemRule";
import {
  evaluateTryIt,
  usedGroups,
  type DraftAction,
} from "./soilProblemRuleUtils";

const resultClass = {
  match:
    "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400",
  no_match: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  unknown:
    "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400",
};

/** A logic test of the unsaved rule; it never calls the API. */
export default function RuleTryItPanel({
  draft,
  optionsById,
  problemName,
  evidenceLabel,
  dispatch,
}: {
  draft: RuleDraft;
  optionsById: ReadonlyMap<number, BuilderOption>;
  problemName: string;
  evidenceLabel: string;
  dispatch: Dispatch<DraftAction>;
}) {
  const t = useTranslations("soilProblemRules.dialog.tryIt");
  const optionIds = usedGroups(draft).flatMap((group) => group.optionIds);
  const result = evaluateTryIt(draft, draft.tryIt);
  return (
    <section
      aria-labelledby="rule-try-it-title"
      className="rounded-xl border border-gray-200 p-4 dark:border-gray-700"
    >
      <h3
        id="rule-try-it-title"
        className="font-semibold text-gray-900 dark:text-white"
      >
        {t("title")}{" "}
        <span className="text-sm font-normal text-gray-500 dark:text-gray-400">
          {t("subtitle")}
        </span>
      </h3>
      {optionIds.length ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {optionIds.map((id) => {
              const name = optionsById.get(id)?.name ?? `#${id}`;
              const value = draft.tryIt[id] ?? "yes";
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => dispatch({ type: "cycleTryIt", optionId: id })}
                  className="min-h-10 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  {name}: <strong>{t(`values.${value}`)}</strong>
                </button>
              );
            })}
          </div>
          <p
            role="status"
            className={cn(
              "mt-3 rounded-lg px-3 py-2 text-sm font-semibold",
              resultClass[result],
            )}
          >
            {t(`results.${result}`, {
              problem: problemName,
              evidence: evidenceLabel,
            })}
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {t("empty")}
        </p>
      )}
    </section>
  );
}
