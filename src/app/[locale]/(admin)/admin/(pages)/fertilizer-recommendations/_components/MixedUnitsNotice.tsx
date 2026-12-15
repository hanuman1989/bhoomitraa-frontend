"use client";

import { Controller, type UseFormReturn } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import Checkbox from "@/components/admin/form/input/Checkbox";
import type {
  FertilizerRecommendationConfiguration,
  FertilizerRecommendationFormValues,
  RecommendationNutrient,
} from "@/types/admin/fertilizerRecommendation";
import { levelName } from "./nutrientLevels";

/**
 * Saved rows of one nutrient used different units. Quantities are not
 * converted, so the admin confirms them in the one unit that is saved.
 */
export default function MixedUnitsNotice({
  form,
  index,
  id,
  rows,
  configuration,
  busy,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  index: number;
  id: string;
  rows: RecommendationNutrient[];
  configuration: FertilizerRecommendationConfiguration;
  busy: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    locale = useLocale();
  const row = form.getValues(`nutrients.${index}`);
  const label = (options: { value: string; label: string }[], code: string) =>
    options.find((option) => option.value === code)?.label ?? code;
  const error = form.formState.errors.nutrients?.[index]?.units_checked;
  // The rule outlives this notice when the row's nutrient changes, so it
  // only applies while the row still holds the nutrient with mixed units.
  const nutrientCode = row.nutrient_code;
  return (
    <div
      role="note"
      className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300 mt-4 space-y-3 rounded-lg border p-3 text-xs leading-5"
    >
      <p>
        {t("nutrients.mixedUnitsWarning", {
          rows: rows
            .map((saved) =>
              t("nutrients.unitsRow", {
                level: levelName(saved.status_name, locale),
                unit: saved.unit_label,
                area: saved.area_unit_label,
              }),
            )
            .join(", "),
        })}
      </p>
      <Controller
        name={`nutrients.${index}.units_checked`}
        control={form.control}
        rules={{
          validate: (checked) =>
            checked === true ||
            form.getValues(`nutrients.${index}.nutrient_code`) !==
              nutrientCode ||
            t("nutrients.unitsCheckRequired"),
        }}
        render={({ field }) => (
          <Checkbox
            id={`units-checked-${id}`}
            checked={field.value === true}
            onChange={field.onChange}
            disabled={busy}
            label={t("nutrients.unitsChecked", {
              unit: t("nutrients.unitPair", {
                unit: label(configuration.unit_codes, row.unit_code),
                area: label(configuration.area_unit_codes, row.area_unit_code),
              }),
            })}
          />
        )}
      />
      <p role="alert" className="text-error-600 dark:text-error-400 text-xs">
        {error?.message}
      </p>
    </div>
  );
}
