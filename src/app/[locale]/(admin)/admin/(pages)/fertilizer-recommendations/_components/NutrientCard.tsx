"use client";

import { useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import { TrashBinIcon } from "@/icons";
import type {
  FertilizerRecommendationFormValues,
  RecommendationNutrientOption,
} from "@/types/admin/fertilizerRecommendation";
import CoverageBadge from "./CoverageBadge";
import LevelLabel from "./LevelLabel";
import { coverageOf, isBlank, isQuantity } from "./recommendationForm";

const errorClass = "mt-1 text-xs text-error-600 dark:text-error-400";
const boxClass =
  "flex h-11 items-center overflow-hidden rounded-lg border bg-white focus-within:border-brand-300 focus-within:ring-3 focus-within:ring-brand-500/10 dark:bg-gray-900";
const inputClass =
  "h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-white/90 dark:placeholder:text-gray-500";
const suffixClass =
  "flex h-full items-center border-s border-gray-200 bg-gray-50 px-3 text-xs text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300";

/** General quantity, the soil test level quantities and any stale rows of one nutrient. */
export default function NutrientCard({
  form,
  index,
  option,
  suffix,
  busy,
  onRemove,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  index: number;
  /** Undefined when the API no longer lists the nutrient. */
  option: RecommendationNutrientOption | undefined;
  suffix: string;
  busy: boolean;
  onRemove: () => void;
}) {
  const t = useTranslations("fertilizerRecommendations.form");
  const {
    register,
    control,
    formState: { errors },
  } = form;
  const nutrient = useWatch({ control, name: `nutrients.${index}` });
  const code = nutrient.nutrient_code;
  const soilTest = option?.soil_test;
  const rowErrors = errors.nutrients?.[index];
  const generalError = rowErrors?.general_quantity?.message;
  const generalId = `general-${code}`;
  const placeholder = isQuantity(nutrient.general_quantity)
    ? t("usesGeneralValue", { value: nutrient.general_quantity.trim() })
    : t("usesGeneral");
  /** General is required; an empty level is allowed and uses General. */
  const quantity = (required: boolean) => ({
    validate: (value: string) => {
      if (isBlank(value)) return required ? t("generalRequired") : true;
      return isQuantity(value) || t("quantityFormat");
    },
  });

  return (
    <article
      id={`nutrient-card-${code}`}
      aria-labelledby={`nutrient-title-${code}`}
      className={`scroll-mt-24 rounded-xl border p-5 ${generalError ? "border-error-300 dark:border-error-700" : "border-gray-200 dark:border-gray-700"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="border-success-500 text-success-700 dark:text-success-400 flex size-10 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold"
          >
            {code}
          </span>
          <div>
            <h4
              id={`nutrient-title-${code}`}
              className="font-semibold text-gray-900 dark:text-white"
            >
              {option?.label ?? code}
            </h4>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {option?.group_label}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <CoverageBadge coverage={coverageOf(nutrient, option)} />
          <button
            type="button"
            disabled={busy}
            onClick={onRemove}
            aria-label={t("removeNutrient", { name: option?.label ?? code })}
            className="text-error-600 dark:text-error-400 flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium disabled:opacity-50"
          >
            <TrashBinIcon aria-hidden="true" className="size-4" />
            {t("remove")}
          </button>
        </div>
      </div>

      <div className="mt-4 max-w-xs">
        <label
          htmlFor={generalId}
          className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          {t("general")} *
        </label>
        <div
          className={`${boxClass} ${generalError ? "border-error-500" : "border-gray-300 dark:border-gray-700"}`}
        >
          <input
            {...register(`nutrients.${index}.general_quantity`, quantity(true))}
            id={generalId}
            inputMode="decimal"
            autoComplete="off"
            aria-required="true"
            aria-invalid={!!generalError}
            aria-describedby={`${generalId}-error`}
            className={inputClass}
          />
          <span className={suffixClass}>{suffix}</span>
        </div>
        <p id={`${generalId}-error`} role="alert" className={errorClass}>
          {generalError}
        </p>
      </div>

      {soilTest?.available && soilTest.standard ? (
        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800/40">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h5 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
              {t("levels")}
            </h5>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {[
                soilTest.standard.parameter_label,
                soilTest.standard.method_label,
                soilTest.standard.unit_label,
                t("allIndia"),
              ]
                .filter(Boolean)
                .join(" · ")}
              {" · "}
              <span className="text-success-600 dark:text-success-400 font-semibold">
                {t("verified")}
              </span>
            </p>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {soilTest.levels.map((level) => {
              const id = `level-${code}-${level.status_code}`;
              const error =
                rowErrors?.levels?.[level.status_code]?.message ?? undefined;
              return (
                <div key={level.status_code}>
                  <label htmlFor={id} className="mb-1.5 block text-sm">
                    <LevelLabel level={level} />
                  </label>
                  <div
                    className={`${boxClass} ${error ? "border-error-500" : "border-gray-300 dark:border-gray-700"}`}
                  >
                    <input
                      {...register(
                        `nutrients.${index}.levels.${level.status_code}`,
                        quantity(false),
                      )}
                      id={id}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={placeholder}
                      aria-invalid={!!error}
                      aria-describedby={`${id}-error`}
                      className={inputClass}
                    />
                    <span className={suffixClass}>{suffix}</span>
                  </div>
                  <p id={`${id}-error`} role="alert" className={errorClass}>
                    {error}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            {t("levelsHelp")}
          </p>
        </div>
      ) : (
        <p className="bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300 mt-4 rounded-lg p-3 text-sm">
          {soilTest?.reason ?? t("noLevels")}
        </p>
      )}

      {/* The API drops these rows on every save; they are shown, not edited. */}
      {nutrient.stale.map((row) => (
        <p
          key={row.status_code}
          className="bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-300 mt-3 rounded-lg px-4 py-2.5 text-sm"
        >
          {t("stale", {
            level: row.label,
            quantity: row.quantity ?? "",
            unit: suffix,
          })}
        </p>
      ))}
    </article>
  );
}
