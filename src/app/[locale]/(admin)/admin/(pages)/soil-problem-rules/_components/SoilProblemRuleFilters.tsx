"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useTransition,
  type ChangeEvent,
} from "react";
import { useForm, useWatch, type PathValue } from "react-hook-form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import FilterSelect from "@/components/admin/common/FilterSelect";
import SearchableSelect from "@/components/admin/common/SearchableSelect";
import Checkbox from "@/components/admin/form/input/Checkbox";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import { SearchIcon } from "@/icons";
import type {
  SoilProblemOption,
  SoilProblemType,
} from "@/types/admin/soilProblem";
import type {
  BuilderOption,
  RuleBuilderOptions,
  SoilProblemRuleListFilters as Filters,
} from "@/types/admin/soilProblemRule";

const empty: Filters = {
  search: "",
  problem_type: "",
  evidence_status: "",
  verification_status: "",
  is_active: "",
  uses_option_id: "",
  needs_attention: "",
};

export default function SoilProblemRuleFilters({
  initial,
  builder,
  problemTypes,
}: {
  initial: Filters;
  builder: RuleBuilderOptions;
  problemTypes: SoilProblemOption<SoilProblemType>[];
}) {
  const t = useTranslations("soilProblemRules.filters"),
    router = useRouter(),
    pathname = usePathname(),
    searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { register, control, getValues, setValue, reset, handleSubmit } =
    useForm<Filters>({ values: initial });
  const usesOption = useWatch({ control, name: "uses_option_id" }),
    needsAttention = useWatch({ control, name: "needs_attention" });
  const options = useMemo(
    () =>
      builder.categories.flatMap((category) =>
        category.options.filter((option) => !option.is_special),
      ),
    [builder],
  );
  const searchOptions = useCallback(
    async (text: string) => {
      const query = text.trim().toLowerCase();
      return {
        items: options.filter(
          (option) =>
            !query ||
            !!option.name?.toLowerCase().includes(query) ||
            !!option.name_hi?.includes(text.trim()) ||
            option.category_label.toLowerCase().includes(query),
        ),
        lastPage: 1,
      };
    },
    [options],
  );
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [searchParams],
  );

  /** Filters live in the URL; changing one returns to page 1. */
  function apply(values: Filters) {
    if (timer.current) clearTimeout(timer.current);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");
    for (const [key, value] of Object.entries(values)) {
      const next = key === "search" ? value.trim() : value;
      if (next !== "") params.set(key, next);
      else params.delete(key);
    }
    const query = params.toString();
    startTransition(() =>
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }),
    );
  }
  function change<K extends keyof Filters>(
    key: K,
    value: PathValue<Filters, K>,
  ) {
    setValue(key, value);
    apply(getValues());
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(apply)(event)}
      aria-label={t("label")}
      aria-busy={pending}
      className="shadow-theme-xs mb-5 grid items-end gap-4 rounded-xl border border-gray-200 bg-white p-5 sm:grid-cols-2 xl:grid-cols-4 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="sm:col-span-2">
        <Label htmlFor="rule-filter-search">{t("search")}</Label>
        <div className="relative">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-2 z-1 size-5 text-gray-500"
          />
          <Input
            id="rule-filter-search"
            type="search"
            maxLength={255}
            className="ps-10"
            placeholder={t("searchPlaceholder")}
            {...register("search")}
            onChange={(event) => {
              setValue("search", event.target.value);
              if (timer.current) clearTimeout(timer.current);
              timer.current = setTimeout(() => apply(getValues()), 350);
            }}
          />
        </div>
      </div>
      <FilterSelect
        id="rule-filter-problem-type"
        label={t("problemType")}
        {...register("problem_type")}
        onChange={(event: ChangeEvent<HTMLSelectElement>) =>
          change("problem_type", event.target.value)
        }
      >
        <option value="">{t("allTypes")}</option>
        {problemTypes.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        id="rule-filter-evidence"
        label={t("evidence")}
        {...register("evidence_status")}
        onChange={(event: ChangeEvent<HTMLSelectElement>) =>
          change("evidence_status", event.target.value)
        }
      >
        <option value="">{t("all")}</option>
        {builder.evidence_statuses.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        id="rule-filter-verification"
        label={t("verification")}
        {...register("verification_status")}
        onChange={(event: ChangeEvent<HTMLSelectElement>) =>
          change("verification_status", event.target.value)
        }
      >
        <option value="">{t("all")}</option>
        {builder.verification_statuses.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        id="rule-filter-active"
        label={t("status")}
        {...register("is_active")}
        onChange={(event: ChangeEvent<HTMLSelectElement>) =>
          change(
            "is_active",
            event.target.value === "1"
              ? "1"
              : event.target.value === "0"
                ? "0"
                : "",
          )
        }
      >
        <option value="">{t("all")}</option>
        <option value="1">{t("active")}</option>
        <option value="0">{t("inactive")}</option>
      </FilterSelect>
      <div className="sm:col-span-2">
        <SearchableSelect<BuilderOption>
          id="rule-filter-option"
          label={t("usesOption")}
          value={
            options.find((option) => String(option.id) === usesOption) ?? null
          }
          onChange={(option) =>
            change("uses_option_id", option ? String(option.id) : "")
          }
          search={searchOptions}
          itemKey={(option) => option.id}
          itemLabel={(option) => option.name ?? option.key}
          renderItem={(option) => (
            <>
              {option.name ?? option.key}
              <span className="ms-2 text-xs text-gray-500 dark:text-gray-400">
                {option.category_label}
              </span>
            </>
          )}
          placeholder={t("usesOptionPlaceholder")}
          clearable
        />
      </div>
      <div className="flex min-h-10 flex-wrap items-center gap-4 sm:col-span-2">
        <Checkbox
          id="rule-filter-attention"
          label={t("needsAttention")}
          checked={needsAttention === "1"}
          onChange={(checked) => change("needs_attention", checked ? "1" : "")}
        />
        <button
          type="button"
          onClick={() => {
            reset(empty);
            apply(empty);
          }}
          className="focus-visible:outline-brand-500 h-9 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          {t("clear")}
        </button>
      </div>
    </form>
  );
}
