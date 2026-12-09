"use client";

import { useRef, useState } from "react";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import {
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
} from "@headlessui/react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import ComponentCard from "@/components/admin/common/ComponentCard";
import RegionScopeSelector, {
  validDistrictSelection,
} from "@/components/admin/common/RegionScopeSelector";
import FilterSelect from "@/components/admin/common/FilterSelect";
import Switch from "@/components/admin/form/switch/Switch";
import Badge from "@/components/admin/ui/badge/Badge";
import TimelineRelationSelect from "@/app/[locale]/(admin)/admin/(pages)/crop-stage-timelines/_components/TimelineRelationSelect";
import CropActivityTemplateMultiSelect from "@/app/[locale]/(admin)/admin/(pages)/crop-activity-templates/_components/CropActivityTemplateMultiSelect";
import { ScopeCards } from "@/app/[locale]/(admin)/admin/(pages)/crop-activity-timeline-builders/_components/ApplicabilityFields";
import { saveFertilizerRecommendation } from "@/actions/admin/fertilizerRecommendations";
import {
  DocsIcon,
  MapLayersIcon,
  SettingsIcon,
  CheckLineIcon,
  ChevronDownIcon,
} from "@/icons";
import type {
  FertilizerRecommendation,
  FertilizerRecommendationConfiguration,
  FertilizerRecommendationFormValues,
  RecommendationNutrientFormRow,
} from "@/types/admin/fertilizerRecommendation";
import type {
  TimelineChoices,
  TimelineSelections,
  TimelineState,
} from "@/types/admin/cropStageTimeline";
import NutrientRecommendations from "./NutrientRecommendations";
import RecommendationSummary from "./RecommendationSummary";

