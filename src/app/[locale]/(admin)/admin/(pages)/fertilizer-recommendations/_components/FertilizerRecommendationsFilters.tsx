"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import FilterSelect from "@/components/admin/common/FilterSelect";
import { RefreshIcon } from "@/icons";
import type {
  FertilizerRecommendationFilters,
  NamedRecord,
} from "@/types/admin/fertilizerRecommendation";

const EMPTY: FertilizerRecommendationFilters = {
  crop_id: "",
  is_verified: "",
  is_active: "",
  coverage: "",
};

export default function FertilizerRecommendationsFilters({
  initialFilters,
  crops,
}: {
  initialFilters: FertilizerRecommendationFilters;
  crops: NamedRecord[];
}) {
  const t = useTranslations("fertilizerRecommendations"),
    router = useRouter(),
    params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const { register, getValues, reset } =
    useForm<FertilizerRecommendationFilters>({ defaultValues: initialFilters });

  /** Filters live in the URL; any change goes back to page 1. */
  function apply(values: FertilizerRecommendationFilters) {
    const query = new URLSearchParams(params.toString());
    query.delete("page");
    for (const [key, value] of Object.entries(values)) {
      if (value) query.set(key, value);
      else query.delete(key);
    }
    startTransition(() =>
      router.push(
        `/admin/fertilizer-recommendations${query.size ? `?${query}` : ""}`,
        { scroll: false },
      ),
    );
  }
  const onChange = { onChange: () => apply(getValues()) };

  return (
    <form
      onSubmit={(event) => event.preventDefault()}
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
          {...register("crop_id", onChange)}
          id="recommendations-crop"
          label={t("filters.crop")}
        >
          <option value="">{t("filters.allCrops")}</option>
          {crops.map((crop) => (
            <option key={crop.id} value={String(crop.id)}>
              {crop.name ?? `#${crop.id}`}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          {...register("is_verified", onChange)}
          id="recommendations-verified"
          label={t("filters.verified")}
        >
          <option value="">{t("filters.all")}</option>
          <option value="1">{t("verified")}</option>
          <option value="0">{t("unverified")}</option>
        </FilterSelect>
        <FilterSelect
          {...register("is_active", onChange)}
          id="recommendations-active"
          label={t("filters.active")}
        >
          <option value="">{t("filters.all")}</option>
          <option value="1">{t("active")}</option>
          <option value="0">{t("inactive")}</option>
        </FilterSelect>
        <FilterSelect
          {...register("coverage", onChange)}
          id="recommendations-coverage"
          label={t("filters.coverage")}
        >
          <option value="">{t("filters.all")}</option>
          <option value="with_levels">{t("filters.withLevels")}</option>
          <option value="general_only">{t("filters.generalOnly")}</option>
        </FilterSelect>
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
