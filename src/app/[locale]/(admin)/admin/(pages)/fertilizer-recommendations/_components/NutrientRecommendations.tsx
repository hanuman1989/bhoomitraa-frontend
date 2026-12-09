"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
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
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import Tooltip from "@/components/common/Tooltip";
import { FlaskConicalIcon, PlusIcon, TrashBinIcon } from "@/icons";
import type {
  FertilizerRecommendationConfiguration,
  FertilizerRecommendationFormValues,
  RecommendationNutrient,
  RecommendationNutrientFormRow,
} from "@/types/admin/fertilizerRecommendation";

/** Check API-provided applicability restrictions; thresholds stay on the backend. */
export function compatibleStandards(
  configuration: FertilizerRecommendationConfiguration,
  values: FertilizerRecommendationFormValues,
  nutrientCode: string,
) {
  return (
    configuration.soil_test_standards_by_nutrient[nutrientCode] ?? []
  ).filter((standard) => {
    const {
      crop_ids = [],
      irrigation_conditions = [],
      crop_variety_ids = [],
      season_ids = [],
      region_ids = [],
    } = standard.applicability;
    return (
      (!crop_ids.length || crop_ids.includes(Number(values.crop_id))) &&
      (!irrigation_conditions.length ||
        irrigation_conditions.includes(values.irrigation_condition)) &&
      (!crop_variety_ids.length ||
        (values.variety_scope === "specific" &&
          values.crop_variety_ids.length > 0 &&
          values.crop_variety_ids.every((id) =>
            crop_variety_ids.includes(id),
          ))) &&
      (!season_ids.length ||
        (values.season_scope === "specific" &&
          values.season_ids.length > 0 &&
          values.season_ids.every((id) => season_ids.includes(id)))) &&
      (!region_ids.length ||
        (values.region_scope === "specific" &&
          values.region_ids.length > 0 &&
          values.region_ids.every((id) => region_ids.includes(id))))
    );
  });
}

