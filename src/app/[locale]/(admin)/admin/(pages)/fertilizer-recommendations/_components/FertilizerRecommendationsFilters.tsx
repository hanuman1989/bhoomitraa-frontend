"use client";

import { useEffect, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import FilterSelect from "@/components/admin/common/FilterSelect";
import TimelineRelationSelect from "@/app/[locale]/(admin)/admin/(pages)/crop-stage-timelines/_components/TimelineRelationSelect";
import { RefreshIcon } from "@/icons";
import type {
  FertilizerRecommendationFilters,
  FertilizerRecommendationConfiguration,
} from "@/types/admin/fertilizerRecommendation";
import type {
  TimelineChoices,
  TimelineSelections,
} from "@/types/admin/cropStageTimeline";

export default function FertilizerRecommendationsFilters({
  initialFilters,
  configuration,
  choices,
  selections,
}: {
  initialFilters: FertilizerRecommendationFilters;
  configuration: FertilizerRecommendationConfiguration;
  choices: TimelineChoices;
  selections: TimelineSelections;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    router = useRouter(),
    params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const { register, control, getValues, reset, handleSubmit } =
    useForm<FertilizerRecommendationFilters>({ defaultValues: initialFilters });
  const keyword = useWatch({ control, name: "keyword" });
  useEffect(() => {
    if (keyword.trim() === initialFilters.keyword) return;
    const timer = setTimeout(() => {
      const query = new URLSearchParams(params.toString());
      query.delete("page");
      query.delete("recommendation_type");
      if (keyword.trim()) query.set("keyword", keyword.trim());
      else query.delete("keyword");
      startTransition(() =>
        router.replace(
          `/admin/fertilizer-recommendations${query.size ? `?${query}` : ""}`,
          { scroll: false },
        ),
      );
    }, 350);
    return () => clearTimeout(timer);
  }, [keyword, initialFilters.keyword, params, router]);
  function apply(values: FertilizerRecommendationFilters) {
    const query = new URLSearchParams(params.toString());
    query.delete("page");
    query.delete("recommendation_type");
    for (const [key, value] of Object.entries(values)) {
      if (value !== "" && !(key === "coverage" && value === "all"))
        query.set(key, value.trim());
      else query.delete(key);
    }
    startTransition(() =>
      router.push(
        `/admin/fertilizer-recommendations${query.size ? `?${query}` : ""}`,
        { scroll: false },
      ),
    );
  }
  return (
    <form
      onSubmit={handleSubmit(apply)}
      aria-label={t("filters.label")}
      aria-busy={pending}
      className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
    >
      <fieldset
        disabled={pending}
        className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-7"
      >
        <legend className="sr-only">{t("filters.label")}</legend>
        <div>
          <Label htmlFor="recommendations-search">{t("filters.keyword")}</Label>
          <Input
            {...register("keyword")}
            id="recommendations-search"
            type="search"
            maxLength={150}
            placeholder={t("filters.placeholder")}
          />
        </div>
        <Controller
          name="crop_id"
          control={control}
          render={({ field }) => (
            <TimelineRelationSelect
              kind="crop"
              id="recommendations-crop"
              label={t("fields.crop_id")}
              value={field.value}
              onChange={(value) => {
                field.onChange(value);
                apply({ ...getValues(), crop_id: value });
              }}
              initialPage={choices.crop}
              initialSelection={selections.crop}
              disabled={pending}
              emptyLabel={t("filters.allCrops")}
              placeholder={t("filters.allCrops")}
            />
          )}
        />
        <FilterSelect
          {...register("coverage", {
            onChange: () => apply(getValues()),
          })}
          id="recommendations-coverage"
          label={t("fields.coverage")}
        >
          {configuration.coverage_options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          {...register("irrigation_condition", {
            onChange: () => apply(getValues()),
          })}
          id="recommendations-irrigation"
          label={t("fields.irrigation_condition")}
        >
          <option value="">{t("filters.allIrrigation")}</option>
          {configuration.irrigation_conditions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          {...register("is_verified", { onChange: () => apply(getValues()) })}
          id="recommendations-verification"
          label={t("fields.is_verified")}
        >
          <option value="">{t("filters.allVerification")}</option>
          <option value="1">{t("verified")}</option>
          <option value="0">{t("pending")}</option>
        </FilterSelect>
        <FilterSelect
          {...register("is_active", { onChange: () => apply(getValues()) })}
          id="recommendations-status"
          label={t("fields.status")}
        >
          <option value="">{t("filters.allStatuses")}</option>
          <option value="1">{t("active")}</option>
          <option value="0">{t("inactive")}</option>
        </FilterSelect>
        <div className="flex self-start pt-6">
          <button
            type="button"
            onClick={() => {
              const empty: FertilizerRecommendationFilters = {
                keyword: "",
                crop_id: "",
                coverage: "all",
                irrigation_condition: "",
                is_verified: "",
                is_active: "",
              };
              reset(empty);
              apply(empty);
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
