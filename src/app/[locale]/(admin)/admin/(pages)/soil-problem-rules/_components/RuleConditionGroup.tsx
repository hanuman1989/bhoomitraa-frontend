"use client";

import { Fragment, type Dispatch } from "react";
import { useTranslations } from "next-intl";
import ImagePreview from "@/components/common/ImagePreview";
import Badge from "@/components/admin/ui/badge/Badge";
import { CloseLineIcon } from "@/icons";
import { cn } from "@/utils";
import type {
  BuilderOption,
  RuleDraftGroup,
  RuleMatch,
} from "@/types/admin/soilProblemRule";
import type { DraftAction } from "./soilProblemRuleUtils";

const joinClass = {
  all: "text-brand-600 dark:text-brand-400",
  any: "text-blue-light-600 dark:text-blue-light-400",
};

export default function RuleConditionGroup({
  index,
  group,
  groupSizes,
  optionsById,
  maxPerGroup,
  errors,
  optionErrors,
  disabled,
  dispatch,
}: {
  index: number;
  group: RuleDraftGroup;
  /** Option count of every group, to offer "To group n" only where there is room. */
  groupSizes: number[];
  optionsById: ReadonlyMap<number, BuilderOption>;
  maxPerGroup: number;
  errors: string[];
  optionErrors: Record<number, string[]>;
  disabled: boolean;
  dispatch: Dispatch<DraftAction>;
}) {
  const t = useTranslations("soilProblemRules.dialog.conditions");
  const number = index + 1;
  const help =
    group.optionIds.length === 1
      ? t("oneCard")
      : t(group.match === "all" ? "allHelp" : "anyHelp");
  return (
    <section
      aria-label={t("groupTitle", { number })}
      className={cn(
        "rounded-xl border-2 p-3 sm:p-4",
        group.match === "all"
          ? "border-brand-300 bg-brand-25 dark:border-brand-800 dark:bg-brand-500/5"
          : "border-blue-light-300 bg-blue-light-25 dark:border-blue-light-800 dark:bg-blue-light-500/5",
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
          {t("groupTitle", { number })}
        </h4>
        <MatchSwitch
          label={t("groupMatchLabel", { number })}
          value={group.match}
          labels={{ all: t("all"), any: t("any") }}
          disabled={disabled}
          onChange={(match) =>
            dispatch({ type: "setGroupMatch", group: index, match })
          }
        />
        <p className="min-w-0 flex-1 basis-48 text-sm text-gray-600 dark:text-gray-400">
          {help}
        </p>
        {groupSizes.length > 1 && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => dispatch({ type: "removeGroup", group: index })}
            className="text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10 min-h-10 rounded-lg px-3 text-sm font-medium disabled:opacity-50"
          >
            {t("removeGroup")}
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {group.optionIds.map((id, position) => (
          <Fragment key={id}>
            {position > 0 && (
              <span
                className={cn(
                  "text-theme-xs font-bold",
                  joinClass[group.match],
                )}
              >
                {t(group.match === "all" ? "and" : "or")}
              </span>
            )}
            <ConditionCard
              option={optionsById.get(id)}
              optionId={id}
              errors={optionErrors[id] ?? []}
              targets={groupSizes
                .map((size, target) => ({
                  target,
                  full: size >= maxPerGroup,
                }))
                .filter(({ target }) => target !== index)}
              disabled={disabled}
              onMove={(target) =>
                dispatch({ type: "moveOption", optionId: id, group: target })
              }
              onRemove={() => dispatch({ type: "unuseOption", optionId: id })}
            />
          </Fragment>
        ))}
      </div>
      {!group.optionIds.length && (
        <p
          role="alert"
          className="text-error-600 dark:text-error-400 mt-2 text-sm"
        >
          {t("emptyGroup")}
        </p>
      )}
      {errors.map((message) => (
        <p
          key={message}
          role="alert"
          className="text-error-600 dark:text-error-400 mt-2 text-sm"
        >
          {message}
        </p>
      ))}
    </section>
  );
}

/** One option as a card with "To group n" buttons and an optional remove (×). */
export function ConditionCard({
  option,
  optionId,
  errors,
  targets,
  disabled,
  onMove,
  onRemove,
}: {
  option: BuilderOption | undefined;
  optionId: number;
  errors: string[];
  targets: { target: number; full: boolean }[];
  disabled: boolean;
  onMove: (target: number) => void;
  onRemove?: () => void;
}) {
  const t = useTranslations("soilProblemRules.dialog.conditions");
  const name = option?.name ?? t("missingOption", { id: optionId });
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-lg border bg-white p-1.5 dark:bg-gray-900",
        errors.length
          ? "border-error-500"
          : "border-gray-200 dark:border-gray-700",
      )}
    >
      <ImagePreview
        src={option?.image_url ?? ""}
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-md object-cover"
      />
      <span className="min-w-0 text-sm">
        <span
          lang="en"
          className="block font-medium text-gray-900 dark:text-white"
        >
          {name}
        </span>
        <span className="block text-xs text-gray-500 dark:text-gray-400">
          {option?.category_label}
        </span>
      </span>
      {option && !option.is_active && (
        <Badge size="sm" color="error">
          {t("inactiveOption")}
        </Badge>
      )}
      {targets.map(({ target, full }) => (
        <button
          key={target}
          type="button"
          disabled={disabled || full}
          onClick={() => onMove(target)}
          className="min-h-10 rounded-md border border-gray-300 px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          {t("toGroup", { number: target + 1 })}
        </button>
      ))}
      {onRemove && (
        <button
          type="button"
          disabled={disabled}
          aria-label={t("moveToUnused", { name })}
          onClick={onRemove}
          className="flex size-10 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-gray-800"
        >
          <CloseLineIcon aria-hidden="true" className="size-4" />
        </button>
      )}
      {errors.map((message) => (
        <p
          key={message}
          role="alert"
          className="text-error-600 dark:text-error-400 w-full text-xs"
        >
          {message}
        </p>
      ))}
    </div>
  );
}

/** Two-button segmented control; the pressed side is also stated in text. */
export function MatchSwitch({
  label,
  value,
  labels,
  disabled,
  onChange,
}: {
  label: string;
  value: RuleMatch;
  labels: Record<RuleMatch, string>;
  disabled: boolean;
  onChange: (match: RuleMatch) => void;
}) {
  const matches: RuleMatch[] = ["all", "any"];
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex overflow-hidden rounded-lg border border-gray-300 bg-white dark:border-gray-700 dark:bg-gray-900"
    >
      {matches.map((match) => (
        <button
          key={match}
          type="button"
          aria-pressed={value === match}
          disabled={disabled}
          onClick={() => onChange(match)}
          className={cn(
            "focus-visible:outline-brand-500 min-h-10 px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 disabled:opacity-60",
            value !== match
              ? "text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800"
              : match === "all"
                ? "bg-brand-500 text-white"
                : "bg-blue-light-500 text-white",
          )}
        >
          {labels[match]}
        </button>
      ))}
    </div>
  );
}
