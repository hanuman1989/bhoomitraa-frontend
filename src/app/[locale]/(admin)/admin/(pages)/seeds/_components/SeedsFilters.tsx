"use client";
import { useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import FilterSelect from "@/components/admin/common/FilterSelect";
import TimelineRelationSelect from "@/app/[locale]/(admin)/admin/(pages)/crop-stage-timelines/_components/TimelineRelationSelect";
import type { SeedFilters, SeedOptions } from "@/types/admin/seed";
import type {
  TimelineChoices,
  TimelineSelections,
} from "@/types/admin/cropStageTimeline";
export default function SeedsFilters({
  initialFilters,
  options,
  choices,
  selections,
}: {
  initialFilters: SeedFilters;
  options: SeedOptions;
  choices: TimelineChoices;
  selections: TimelineSelections;
}) {
  const t = useTranslations("seeds"),
    router = useRouter(),
    [pending, startTransition] = useTransition();
  const { register, control, handleSubmit, setValue, reset } =
    useForm<SeedFilters>({ defaultValues: initialFilters });
  const crop = useWatch({ control, name: "crop_id" });
  function apply(values: SeedFilters) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({
      ...values,
      crop_variety_id: values.crop_id ? values.crop_variety_id : "",
    })) {
      if (value) query.set(key, value);
      else query.delete(key);
    }
    startTransition(() =>
      router.push(`/admin/seeds${query.size ? `?${query}` : ""}`, {
        scroll: false,
      }),
    );
  }
  return (
    <form
      onSubmit={handleSubmit(apply)}
      aria-label={t("filters.label")}
      aria-busy={pending}
      className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <fieldset
        disabled={pending}
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-5"
      >
        <div>
          <Label htmlFor="seeds-keyword">{t("filters.keyword")}</Label>
          <Input
            id="seeds-keyword"
            type="search"
            maxLength={150}
            placeholder={t("filters.placeholder")}
            {...register("keyword")}
          />
        </div>
        <Controller
          name="crop_id"
          control={control}
          render={({ field }) => (
            <TimelineRelationSelect
              kind="crop"
              id="seeds-crop"
              label={t("fields.crop_id")}
              value={field.value}
              onChange={(value) => {
                field.onChange(value);
                setValue("crop_variety_id", "");
              }}
              initialPage={choices.crop}
              initialSelection={selections.crop}
              disabled={pending}
              emptyLabel={t("filters.allCrops")}
            />
          )}
        />
        <Controller
          name="crop_variety_id"
          control={control}
          render={({ field }) => (
            <TimelineRelationSelect
              key={crop}
              kind="variety"
              id="seeds-variety"
              label={t("fields.crop_variety_id")}
              value={field.value}
              onChange={field.onChange}
              cropId={crop ? Number(crop) : null}
              disabled={pending || !crop}
              initialPage={
                crop === initialFilters.crop_id ? choices.variety : undefined
              }
              initialSelection={
                crop === initialFilters.crop_id ? selections.variety : null
              }
              emptyLabel={t("filters.allVarieties")}
            />
          )}
        />
        <FilterSelect
          {...register("material_type")}
          id="seeds-material"
          label={t("fields.material_type")}
        >
          <option value="">{t("filters.allMaterials")}</option>
          {options.material_types.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          {...register("is_active")}
          id="seeds-status"
          label={t("fields.is_active")}
        >
          <option value="">{t("filters.allStatuses")}</option>
          <option value="1">{t("active")}</option>
          <option value="0">{t("inactive")}</option>
        </FilterSelect>
        <div className="col-span-full flex justify-end gap-3">
          <button
            type="button"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-700"
            onClick={() => {
              const empty: SeedFilters = {
                keyword: "",
                crop_id: "",
                crop_variety_id: "",
                material_type: "",
                is_active: "",
              };
              reset(empty);
              apply(empty);
            }}
          >
            {t("filters.reset")}
          </button>
          <button
            type="submit"
            className="bg-brand-500 rounded-lg px-4 py-2 text-sm text-white"
          >
            {t("filters.apply")}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
