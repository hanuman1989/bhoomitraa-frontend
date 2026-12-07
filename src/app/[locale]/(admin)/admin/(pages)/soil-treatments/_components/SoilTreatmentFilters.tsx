"use client";

import { useEffect, useRef, useTransition, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import FilterSelect from "@/components/admin/common/FilterSelect";
import { SearchIcon } from "@/icons";
import type {
  SoilTreatmentConfiguration,
  SoilTreatmentFilters as FilterValues,
} from "@/types/admin/soilTreatment";

export default function SoilTreatmentFilters({
  initial,
  configuration,
}: {
  initial: FilterValues;
  configuration: SoilTreatmentConfiguration;
}) {
  const t = useTranslations("soilTreatments.filters"),
    router = useRouter(),
    pathname = usePathname(),
    searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { register, getValues, setValue, reset, handleSubmit } =
    useForm<FilterValues>({
      values: initial,
    });
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [searchParams],
  );
  function apply(values: FilterValues) {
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
  return (
    <form
      onSubmit={(event) => void handleSubmit(apply)(event)}
      aria-label={t("label")}
      aria-busy={pending}
      className="shadow-theme-xs mb-5 grid items-end gap-4 rounded-xl border border-gray-200 bg-white p-5 sm:grid-cols-2 xl:grid-cols-4 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="xl:col-span-2">
        <Label htmlFor="soil-treatment-search" className="sr-only">
          {t("search")}
        </Label>
        <div className="relative">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-2 z-1 size-5 text-gray-500"
          />
          <Input
            id="soil-treatment-search"
            type="search"
            maxLength={255}
            className="ps-10"
            placeholder={t("placeholder")}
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
        id="soil-treatment-filter-type"
        label={t("treatmentType")}
        {...register("treatment_type")}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => {
          setValue("treatment_type", event.target.value);
          apply(getValues());
        }}
      >
        <option value="">{t("allTypes")}</option>
        {configuration.treatment_types.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        id="soil-treatment-filter-application_timing"
        label={t("timing")}
        {...register("application_timing")}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => {
          setValue("application_timing", event.target.value);
          apply(getValues());
        }}
      >
        <option value="">{t("all")}</option>
        {configuration.application_timings.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        id="soil-treatment-filter-setup_status"
        label={t("setup")}
        {...register("setup_status")}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => {
          setValue("setup_status", event.target.value);
          apply(getValues());
        }}
      >
        <option value="">{t("all")}</option>
        {configuration.setup_statuses.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        id="soil-treatment-filter-verification"
        label={t("verification")}
        {...register("verification_status")}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => {
          setValue("verification_status", event.target.value);
          apply(getValues());
        }}
      >
        <option value="">{t("allVerification")}</option>
        {configuration.verification_statuses.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        id="soil-treatment-filter-active"
        label={t("status")}
        {...register("is_active")}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => {
          setValue(
            "is_active",
            event.target.value === "0"
              ? "0"
              : event.target.value === "1"
                ? "1"
                : "",
          );
          apply(getValues());
        }}
      >
        <option value="">{t("allStatuses")}</option>
        {configuration.active_statuses.map((option) => (
          <option key={String(option.value)} value={option.value ? "1" : "0"}>
            {option.label}
          </option>
        ))}
      </FilterSelect>
      <button
        type="button"
        onClick={() => {
          const empty: FilterValues = {
            search: "",
            treatment_type: "",
            application_timing: "",
            setup_status: "",
            verification_status: "",
            is_active: "",
          };
          reset(empty);
          apply(empty);
        }}
        className="focus-visible:outline-brand-500 h-9 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
      >
        {t("clear")}
      </button>
    </form>
  );
}
