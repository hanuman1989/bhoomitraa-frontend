"use client";

import { useEffect, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import FilterSelect from "@/components/admin/common/FilterSelect";
import { RefreshIcon } from "@/icons";
import type {
  SoilTestStandardFilters,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";

const EMPTY: SoilTestStandardFilters = {
  parameter_code: "",
  region_id: "",
  status: "",
  search: "",
};

export default function SoilTestStandardsFilters({
  initialFilters,
  options,
}: {
  initialFilters: SoilTestStandardFilters;
  options: SoilTestStandardOptions;
}) {
  const t = useTranslations("soilTestStandards"),
    router = useRouter(),
    params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const { register, control, getValues, reset, handleSubmit } =
    useForm<SoilTestStandardFilters>({ defaultValues: initialFilters });
  const search = useWatch({ control, name: "search" });

  /** Filters live in the URL; any change goes back to page 1. */
  function apply(values: SoilTestStandardFilters) {
    const query = new URLSearchParams(params.toString());
    query.delete("page");
    for (const [key, value] of Object.entries(values)) {
      if (value.trim()) query.set(key, value.trim());
      else query.delete(key);
    }
    startTransition(() =>
      router.push(
        `/admin/soil-test-standards${query.size ? `?${query}` : ""}`,
        { scroll: false },
      ),
    );
  }

  useEffect(() => {
    if (search.trim() === initialFilters.search) return;
    const timer = setTimeout(() => apply({ ...getValues(), search }), 350);
    return () => clearTimeout(timer);
    // apply reads the latest URL; re-run only when the typed text changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  return (
    <form
      onSubmit={handleSubmit(apply)}
      aria-label={t("filters.label")}
      aria-busy={pending}
      className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
    >
      <fieldset
        disabled={pending}
        className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-5"
      >
        <legend className="sr-only">{t("filters.label")}</legend>
        <FilterSelect
          {...register("parameter_code", {
            onChange: () => apply(getValues()),
          })}
          id="standards-parameter"
          label={t("filters.parameter")}
        >
          <option value="">{t("filters.allParameters")}</option>
          {options.parameters.map((parameter) => (
            <option key={parameter.code} value={parameter.code}>
              {parameter.label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          {...register("region_id", { onChange: () => apply(getValues()) })}
          id="standards-region"
          label={t("filters.region")}
        >
          <option value="">{t("filters.allRegions")}</option>
          {options.states.map((state) => (
            <option key={state.id} value={String(state.id)}>
              {state.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          {...register("status", { onChange: () => apply(getValues()) })}
          id="standards-status"
          label={t("filters.status")}
        >
          <option value="">{t("filters.allStatuses")}</option>
          <option value="active">{t("active")}</option>
          <option value="inactive">{t("inactive")}</option>
          <option value="verified">{t("verified")}</option>
          <option value="unverified">{t("unverified")}</option>
        </FilterSelect>
        <div>
          <Label htmlFor="standards-search">{t("filters.search")}</Label>
          <Input
            {...register("search")}
            id="standards-search"
            type="search"
            maxLength={100}
            placeholder={t("filters.searchPlaceholder")}
          />
        </div>
        <div className="flex self-start pt-6">
          <button
            type="button"
            onClick={() => {
              reset(EMPTY);
              apply(EMPTY);
            }}
            className="flex h-9 items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300"
          >
            <RefreshIcon aria-hidden="true" className="size-4" />
            {t("filters.reset")}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
