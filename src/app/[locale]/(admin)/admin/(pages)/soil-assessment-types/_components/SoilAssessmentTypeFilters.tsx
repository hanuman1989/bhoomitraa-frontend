"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { soilAssessmentCategories } from "@/types/soilAssessment";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import FilterSelect from "@/components/admin/common/FilterSelect";
import { SearchIcon } from "@/icons";

export interface SoilFilters {
  keyword: string;
  assessment_type: string;
  status: string;
}

export default function SoilAssessmentTypeFilters({
  initial,
}: {
  initial: SoilFilters;
}) {
  const t = useTranslations("soilAssessmentTypes"),
    router = useRouter(),
    [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset } = useForm<SoilFilters>({
    defaultValues: initial,
  });
  function apply(values: SoilFilters) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({
      ...values,
      keyword: values.keyword.trim(),
    }))
      if (value !== "") params.set(key, value);
    startTransition(() =>
      router.push(
        `/admin/soil-assessment-types${params.size ? `?${params}` : ""}`,
        { scroll: false },
      ),
    );
  }
  return (
    <form
      onSubmit={handleSubmit(apply)}
      className="shadow-theme-xs mb-6 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
      aria-label={t("filters")}
      aria-busy={pending}
    >
      <fieldset
        disabled={pending}
        className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        <div>
          <Label htmlFor="soil-filter-keyword" className="sr-only">
            {t("keyword")}
          </Label>
          <div className="relative">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-3 z-1 size-5 text-gray-500 dark:text-gray-400"
            />
            <Input
              id="soil-filter-keyword"
              type="search"
              maxLength={150}
              placeholder={t("searchPlaceholder")}
              className="h-9 ps-10"
              {...register("keyword")}
            />
          </div>
        </div>
        <FilterSelect
          id="soil-filter-category"
          label={t("fields.assessment_type")}
          {...register("assessment_type")}
        >
          <option value="">{t("allCategories")}</option>
          {soilAssessmentCategories.map((category) => (
            <option key={category} value={category}>
              {t(`categories.${category}`)}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          id="soil-filter-status"
          label={t("fields.status")}
          {...register("status")}
        >
          <option value="">{t("allStatuses")}</option>
          <option value="1">{t("active")}</option>
          <option value="0">{t("inactive")}</option>
        </FilterSelect>
        <div className="col-span-full flex gap-3">
          <button
            type="submit"
            className="bg-brand-600 hover:bg-brand-700 focus-visible:outline-brand-500 h-9 rounded-lg px-4 text-sm font-semibold text-white focus-visible:outline-2 disabled:opacity-50"
          >
            {t(pending ? "applying" : "apply")}
          </button>
          <button
            type="button"
            onClick={() => {
              const empty = { keyword: "", assessment_type: "", status: "" };
              reset(empty);
              apply(empty);
            }}
            className="focus-visible:outline-brand-500 h-9 rounded-lg border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 focus-visible:outline-2 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            {t("reset")}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