export default function NutrientRecommendations({
  form,
  configuration,
  savedNutrients = [],
  busy,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  configuration: FertilizerRecommendationConfiguration;
  savedNutrients?: RecommendationNutrient[];
  busy: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    idPrefix = useId();
  const {
    register,
    control,
    getValues,
    setValue,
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
  const watched = useWatch({ control });
  const values = getValues(),
    rows = values.nutrients;
  const [removing, setRemoving] = useState<string | null>(null);
  const [pendingChange, setPendingChange] = useState<{
    index: number;
    row: RecommendationNutrientFormRow;
  } | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const errorClass = "text-error-600 dark:text-error-400 mt-1 text-xs";

  useEffect(() => {
    getValues("nutrients").forEach((row, index) => {
      if (
        !row.nutrient_code ||
        row.soil_test_standard_code ||
        Object.entries(row.quantities).some(
          ([status, quantity]) => status !== "general" && quantity !== "",
        )
      )
        return;
      const standards = compatibleStandards(
        configuration,
        getValues(),
        row.nutrient_code,
      );
      if (standards.length === 1) {
        setValue(
          `nutrients.${index}.soil_test_standard_code`,
          standards[0].code,
          { shouldDirty: true },
        );
        setValue(
          `nutrients.${index}.quantities`,
          {
            ...row.quantities,
            ...Object.fromEntries(
              standards[0].soil_statuses.map((status) => [
                status.value,
                row.quantities[status.value] ?? "",
              ]),
            ),
          },
          { shouldDirty: true },
        );
      }
    });
  }, [watched, configuration, getValues, setValue]);

  function changeRow(index: number, next: RecommendationNutrientFormRow) {
    if (busy) return;
    const previous = getValues(`nutrients.${index}`);
    if (
      Object.entries(previous.quantities).some(
        ([status, quantity]) =>
          quantity !== "" &&
          (previous.nutrient_code !== next.nutrient_code ||
            !(status in next.quantities)),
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
            const row = rows[index],
              standards = compatibleStandards(
                configuration,
                values,
                row.nutrient_code,
              );
            const selected = configuration.soil_test_standards.find(
              (standard) => standard.code === row.soil_test_standard_code,
            );
            const eligible = standards.some(
              (standard) => standard.code === row.soil_test_standard_code,
            );
            const saved = savedNutrients.filter(
              (entry) =>
                entry.nutrient_code === row.nutrient_code &&
                entry.soil_status !== "general" &&
                entry.soil_test_standard_code === row.soil_test_standard_code,
            );
            const statuses = [
              ...new Map(
                [
                  ...(selected?.soil_statuses ?? []),
                  ...saved
                    .filter((entry) => entry.soil_status in row.quantities)
                    .map((entry) => ({
                      value: entry.soil_status,
                      label: entry.soil_status_label,
                    })),
                ].map((status) => [status.value, status]),
              ).values(),
            ];
            const hasSoilQuantities = Object.entries(row.quantities).some(
              ([status, quantity]) => status !== "general" && quantity !== "",
            );
            const quantityFields = [
              { value: "general", label: t("nutrients.generalQuantity") },
              ...statuses,
            ];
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
                            const options = compatibleStandards(
                                configuration,
                                getValues(),
                                code,
                              ),
                              standard =
                                options.length === 1 ? options[0] : null;
                            changeRow(index, {
                              nutrient_code: code,
                              soil_test_standard_code: standard?.code ?? null,
                              quantities: {
                                general: "",
                                ...Object.fromEntries(
                                  (standard?.soil_statuses ?? []).map(
                                    (status) => [status.value, ""],
                                  ),
                                ),
                              },
                              unit_code: row.unit_code,
                              area_unit_code: row.area_unit_code,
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
                      className={errorClass}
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
                <div className="grid items-start gap-4 lg:grid-cols-3">
                  {quantityFields.map((status) => (
                    <div key={status.value} className="space-y-2">
                      <Label htmlFor={`quantity-${id}-${status.value}`}>
                        {status.label}
                      </Label>
                      <Input
                        {...register(
                          `nutrients.${index}.quantities.${status.value}`,
                          {
                            validate: {
                              quantity: (value) =>
                                value === "" ||
                                (/^\d+(?:\.\d{1,4})?$/.test(value) &&
                                  Number(value) >= 0 &&
                                  Number(value) <= 9999999999.9999) ||
                                t("validation.quantity"),
                              status: (value) =>
                                value === "" ||
                                status.value === "general" ||
                                compatibleStandards(
                                  configuration,
                                  getValues(),
                                  getValues(`nutrients.${index}.nutrient_code`),
                                ).some(
                                  (standard) =>
                                    standard.code ===
                                      getValues(
                                        `nutrients.${index}.soil_test_standard_code`,
                                      ) &&
                                    standard.soil_statuses.some(
                                      (option) => option.value === status.value,
                                    ),
                                ) ||
                                t("validation.selection"),
                            },
                          },
                        )}
                        id={`quantity-${id}-${status.value}`}
                        inputMode="decimal"
                        disabled={busy}
                        readOnly={status.value !== "general" && !eligible}
                        aria-disabled={status.value !== "general" && !eligible}
                        placeholder={t("nutrients.quantityPlaceholder")}
                        error={
                          !!errors.nutrients?.[index]?.quantities?.[
                            status.value
                          ]
                        }
                        aria-invalid={
                          !!errors.nutrients?.[index]?.quantities?.[
                            status.value
                          ]
                        }
                        aria-describedby={`quantity-${id}-${status.value}-error ${status.value === "general" ? `general-${id}-help` : `standard-${id}-error`}`}
                      />
                      <p
                        id={`quantity-${id}-${status.value}-error`}
                        role="alert"
                        className={errorClass}
                      >
                        {
                          errors.nutrients?.[index]?.quantities?.[status.value]
                            ?.message
                        }
                      </p>
                      {status.value === "general" && (
                        <p
                          id={`general-${id}-help`}
                          className="text-xs leading-5 text-gray-500 dark:text-gray-400"
                        >
                          {t("nutrients.generalHelp")}
                        </p>
                      )}
                      {row.status_units && (
                        <div className="grid grid-cols-2 gap-2">
                          <Controller
                            name={`nutrients.${index}.status_units.${status.value}.unit_code`}
                            control={control}
                            defaultValue={
                              row.status_units[status.value]?.unit_code ??
                              row.unit_code
                            }
                            rules={{
                              validate: (value) =>
                                (typeof value === "string" &&
                                  configuration.unit_codes.some(
                                    (option) => option.value === value,
                                  ) &&
                                  (status.value === "general" ||
                                    !row.quantities[status.value] ||
                                    !!selected?.unit_codes.includes(value))) ||
                                t("validation.selection"),
                            }}
                            render={({ field: units }) => (
                              <FilterSelect
                                {...units}
                                id={`unit-${id}-${status.value}`}
                                label={t("nutrients.unit")}
                                aria-describedby={`units-${id}-${status.value}-error`}
                              >
                                <option value={units.value}>
                                  {savedNutrients.find(
                                    (entry) =>
                                      entry.nutrient_code ===
                                        row.nutrient_code &&
                                      entry.soil_status === status.value &&
                                      entry.unit_code === units.value,
                                  )?.unit_label ??
                                    configuration.unit_codes.find(
                                      (option) => option.value === units.value,
                                    )?.label ??
                                    units.value}
                                </option>
                                {configuration.unit_codes
                                  .filter(
                                    (option) => option.value !== units.value,
                                  )
                                  .map((option) => (
                                    <option
                                      key={option.value}
                                      value={option.value}
                                    >
                                      {option.label}
                                    </option>
                                  ))}
                              </FilterSelect>
                            )}
                          />
                          <Controller
                            name={`nutrients.${index}.status_units.${status.value}.area_unit_code`}
                            control={control}
                            defaultValue={
                              row.status_units[status.value]?.area_unit_code ??
                              row.area_unit_code
                            }
                            rules={{
                              validate: (value) =>
                                (typeof value === "string" &&
                                  configuration.area_unit_codes.some(
                                    (option) => option.value === value,
                                  ) &&
                                  (status.value === "general" ||
                                    !row.quantities[status.value] ||
                                    !!selected?.area_unit_codes.includes(
                                      value,
                                    ))) ||
                                t("validation.selection"),
                            }}
                            render={({ field: units }) => (
                              <FilterSelect
                                {...units}
                                id={`area-${id}-${status.value}`}
                                label={t("nutrients.areaUnit")}
                                aria-describedby={`units-${id}-${status.value}-error`}
                              >
                                <option value={units.value}>
                                  {savedNutrients.find(
                                    (entry) =>
                                      entry.nutrient_code ===
                                        row.nutrient_code &&
                                      entry.soil_status === status.value &&
                                      entry.area_unit_code === units.value,
                                  )?.area_unit_label ??
                                    configuration.area_unit_codes.find(
                                      (option) => option.value === units.value,
                                    )?.label ??
                                    units.value}
                                </option>
                                {configuration.area_unit_codes
                                  .filter(
                                    (option) => option.value !== units.value,
                                  )
                                  .map((option) => (
                                    <option
                                      key={option.value}
                                      value={option.value}
                                    >
                                      {option.label}
                                    </option>
                                  ))}
                              </FilterSelect>
                            )}
                          />
                          <p
                            id={`units-${id}-${status.value}-error`}
                            role="alert"
                            className={`${errorClass} col-span-2`}
                          >
                            {errors.nutrients?.[index]?.status_units?.[
                              status.value
                            ]?.unit_code?.message ??
                              errors.nutrients?.[index]?.status_units?.[
                                status.value
                              ]?.area_unit_code?.message}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
                  <h4 className="mb-2 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    {t("nutrients.soilTestBased")}
                  </h4>
                  <Controller
                    name={`nutrients.${index}.soil_test_standard_code`}
                    control={control}
                    rules={{
                      validate: (code) =>
                        !Object.entries(
                          getValues(`nutrients.${index}.quantities`),
                        ).some(
                          ([status, quantity]) =>
                            status !== "general" && quantity !== "",
                        ) ||
                        compatibleStandards(
                          configuration,
                          getValues(),
                          getValues(`nutrients.${index}.nutrient_code`),
                        ).some((standard) => standard.code === code) ||
                        t("nutrients.noCompatibleStandard"),
                    }}
                    render={({ field: selection }) => (
                      <>
                        {standards.length === 1 && eligible ? (
                          <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">
                            {selected?.label}
                          </p>
                        ) : standards.length > 0 ||
                          row.soil_test_standard_code ? (
                          <FilterSelect
                            {...selection}
                            value={selection.value ?? ""}
                            id={`standard-${id}`}
                            label={t("nutrients.standard")}
                            aria-invalid={
                              !!errors.nutrients?.[index]
                                ?.soil_test_standard_code
                            }
                            aria-describedby={`standard-${id}-error`}
                            onChange={(
                              event: ChangeEvent<HTMLSelectElement>,
                            ) => {
                              const standard = standards.find(
                                (option) => option.code === event.target.value,
                              );
                              if (
                                standard?.code === row.soil_test_standard_code
                              )
                                return;
                              const quantities = {
                                general: row.quantities.general ?? "",
                                ...Object.fromEntries(
                                  (standard?.soil_statuses ?? []).map(
                                    (status) => [
                                      status.value,
                                      row.quantities[status.value] ?? "",
                                    ],
                                  ),
                                ),
                              };
                              changeRow(index, {
                                ...row,
                                soil_test_standard_code: standard?.code ?? null,
                                quantities,
                                ...(row.status_units && {
                                  status_units: Object.fromEntries(
                                    Object.keys(quantities).map((status) => [
                                      status,
                                      row.status_units?.[status] ?? {
                                        unit_code: row.unit_code,
                                        area_unit_code: row.area_unit_code,
                                      },
                                    ]),
                                  ),
                                }),
                              });
                            }}
                          >
                            <option value="">
                              {t("nutrients.selectStandard")}
                            </option>
                            {row.soil_test_standard_code && !eligible && (
                              <option value={row.soil_test_standard_code}>
                                {selected?.label ??
                                  saved[0]?.soil_test_standard_label ??
                                  t("nutrients.standardUnavailable")}
                              </option>
                            )}
                            {standards.map((standard) => (
                              <option key={standard.code} value={standard.code}>
                                {standard.label}
                              </option>
                            ))}
                          </FilterSelect>
                        ) : null}
                        {!eligible && (
                          <p className="mt-2 text-xs leading-5 text-gray-500 dark:text-gray-400">
                            {row.soil_test_standard_code
                              ? t("nutrients.standardUnavailable")
                              : standards.length
                                ? t("nutrients.selectStandard")
                                : t("nutrients.generalStillAvailable")}
                          </p>
                        )}
                      </>
                    )}
                  />
                  <p
                    id={`standard-${id}-error`}
                    role="alert"
                    className={errorClass}
                  >
                    {
                      errors.nutrients?.[index]?.soil_test_standard_code
                        ?.message
                    }
                  </p>
                  {hasSoilQuantities && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        changeRow(index, {
                          ...row,
                          quantities: { general: row.quantities.general ?? "" },
                          soil_test_standard_code: null,
                          ...(row.status_units && {
                            status_units: {
                              general: row.status_units.general ?? {
                                unit_code: row.unit_code,
                                area_unit_code: row.area_unit_code,
                              },
                            },
                          }),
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
                </div>
                {row.status_units ? (
                  <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                    {t("nutrients.mixedUnits")}
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <FilterSelect
                      {...register(`nutrients.${index}.unit_code`, {
                        validate: (value) =>
                          (typeof value === "string" &&
                            configuration.unit_codes.some(
                              (option) => option.value === value,
                            ) &&
                            (!hasSoilQuantities ||
                              !!selected?.unit_codes.includes(value))) ||
                          t("validation.selection"),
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
                          (typeof value === "string" &&
                            configuration.area_unit_codes.some(
                              (option) => option.value === value,
                            ) &&
                            (!hasSoilQuantities ||
                              !!selected?.area_unit_codes.includes(value))) ||
                          t("validation.selection"),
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
                    <p
                      id={`unit-${id}-error`}
                      role="alert"
                      className={errorClass}
                    >
                      {errors.nutrients?.[index]?.unit_code?.message}
                    </p>
                    <p
                      id={`area-${id}-error`}
                      role="alert"
                      className={errorClass}
                    >
                      {errors.nutrients?.[index]?.area_unit_code?.message}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
          <p role="alert" className={errorClass}>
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
                soil_test_standard_code: null,
                quantities: { general: "" },
                unit_code: configuration.unit_codes[0]?.value ?? "",
                area_unit_code: configuration.area_unit_codes[0]?.value ?? "",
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
