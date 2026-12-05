"use client";

import { Fragment, type ChangeEvent, type Dispatch } from "react";
import { useTranslations } from "next-intl";
import FilterSelect from "@/components/admin/common/FilterSelect";
import { PlusIcon } from "@/icons";
import type {
  BuilderCategory,
  BuilderOption,
  RuleDraft,
  RuleLimits,
} from "@/types/admin/soilProblemRule";
import RuleConditionGroup, {
  ConditionCard,
  MatchSwitch,
} from "./RuleConditionGroup";
import {
  conditionCount,
  type DraftAction,
  type RuleErrors,
} from "./soilProblemRuleUtils";

export default function RuleConditionBuilder({
  draft,
  categories,
  optionsById,
  limits,
  errors,
  disabled,
  dispatch,
}: {
  draft: RuleDraft;
  categories: BuilderCategory[];
  optionsById: ReadonlyMap<number, BuilderOption>;
  limits: RuleLimits;
  errors: RuleErrors;
  disabled: boolean;
  dispatch: Dispatch<DraftAction>;
}) {
  const t = useTranslations("soilProblemRules.dialog.conditions");
  const groupSizes = draft.groups.map((group) => group.optionIds.length);
  const inDraft = new Set([
    ...draft.groups.flatMap((group) => group.optionIds),
    ...draft.unusedOptionIds,
  ]);
  const canAddOption =
    conditionCount(draft) < limits.max_conditions &&
    groupSizes[0] < limits.max_conditions_per_group;

  return (
    <div className="space-y-3">
      {draft.groups.map((group, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <span
                aria-hidden="true"
                className="h-px min-w-6 flex-1 bg-gray-200 dark:bg-gray-700"
              />
              <MatchSwitch
                label={t("joinLabel")}
                value={draft.rootMatch}
                labels={{ all: t("and"), any: t("or") }}
                disabled={disabled}
                onChange={(match) => dispatch({ type: "setRootMatch", match })}
              />
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {t("joinHelp")}
              </span>
              <span
                aria-hidden="true"
                className="h-px min-w-6 flex-1 bg-gray-200 dark:bg-gray-700"
              />
            </div>
          )}
          <RuleConditionGroup
            index={index}
            group={group}
            groupSizes={groupSizes}
            optionsById={optionsById}
            maxPerGroup={limits.max_conditions_per_group}
            errors={errors.groups[index] ?? []}
            optionErrors={errors.options}
            disabled={disabled}
            dispatch={dispatch}
          />
        </Fragment>
      ))}

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <button
            type="button"
            disabled={disabled || draft.groups.length >= limits.max_groups}
            onClick={() => dispatch({ type: "addGroup" })}
            className="border-brand-300 text-brand-600 hover:bg-brand-25 dark:border-brand-800 dark:text-brand-400 dark:hover:bg-brand-500/10 inline-flex min-h-10 items-center gap-2 rounded-lg border border-dashed px-4 text-sm font-semibold disabled:opacity-50"
          >
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("addGroup")}
          </button>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {t("groupCount", {
              count: draft.groups.length,
              max: limits.max_groups,
            })}
          </p>
        </div>
        <div className="min-w-56 flex-1 sm:max-w-sm">
          <FilterSelect
            id="rule-add-option"
            label={t("addOption")}
            value=""
            disabled={disabled || !canAddOption}
            onChange={(event: ChangeEvent<HTMLSelectElement>) => {
              const id = Number(event.target.value);
              if (id) dispatch({ type: "addOption", optionId: id });
            }}
          >
            <option value="">{t("addOptionPlaceholder")}</option>
            {categories.map((category) => (
              <optgroup key={category.key} label={category.label}>
                {category.options
                  .filter(
                    (option) =>
                      option.is_active &&
                      !option.is_special &&
                      !inDraft.has(option.id),
                  )
                  .map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name ?? option.key}
                    </option>
                  ))}
              </optgroup>
            ))}
          </FilterSelect>
        </div>
      </div>

      <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800/40">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
          {t("unusedTitle")}{" "}
          <span className="font-normal text-gray-500 dark:text-gray-400">
            {t("unusedHelp")}
          </span>
        </h4>
        {draft.unusedOptionIds.length ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {draft.unusedOptionIds.map((id) => (
              <ConditionCard
                key={id}
                option={optionsById.get(id)}
                optionId={id}
                errors={[]}
                targets={groupSizes.map((size, target) => ({
                  target,
                  full: size >= limits.max_conditions_per_group,
                }))}
                disabled={disabled}
                onMove={(target) =>
                  dispatch({ type: "moveOption", optionId: id, group: target })
                }
              />
            ))}
          </div>
        ) : (
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("allUsed")}
          </p>
        )}
      </div>
    </div>
  );
}
