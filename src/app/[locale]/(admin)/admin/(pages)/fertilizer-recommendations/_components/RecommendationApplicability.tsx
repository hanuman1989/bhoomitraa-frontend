"use client";

import { useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import FilterSelect from "@/components/admin/common/FilterSelect";
import type {
  FertilizerRecommendationFormValues,
  FertilizerRecommendationOptions,
  NamedRecord,
} from "@/types/admin/fertilizerRecommendation";
import ScopePicker from "./ScopePicker";

export type VarietyLoad =
  | { state: "ready" }
  | { state: "loading" }
  | { state: "failed"; message: string };

export default function RecommendationApplicability({
  form,
  options,
  varieties,
  seasons,
  states,
  varietyLoad,
  onRetryVarieties,
  busy,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  options: FertilizerRecommendationOptions;
  varieties: NamedRecord[];
  seasons: NamedRecord[];
  states: NamedRecord[];
  varietyLoad: VarietyLoad;
  onRetryVarieties: () => void;
  busy: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations.form");
  const { register, control, formState } = form;
  const cropId = useWatch({ control, name: "crop_id" });
  const varietyNotice = !cropId ? (
    <p className="text-sm text-gray-500 dark:text-gray-400">
      {t("variety.chooseCrop")}
    </p>
  ) : varietyLoad.state === "loading" ? (
    <p role="status" className="text-sm text-gray-500 dark:text-gray-400">
      {t("variety.loading")}
    </p>
  ) : varietyLoad.state === "failed" ? (
    <p role="alert" className="text-error-600 dark:text-error-400 text-sm">
      {varietyLoad.message}{" "}
      <button
        type="button"
        onClick={onRetryVarieties}
        className="font-semibold underline"
      >
        {t("retry")}
      </button>
    </p>
  ) : undefined;

  return (
    <ComponentCard
      title={t("applicability")}
      className="shadow-theme-xs rounded-xl [&_h3]:text-lg [&_h3]:font-semibold"
    >
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ScopePicker
          form={form}
          kind="variety"
          items={varieties}
          busy={busy}
          notice={varietyNotice}
        />
        <ScopePicker form={form} kind="season" items={seasons} busy={busy} />
        <ScopePicker
          form={form}
          kind="region"
          items={states}
          busy={busy}
          hint={t("region.hint")}
        />
        <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
          <FilterSelect
            {...register("knowledge_source_id")}
            id="recommendation-source"
            label={t("source")}
            disabled={busy}
            aria-invalid={!!formState.errors.knowledge_source_id}
            aria-describedby="recommendation-source-help recommendation-source-error"
          >
            <option value="">{t("noSource")}</option>
            {options.knowledge_sources.map((source) => (
              <option key={source.id} value={String(source.id)}>
                {source.title}
              </option>
            ))}
          </FilterSelect>
          <p
            id="recommendation-source-help"
            className="mt-1 text-xs text-gray-500 dark:text-gray-400"
          >
            {t("sourceHelp")}
          </p>
          <p
            id="recommendation-source-error"
            role="alert"
            className="text-error-600 dark:text-error-400 mt-1 text-xs"
          >
            {formState.errors.knowledge_source_id?.message}
          </p>
        </div>
      </div>
    </ComponentCard>
  );
}
