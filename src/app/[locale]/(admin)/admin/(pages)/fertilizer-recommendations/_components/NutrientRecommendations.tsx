"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";
import {
  Controller,
  useFieldArray,
  useWatch,
  type UseFormReturn,
} from "react-hook-form";
import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import FilterSelect from "@/components/admin/common/FilterSelect";
import Tooltip from "@/components/common/Tooltip";
import { FlaskConicalIcon, PlusIcon, TrashBinIcon } from "@/icons";
import type {
  FertilizerRecommendationConfiguration,
  FertilizerRecommendationFormValues,
  NutrientGroup,
  RecommendationNutrientFormRow,
} from "@/types/admin/fertilizerRecommendation";
import NutrientLevelInputs from "./NutrientLevelInputs";
import StaleRowsNotice from "./StaleRowsNotice";
import MixedUnitsNotice from "./MixedUnitsNotice";
import {
  emptyQuantities,
  mixedUnitRows,
  soilTestFor,
  staleRows,
} from "./nutrientLevels";

const ERROR = "text-error-600 dark:text-error-400 mt-1 text-xs";

export default function NutrientRecommendations({
  form,
  configuration,
  groups = [],
  busy,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  configuration: FertilizerRecommendationConfiguration;
  /** The saved nutrients on edit, with their levels and stale rows. */
  groups?: NutrientGroup[];
  busy: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    idPrefix = useId();
  const {
    register,
    control,
    getValues,
    clearErrors,
    formState: { errors },
  } = form;
  const { fields, append, update, remove } = useFieldArray({
    control,
    name: "nutrients",
    rules: {
      validate: (rows) =>
        rows.some((row) =>
          Object.values(row.quantities).some((quantity) => quantity !== ""),
        ) || t("validation.nutrientsRequired"),
    },
  });
  useWatch({ control });
  const rows = getValues("nutrients");
  const [removing, setRemoving] = useState<string | null>(null);
  const [pendingChange, setPendingChange] = useState<{
    index: number;
    row: RecommendationNutrientFormRow;
  } | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  /** Asks first when the change would drop quantities already entered. */
  function changeRow(index: number, next: RecommendationNutrientFormRow) {
    if (busy) return;
    const previous = getValues(`nutrients.${index}`);
    if (
      Object.entries(previous.quantities).some(
        ([status, quantity]) =>
          quantity !== "" && next.quantities[status] !== quantity,
      )
    )
      setPendingChange({ index, row: next });
    else {
      update(index, next);
      clearErrors(`nutrients.${index}`);
    }
  }

  return (
    <>
      <ComponentCard
        title={
          <span className="flex items-center gap-3">
            <FlaskConicalIcon
              aria-hidden="true"
              className="text-brand-500 size-6"
            />
            {t("form.nutrientTargets")}
          </span>
        }
        desc={t("form.nutrientDescription")}
        className="shadow-theme-xs rounded-xl"
      >
        <fieldset disabled={busy} className="space-y-4">
          <legend className="sr-only">{t("form.nutrientTargets")}</legend>
          {fields.map((field, index) => {
            const row = rows[index];
            const soilTest = row.nutrient_code
              ? soilTestFor(configuration, groups, row.nutrient_code)
              : null;
            const group = groups.find(
              (item) => item.nutrient_code === row.nutrient_code,
            );
            const mixed = mixedUnitRows(group);
            const hasSoilQuantities = Object.entries(row.quantities).some(
              ([status, quantity]) => status !== "general" && quantity !== "",
            );
            const id = `${idPrefix}-${index}`;
            return (
              <div
                key={field.id}
                className="rounded-xl border border-gray-200 p-4 dark:border-gray-700"
              >
                <div className="mb-4 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <Controller
                      name={`nutrients.${index}.nutrient_code`}
                      control={control}
                      rules={{
                        required: t("validation.required"),
                        validate: {
                          supported: (value) =>
                            configuration.nutrient_codes.some(
                              (option) => option.value === value,
                            ) || t("validation.selection"),
                          unique: (value) =>
                            getValues("nutrients").filter(
                              (item) => item.nutrient_code === value,
                            ).length <= 1 || t("validation.duplicateNutrient"),
                        },
                      }}
                      render={({ field: nutrient }) => (
                        <FilterSelect
                          {...nutrient}
                          id={`nutrient-${id}`}
                          label={t("nutrients.nutrient")}
                          aria-invalid={
                            !!errors.nutrients?.[index]?.nutrient_code
                          }
                          aria-describedby={`nutrient-${id}-error`}
                          onChange={(event: ChangeEvent<HTMLSelectElement>) => {
                            const code = event.target.value;
                            if (code === row.nutrient_code) return;
                            changeRow(index, {
                              ...row,
                              nutrient_code: code,
                              quantities: emptyQuantities(
                                code
                                  ? soilTestFor(configuration, groups, code)
                                  : null,
                              ),
                              units_checked: false,
                            });
                          }}
                        >
                          <option value="">
                            {t("nutrients.selectNutrient")}
                          </option>
                          {configuration.nutrient_codes.map((option) => (
                            <option
                              key={option.value}
                              value={option.value}
                              disabled={rows.some(
                                (item, position) =>
                                  position !== index &&
                                  item.nutrient_code === option.value,
                              )}
                            >
                              {option.label}
                            </option>
                          ))}
                        </FilterSelect>
                      )}
                    />
                    <p
                      id={`nutrient-${id}-error`}
                      role="alert"
                      className={ERROR}
                    >
                      {errors.nutrients?.[index]?.nutrient_code?.message ??
                        errors.nutrients?.[index]?.message}
                    </p>
                  </div>
                  <Tooltip
                    content={t("nutrients.removeRow", { number: index + 1 })}
                  >
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setRemoving(field.id)}
                      aria-label={t("nutrients.removeRow", {
                        number: index + 1,
                      })}
                      className="text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10 mt-6 rounded-md p-2 disabled:opacity-50"
                    >
                      <TrashBinIcon aria-hidden="true" className="size-4" />
                    </button>
                  </Tooltip>
                </div>
                <NutrientLevelInputs
                  form={form}
                  index={index}
                  id={id}
                  soilTest={soilTest}
                  busy={busy}
                />
                {hasSoilQuantities && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      changeRow(index, {
                        ...row,
                        quantities: {
                          ...emptyQuantities(soilTest),
                          general: row.quantities.general ?? "",
                        },
                      })
                    }
                    className="text-brand-600 dark:text-brand-300 mt-2 text-xs font-medium"
                  >
                    {t("nutrients.clearSoil")}
                  </button>
                )}
                {!row.quantities.general && hasSoilQuantities && (
                  <p className="mt-2 text-xs leading-5 text-gray-500 dark:text-gray-400">
                    {t("nutrients.missingGeneral")}
                  </p>
                )}
                <StaleRowsNotice rows={staleRows(group)} />
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <FilterSelect
                    {...register(`nutrients.${index}.unit_code`, {
                      validate: (value) =>
                        configuration.unit_codes.some(
                          (option) => option.value === value,
                        ) || t("validation.selection"),
                    })}
                    id={`unit-${id}`}
                    label={t("nutrients.unit")}
                    aria-invalid={!!errors.nutrients?.[index]?.unit_code}
                    aria-describedby={`unit-${id}-error`}
                  >
                    <option value="">{t("nutrients.selectUnit")}</option>
                    {configuration.unit_codes.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    {...register(`nutrients.${index}.area_unit_code`, {
                      validate: (value) =>
                        configuration.area_unit_codes.some(
                          (option) => option.value === value,
                        ) || t("validation.selection"),
                    })}
                    id={`area-${id}`}
                    label={t("nutrients.areaUnit")}
                    aria-invalid={!!errors.nutrients?.[index]?.area_unit_code}
                    aria-describedby={`area-${id}-error`}
                  >
                    <option value="">{t("nutrients.selectArea")}</option>
                    {configuration.area_unit_codes.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </FilterSelect>
                  <p id={`unit-${id}-error`} role="alert" className={ERROR}>
                    {errors.nutrients?.[index]?.unit_code?.message}
                  </p>
                  <p id={`area-${id}-error`} role="alert" className={ERROR}>
                    {errors.nutrients?.[index]?.area_unit_code?.message}
                  </p>
                </div>
                {mixed.length > 0 && (
                  <MixedUnitsNotice
                    form={form}
                    index={index}
                    id={id}
                    rows={mixed}
                    configuration={configuration}
                    busy={busy}
                  />
                )}
              </div>
            );
          })}
          <p role="alert" className={ERROR}>
            {errors.nutrients?.root?.message ?? errors.nutrients?.message}
          </p>
          <button
            ref={addButton}
            type="button"
            disabled={
              busy || fields.length >= configuration.nutrient_codes.length
            }
            onClick={() => {
              if (busy) return;
              append({
                nutrient_code: "",
                quantities: { general: "" },
                unit_code: configuration.unit_codes[0]?.value ?? "",
                area_unit_code: configuration.area_unit_codes[0]?.value ?? "",
                units_checked: false,
              });
              clearErrors("nutrients");
            }}
            className="border-brand-500 text-brand-600 dark:text-brand-300 inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium disabled:opacity-50"
          >
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("nutrients.add")}
          </button>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t("nutrients.soilStatusHelp")}
          </p>
        </fieldset>
      </ComponentCard>
      {removing && (
        <ProductConfirmDialog
          title={t("nutrients.removeTitle")}
          description={t("nutrients.removeConfirm", {
            name:
              configuration.nutrient_codes.find(
                (option) =>
                  option.value ===
                  rows[fields.findIndex((field) => field.id === removing)]
                    ?.nutrient_code,
              )?.label ?? t("nutrients.nutrient"),
          })}
          confirmLabel={t("nutrients.remove")}
          destructive
          busy={busy}
          onClose={() => {
            if (!busy) setRemoving(null);
          }}
          onConfirm={() => {
            if (busy) return;
            const index = fields.findIndex((field) => field.id === removing);
            if (index >= 0) remove(index);
            setRemoving(null);
            addButton.current?.focus();
          }}
        />
      )}
      {pendingChange && (
        <ProductConfirmDialog
          title={t("nutrients.changeTitle")}
          description={t("nutrients.changeConfirm")}
          confirmLabel={t("nutrients.applyChange")}
          destructive
          busy={busy}
          onClose={() => {
            if (!busy) setPendingChange(null);
          }}
          onConfirm={() => {
            if (busy) return;
            update(pendingChange.index, pendingChange.row);
            clearErrors(`nutrients.${pendingChange.index}`);
            setPendingChange(null);
          }}
        />
      )}
    </>
  );
}