export default function FertilizerRecommendationForm({
  recommendation,
  configuration,
  choices,
  selections,
  states,
}: {
  recommendation: FertilizerRecommendation | null;
  configuration: FertilizerRecommendationConfiguration;
  choices: TimelineChoices;
  selections: TimelineSelections;
  states: TimelineState[];
}) {
  const t = useTranslations("fertilizerRecommendations"),
    tt = useTranslations("stageTimelines"),
    router = useRouter();
  const initialCrop = recommendation ? String(recommendation.crop_id) : "";
  const form = useForm<FertilizerRecommendationFormValues>({
    defaultValues: {
      crop_id: initialCrop,
      irrigation_condition: recommendation?.irrigation_condition ?? "",
      variety_scope: recommendation?.variety_scope ?? "all",
      crop_variety_ids: recommendation?.crop_variety_ids ?? [],
      season_scope: recommendation?.season_scope ?? "all",
      season_ids: recommendation?.season_ids ?? [],
      region_scope: recommendation?.region_scope ?? "all",
      region_ids: recommendation?.region_ids ?? [],
      is_verified: recommendation?.is_verified ?? false,
      is_active: recommendation?.is_active ?? false,
      nutrients:
        recommendation?.nutrients
          .reduce<RecommendationNutrientFormRow[]>((rows, entry) => {
            let row = rows.find(
              (item) => item.nutrient_code === entry.nutrient_code,
            );
            if (!row) {
              row = {
                nutrient_code: entry.nutrient_code,
                soil_test_standard_code: null,
                quantities: { general: "" },
                status_units: {},
                unit_code: entry.unit_code,
                area_unit_code: entry.area_unit_code,
              };
              rows.push(row);
            }
            if (entry.soil_status !== "general")
              row.soil_test_standard_code = entry.soil_test_standard_code;
            row.quantities[entry.soil_status] = entry.recommended_quantity;
            row.status_units![entry.soil_status] = {
              unit_code: entry.unit_code,
              area_unit_code: entry.area_unit_code,
            };
            return rows;
          }, [])
          .map((row) => {
            if (
              Object.values(row.status_units ?? {}).every(
                (units) =>
                  units.unit_code === row.unit_code &&
                  units.area_unit_code === row.area_unit_code,
              )
            )
              delete row.status_units;
            return row;
          }) ?? [],
    },
  });
  const {
    register,
    control,
    getValues,
    setValue,
    clearErrors,
    setError,
    trigger,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;
  const values = useWatch({ control });
  const [crop, setCrop] = useState(selections.crop ?? null);
  const [leaving, setLeaving] = useState(false);
  const saving = useRef(false);
  const applicabilityButton = useRef<HTMLButtonElement>(null);
  const busy = isSubmitting || leaving;
  const canManage = recommendation?.permissions.can_manage ?? true;
  const sameCrop = values.crop_id === initialCrop;
  const errorClass = "mt-1 text-xs text-error-600 dark:text-error-400";
  const card = "rounded-xl shadow-theme-xs";
  const multiSelections = {
    varieties: (recommendation?.varieties ?? []).map((item) => ({
      id: item.id,
      label: item.name ?? t("varietyId", { id: item.id }),
      is_active: item.is_active,
    })),
    seasons: (recommendation?.seasons ?? []).map((item) => ({
      id: item.id,
      label: item.name ?? t("seasonId", { id: item.id }),
      is_active: item.is_active,
    })),
  };
  async function submit(data: FertilizerRecommendationFormValues) {
    if (saving.current || leaving || !canManage) return;
    saving.current = true;
    clearErrors();
    const submittedNutrients = data.nutrients.flatMap((row, rowIndex) =>
      Object.entries(row.quantities)
        .filter(([, quantity]) => quantity !== "")
        .map(([soil_status, recommended_quantity]) => ({
          rowIndex,
          soil_status,
          payload: {
            nutrient_code: row.nutrient_code,
            soil_status,
            soil_test_standard_code:
              soil_status === "general" ? null : row.soil_test_standard_code,
            recommended_quantity,
            unit_code:
              row.status_units?.[soil_status]?.unit_code ?? row.unit_code,
            area_unit_code:
              row.status_units?.[soil_status]?.area_unit_code ??
              row.area_unit_code,
          },
        })),
    );
    try {
      const result = await saveFertilizerRecommendation(
        recommendation?.id ?? null,
        {
          ...data,
          crop_id: Number(data.crop_id),
          irrigation_condition: data.irrigation_condition || null,
          nutrients: submittedNutrients.map((entry) => entry.payload),
        },
      );
      if (!result.success) {
        for (const [path, messages] of Object.entries(result.errors ?? {})) {
          const arrayField =
            /^(crop_variety_ids|season_ids|region_ids)(?:\.\d+)?$/.exec(path);
          const nutrientField =
            /^nutrients\.(\d+)(?:\.(nutrient_code|soil_status|soil_test_standard_code|recommended_quantity|unit_code|area_unit_code))?$/.exec(
              path,
            );
          if (arrayField)
            setError(
              arrayField[1] as "crop_variety_ids" | "season_ids" | "region_ids",
              { type: "server", message: messages.join(" ") },
            );
          else if (path === "nutrients")
            setError("nutrients", {
              type: "server",
              message: messages.join(" "),
            });
          else if (nutrientField) {
            const entry = submittedNutrients[Number(nutrientField[1])];
            if (entry) {
              const field = nutrientField[2];
              const target =
                field === "recommended_quantity" || field === "soil_status"
                  ? `nutrients.${entry.rowIndex}.quantities.${entry.soil_status}`
                  : (field === "unit_code" || field === "area_unit_code") &&
                      data.nutrients[entry.rowIndex].status_units
                    ? `nutrients.${entry.rowIndex}.status_units.${entry.soil_status}.${field}`
                    : field
                      ? `nutrients.${entry.rowIndex}.${field}`
                      : `nutrients.${entry.rowIndex}`;
              setError(
                target as FieldPath<FertilizerRecommendationFormValues>,
                { type: "server", message: messages.join(" ") },
              );
            }
          } else if (
            [
              "crop_id",
              "variety_scope",
              "season_scope",
              "region_scope",
              "irrigation_condition",
              "is_verified",
              "is_active",
            ].includes(path)
          )
            setError(path as FieldPath<FertilizerRecommendationFormValues>, {
              type: "server",
              message: messages.join(" "),
            });
        }
        if (
          Object.keys(result.errors ?? {}).some((path) =>
            /^(variety_scope|season_scope|crop_variety_ids|season_ids)(\.|$)/.test(
              path,
            ),
          ) &&
          applicabilityButton.current?.getAttribute("aria-expanded") === "false"
        )
          applicabilityButton.current.click();
        const message = result.message || t("feedback.failed");
        setError("root", { message });
        toast.error(message);
        return;
      }
      const message = result.message || t("feedback.saved");
      toast.success(
        recommendation?.is_verified && result.data && !result.data.is_verified
          ? `${message} ${t("form.reverification")}`
          : message,
      );
      setLeaving(true);
      router.push("/admin/fertilizer-recommendations");
      router.refresh();
    } catch {
      setError("root", { message: t("feedback.failed") });
      toast.error(t("feedback.failed"));
    } finally {
      saving.current = false;
    }
  }
  return (
    <form
      onSubmit={(event) =>
        void handleSubmit(submit, (invalid) => {
          if (
            (invalid.variety_scope ||
              invalid.season_scope ||
              invalid.crop_variety_ids ||
              invalid.season_ids) &&
            applicabilityButton.current?.getAttribute("aria-expanded") ===
              "false"
          )
            applicabilityButton.current.click();
        })(event)
      }
      noValidate
      aria-busy={busy}
      className="space-y-5"
    >
      {errors.root?.message && (
        <p
          role="alert"
          className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-lg p-4 text-sm"
        >
          {errors.root.message}
        </p>
      )}
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-4">
        <div className="min-w-0 space-y-5 xl:col-span-3">
          <ComponentCard
            title={
              <span className="flex items-center gap-3">
                <DocsIcon
                  aria-hidden="true"
                  className="text-brand-500 size-6"
                />
                {t("form.cropDetails")}
              </span>
            }
            className={card}
          >
            <fieldset
              disabled={busy || !canManage}
              className="grid items-start gap-4 md:grid-cols-2"
            >
              <legend className="sr-only">{t("form.cropDetails")}</legend>
              <Controller
                name="crop_id"
                control={control}
                rules={{
                  required: t("validation.required"),
                  validate: (value) =>
                    (Number.isSafeInteger(Number(value)) &&
                      Number(value) > 0) ||
                    t("validation.selection"),
                }}
                render={({ field }) => (
                  <TimelineRelationSelect
                    kind="crop"
                    id="recommendation-crop"
                    label={t("fields.crop_id")}
                    value={field.value}
                    onBlur={field.onBlur}
                    inputRef={field.ref}
                    onChange={(value) => {
                      if (saving.current || value === field.value) return;
                      field.onChange(value);
                      setValue("crop_variety_ids", [], { shouldDirty: true });
                      clearErrors("crop_variety_ids");
                      void trigger("season_ids");
                      void trigger("nutrients");
                    }}
                    onSelectionChange={setCrop}
                    initialPage={choices.crop}
                    initialSelection={selections.crop}
                    eligible
                    required
                    disabled={busy || !canManage}
                    error={errors.crop_id?.message}
                    placeholder={t("form.selectCrop")}
                  />
                )}
              />
              <div>
                <FilterSelect
                  {...register("irrigation_condition", {
                    validate: (value) =>
                      !value ||
                      configuration.irrigation_conditions.some(
                        (option) => option.value === value,
                      ) ||
                      t("validation.selection"),
                  })}
                  id="recommendation-irrigation"
                  label={t("fields.irrigation_condition")}
                  aria-invalid={!!errors.irrigation_condition}
                  aria-describedby="recommendation-irrigation-error"
                >
                  <option value="">{t("notRestricted")}</option>
                  {configuration.irrigation_conditions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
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
          <ComponentCard
            title={
              <span className="flex items-center gap-3">
                <MapLayersIcon
                  aria-hidden="true"
                  className="text-brand-500 size-6"
                />
                {t("form.applicability")}
              </span>
            }
            className={card}
          >
            <div className="grid min-w-0 gap-5 lg:grid-cols-2">
              <div className="min-w-0 space-y-4">
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800/40">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                    {t("form.cropLevel")}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">
                    {t("form.cropLevelHelp")}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge color="success">
                      {values.variety_scope === "all"
                        ? t("allVarieties")
                        : t("summary.varieties", {
                            count: values.crop_variety_ids?.length ?? 0,
                          })}
                    </Badge>
                    <Badge color="success">
                      {values.season_scope === "all"
                        ? t("allSeasons")
                        : t("summary.seasons", {
                            count: values.season_ids?.length ?? 0,
                          })}
                    </Badge>
                  </div>
                </div>
                <Disclosure
                  as="div"
                  defaultOpen={
                    recommendation?.variety_scope === "specific" ||
                    recommendation?.season_scope === "specific"
                  }
                >
                  <DisclosureButton
                    ref={applicabilityButton}
                    className="group focus-visible:outline-brand-500 flex w-full items-center justify-between gap-3 rounded-lg border border-gray-200 p-3 text-start text-sm font-semibold text-gray-800 focus-visible:outline-2 dark:border-gray-700 dark:text-gray-200"
                  >
                    {t("form.configureSpecific")}
                    <ChevronDownIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 transition-transform group-data-open:rotate-180"
                    />
                  </DisclosureButton>
                  <DisclosurePanel unmount={false} className="pt-4">
                    <fieldset
                      disabled={busy || !canManage}
                      className="min-w-0 space-y-5"
                    >
                      <legend className="sr-only">
                        {t("form.applicability")}
                      </legend>
                      <div
                        role="group"
                        aria-describedby="recommendation-variety-scope-error"
                        className="space-y-3"
                      >
                        <Controller
                          name="variety_scope"
                          control={control}
                          rules={{
                            validate: (value) =>
                              configuration.variety_scopes.some(
                                (option) => option.value === value,
                              ) || t("validation.selection"),
                          }}
                          render={({ field }) => (
                            <ScopeCards
                              name={field.name}
                              legend={tt("fields.varietyApplicability")}
                              value={field.value}
                              scopes={configuration.variety_scopes
                                .map((option) => option.value)
                                .filter(
                                  (value): value is "all" | "specific" =>
                                    value === "all" || value === "specific",
                                )}
                              labels={{
                                all: [
                                  tt("applicability.allVarieties"),
                                  tt("applicability.allVarietiesHelp"),
                                ],
                                specific: [
                                  tt("applicability.specificVarieties"),
                                  tt("applicability.specificVarietiesHelp"),
                                ],
                              }}
                              onChange={(scope) => {
                                field.onChange(scope);
                                if (scope === "all") {
                                  setValue("crop_variety_ids", [], {
                                    shouldDirty: true,
                                  });
                                  clearErrors("crop_variety_ids");
                                }
                              }}
                            />
                          )}
                        />
                        <p
                          id="recommendation-variety-scope-error"
                          role="alert"
                          className={errorClass}
                        >
                          {errors.variety_scope?.message}
                        </p>
                        {values.variety_scope === "specific" && (
                          <Controller
                            name="crop_variety_ids"
                            control={control}
                            rules={{
                              validate: (ids) =>
                                getValues("variety_scope") === "all" ||
                                (ids.length > 0 &&
                                  new Set(ids).size === ids.length) ||
                                tt("validation.varieties"),
                            }}
                            render={({ field }) => (
                              <CropActivityTemplateMultiSelect
                                key={`varieties-${values.crop_id}`}
                                kind="variety"
                                id="recommendation-varieties"
                                label={tt("fields.varieties")}
                                placeholder={tt("placeholders.varieties")}
                                value={field.value}
                                onChange={field.onChange}
                                cropId={
                                  values.crop_id ? Number(values.crop_id) : null
                                }
                                initialPage={
                                  sameCrop ? choices.variety : undefined
                                }
                                initialSelected={
                                  sameCrop ? multiSelections.varieties : []
                                }
                                required
                                disabled={busy || !canManage || !values.crop_id}
                                error={errors.crop_variety_ids?.message}
                                inputRef={field.ref}
                                onBlur={field.onBlur}
                              />
                            )}
                          />
                        )}
                      </div>
                      <div
                        role="group"
                        aria-describedby="recommendation-season-scope-error"
                        className="space-y-3 border-t border-gray-100 pt-5 dark:border-gray-800"
                      >
                        <Controller
                          name="season_scope"
                          control={control}
                          rules={{
                            validate: (value) =>
                              configuration.season_scopes.some(
                                (option) => option.value === value,
                              ) || t("validation.selection"),
                          }}
                          render={({ field }) => (
                            <ScopeCards
                              name={field.name}
                              legend={tt("fields.seasonApplicability")}
                              value={field.value}
                              scopes={configuration.season_scopes
                                .map((option) => option.value)
                                .filter(
                                  (value): value is "all" | "specific" =>
                                    value === "all" || value === "specific",
                                )}
                              labels={{
                                all: [
                                  tt("applicability.allSeasons"),
                                  tt("applicability.allSeasonsHelp"),
                                ],
                                specific: [
                                  tt("applicability.specificSeasons"),
                                  tt("applicability.specificSeasonsHelp"),
                                ],
                              }}
                              onChange={(scope) => {
                                field.onChange(scope);
                                if (scope === "all") {
                                  setValue("season_ids", [], {
                                    shouldDirty: true,
                                  });
                                  clearErrors("season_ids");
                                }
                              }}
                            />
                          )}
                        />
                        <p
                          id="recommendation-season-scope-error"
                          role="alert"
                          className={errorClass}
                        >
                          {errors.season_scope?.message}
                        </p>
                        {values.season_scope === "specific" && (
                          <Controller
                            name="season_ids"
                            control={control}
                            rules={{
                              validate: (ids) =>
                                getValues("season_scope") === "all" ||
                                (ids.length > 0 &&
                                  new Set(ids).size === ids.length) ||
                                tt("validation.seasons"),
                            }}
                            render={({ field }) => (
                              <CropActivityTemplateMultiSelect
                                kind="season"
                                id="recommendation-seasons"
                                label={tt("fields.seasons")}
                                placeholder={tt("placeholders.seasons")}
                                value={field.value}
                                onChange={field.onChange}
                                initialPage={choices.season}
                                initialSelected={multiSelections.seasons}
                                required
                                disabled={busy || !canManage}
                                error={errors.season_ids?.message}
                                inputRef={field.ref}
                                onBlur={field.onBlur}
                              />
                            )}
                          />
                        )}
                      </div>
                    </fieldset>
                  </DisclosurePanel>
                </Disclosure>
              </div>
              <div className="min-w-0">
                <Controller
                  name="region_ids"
                  control={control}
                  rules={{
                    validate: (ids) =>
                      getValues("region_scope") === "all" ||
                      validDistrictSelection(
                        ids,
                        states,
                        recommendation?.region_ids ?? [],
                      ) ||
                      t("validation.districts"),
                  }}
                  render={({ field }) => (
                    <RegionScopeSelector
                      scope={values.region_scope ?? "all"}
                      scopeInput={register("region_scope", {
                        required: t("validation.required"),
                        onChange: (event) => {
                          if (event.target.value === "all") {
                            setValue("region_ids", [], { shouldDirty: true });
                            clearErrors("region_ids");
                          }
                        },
                      })}
                      states={states}
                      selectedIds={field.value}
                      onChange={field.onChange}
                      districtRef={field.ref}
                      busy={busy || !canManage}
                      scopeError={errors.region_scope?.message}
                      districtError={errors.region_ids?.message}
                    />
                  )}
                />
              </div>
            </div>
          </ComponentCard>
          <NutrientRecommendations
            form={form}
            configuration={configuration}
            savedNutrients={recommendation?.nutrients ?? []}
            busy={busy || !canManage}
          />
          <ComponentCard
            title={
              <span className="flex items-center gap-3">
                <SettingsIcon
                  aria-hidden="true"
                  className="text-brand-500 size-6"
                />
                {t("form.publication")}
              </span>
            }
            className={card}
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Controller
                  name="is_verified"
                  control={control}
                  render={({ field }) => (
                    <Switch
                      label={t("verified")}
                      checked={field.value}
                      disabled
                    />
                  )}
                />
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  {t("form.verifiedHelp")}
                </p>
                <p role="alert" className={errorClass}>
                  {errors.is_verified?.message}
                </p>
              </div>
              <div>
                <Controller
                  name="is_active"
                  control={control}
                  render={({ field }) => (
                    <Switch
                      label={t("active")}
                      checked={field.value}
                      disabled
                    />
                  )}
                />
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  {t(
                    values.is_verified ? "form.activeHelp" : "form.verifyFirst",
                  )}
                </p>
                <p role="alert" className={errorClass}>
                  {errors.is_active?.message}
                </p>
              </div>
            </div>
            <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">
              {t("form.publicationHelp")} {t("form.reverification")}
            </p>
          </ComponentCard>
        </div>
        <aside className="min-w-0 xl:sticky xl:top-24">
          <RecommendationSummary
            control={control}
            getValues={getValues}
            configuration={configuration}
            crop={crop}
          />
        </aside>
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <button
          type="button"
          onClick={() => {
            if (!saving.current && !leaving)
              router.push("/admin/fertilizer-recommendations");
          }}
          disabled={busy}
          className="h-10 rounded-lg border border-gray-300 bg-white px-5 text-sm font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          {t("cancel")}
        </button>
        <button
          type="submit"
          disabled={busy || !canManage}
          className="bg-brand-500 hover:bg-brand-600 inline-flex h-10 items-center gap-2 rounded-lg px-5 text-sm font-semibold text-white disabled:opacity-50"
        >
          <CheckLineIcon aria-hidden="true" className="size-5" />
          {t(busy ? "form.saving" : "form.save")}
        </button>
      </div>
    </form>
  );
}
