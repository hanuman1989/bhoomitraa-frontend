"use client";

import type { UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import FilterSelect from "@/components/admin/common/FilterSelect";
import type {
  CodeLabel,
  FertilizerRecommendationFormValues,
  NamedRecord,
} from "@/types/admin/fertilizerRecommendation";

const errorClass = "mt-1 text-xs text-error-600 dark:text-error-400";

export default function RecommendationBasics({
  form,
  crops,
  irrigationConditions,
  busy,
  onCropChange,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  crops: NamedRecord[];
  irrigationConditions: CodeLabel[];
  busy: boolean;
  onCropChange: (cropId: string) => void;
}) {
  const t = useTranslations("fertilizerRecommendations.form");
  const {
    register,
    formState: { errors },
  } = form;
  return (
    <ComponentCard
      title={t("basics")}
      className="shadow-theme-xs rounded-xl [&_h3]:text-lg [&_h3]:font-semibold"
    >
      <fieldset
        disabled={busy}
        className="grid items-start gap-4 md:grid-cols-2"
      >
        <legend className="sr-only">{t("basics")}</legend>
        <div>
          <FilterSelect
            {...register("crop_id", {
              required: t("cropRequired"),
              onChange: (event) => onCropChange(event.target.value),
            })}
            id="recommendation-crop"
            label={`${t("crop")} *`}
            aria-required="true"
            aria-invalid={!!errors.crop_id}
            aria-describedby="recommendation-crop-error"
          >
            <option value="">{t("selectCrop")}</option>
            {crops.map((crop) => (
              <option key={crop.id} value={String(crop.id)}>
                {crop.name ?? `#${crop.id}`}
              </option>
            ))}
          </FilterSelect>
          <p id="recommendation-crop-error" role="alert" className={errorClass}>
            {errors.crop_id?.message}
          </p>
        </div>
        <div>
          <FilterSelect
            {...register("irrigation_condition")}
            id="recommendation-irrigation"
            label={t("irrigation")}
            aria-invalid={!!errors.irrigation_condition}
            aria-describedby="recommendation-irrigation-error"
          >
            <option value="">{t("anyIrrigation")}</option>
            {irrigationConditions.map((condition) => (
              <option key={condition.code} value={condition.code}>
                {condition.label}
              </option>
            ))}
          </FilterSelect>
          <p
            id="recommendation-irrigation-error"
            role="alert"
            className={errorClass}
          >
            {errors.irrigation_condition?.message}
          </p>
        </div>
      </fieldset>
    </ComponentCard>
  );
}
