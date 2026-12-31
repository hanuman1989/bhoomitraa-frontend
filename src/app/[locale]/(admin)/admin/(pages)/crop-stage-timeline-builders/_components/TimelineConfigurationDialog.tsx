"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import RegionScopeSelector, {
  validDistrictSelection,
} from "@/components/admin/common/RegionScopeSelector";
import type { TemplateSelectionOption } from "@/types/admin/cropActivityTemplate";
import type { StageTimelineConfiguration } from "@/types/admin/cropStageTimeline";
import { ScopeCards } from "../../crop-activity-timeline-builders/_components/ApplicabilityFields";
import BuilderDialog, {
  buttonClass,
} from "../../crop-activity-timeline-builders/_components/BuilderDialog";
import CropActivityTemplateMultiSelect from "../../crop-activity-templates/_components/CropActivityTemplateMultiSelect";
import { configuration } from "./timelineRecords";
import type { TimelineLabels } from "./TimelineConfigurationSummary";

type Selections = Pick<TimelineLabels, "varieties" | "seasons" | "sources">;

export default function TimelineConfigurationDialog({
  cropId,
  value,
  labels,
  common,
  cropSeasons,
  commonValues,
  savedDistricts,
  onSave,
  onClose,
}: {
  cropId: number;
  value: StageTimelineConfiguration;
  labels: TimelineLabels;
  common: boolean;
  cropSeasons: TemplateSelectionOption[];
  commonValues: StageTimelineConfiguration | null;
  savedDistricts: number[];
  onSave: (value: StageTimelineConfiguration, options: Selections) => void;
  onClose: () => void;
}) {
  const t = useTranslations("stageTimelineBuilder");
  const stage = useTranslations("stageTimelines");
  const shared = useTranslations("timelineBuilder");
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    clearErrors,
    reset,
    formState: { errors, isDirty },
  } = useForm<StageTimelineConfiguration>({
    defaultValues: configuration(value),
  });
  const varietyScope = useWatch({ control, name: "variety_scope" });
  const seasonScope = useWatch({ control, name: "season_scope" });
  const regionScope = useWatch({ control, name: "region_scope" });
  const eligibleSeasonIds = new Set(cropSeasons.map(({ id }) => id));
  const legacyAllSeasons = !common && value.season_scope === "all";
  const showingProposedSeasons = legacyAllSeasons && seasonScope === "all";
  const seasonLabels = common
    ? cropSeasons
    : [
        ...cropSeasons,
        ...value.season_ids
          .filter((id) => !eligibleSeasonIds.has(id))
          .map((id) => ({
            id,
            label: t("unavailableSeason", {
              name:
                labels.seasons.find((season) => season.id === id)?.label ??
                stage("recordId", { id }),
            }),
          })),
      ];
  const [options, setOptions] = useState<Selections>({
    varieties: [],
    seasons: [],
    sources: [],
  });
  const states = labels.states
    .map((state) => ({
      ...state,
      districts: state.districts.filter(
        (district) =>
          district.is_active || savedDistricts.includes(district.id),
      ),
    }))
    .filter((state) => state.districts.length);
  const regionRegister = register("region_scope", {
    onChange: (event) => {
      if (event.target.value === "all") {
        setValue("region_ids", [], { shouldDirty: true });
        clearErrors("region_ids");
      }
    },
  });

  function remember(
    kind: keyof Selections,
    selected: TemplateSelectionOption[],
  ) {
    setOptions((previous) => ({ ...previous, [kind]: selected }));
  }

  function validateSeasons(ids: number[]) {
    if (!common) {
      if (getValues("season_scope") === "all") return true;
      // Existing selections can be retained when applying changes to other fields.
      if (
        value.season_scope === "specific" &&
        ids.length > 0 &&
        ids.length === value.season_ids.length &&
        value.season_ids.every((id) => ids.includes(id))
      )
        return true;
    }
    const valid =
      ids.some((id) => eligibleSeasonIds.has(id)) &&
      ids.every(
        (id) =>
          eligibleSeasonIds.has(id) ||
          (!common && value.season_ids.includes(id)),
      );
    return valid || t(cropSeasons.length ? "selectSeason" : "noCropSeasons");
  }

  return (
    <BuilderDialog
      title={t(common ? "commonConfiguration" : "recordConfiguration")}
      description={t(common ? "commonHelp" : "recordHelp")}
      onClose={onClose}
      onSubmit={handleSubmit((values) =>
        onSave(
          configuration(
            common ? { ...values, season_scope: "specific" } : values,
          ),
          options,
        ),
      )}
      submitLabel={t("applyConfiguration")}
      extraActions={
        !common && (
          <button
            type="button"
            className={buttonClass}
            disabled={!commonValues}
            onClick={() => {
              if (commonValues)
                reset(configuration(commonValues), { keepDefaultValues: true });
            }}
          >
            {t("useCommon")}
          </button>
        )
      }
      dirty={isDirty}
      wide
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Controller
            name="season_ids"
            control={control}
            rules={{
              validate: validateSeasons,
            }}
            render={({ field }) => (
              <CropActivityTemplateMultiSelect
                kind="season"
                id="stage-builder-seasons"
                label={stage("fields.seasons")}
                placeholder={stage("placeholders.seasons")}
                value={
                  showingProposedSeasons ? [...eligibleSeasonIds] : field.value
                }
                onChange={(ids) =>
                  setValue("season_ids", ids, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
                onSelectionChange={
                  common
                    ? (selected) => remember("seasons", selected)
                    : undefined
                }
                initialSelected={seasonLabels}
                localOptions={cropSeasons}
                inputRef={field.ref}
                onBlur={field.onBlur}
                required
                disabled={!cropSeasons.length || showingProposedSeasons}
                error={
                  !cropSeasons.length
                    ? t("noCropSeasons")
                    : errors.season_ids?.message
                }
              />
            )}
          />
          {legacyAllSeasons && (
            <div className="bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300 space-y-2 rounded-lg p-3 text-sm">
              <p id="stage-builder-legacy-seasons">{t("legacyAllSeasons")}</p>
              <label className="flex items-start gap-2 font-medium">
                <input
                  type="checkbox"
                  aria-describedby="stage-builder-legacy-seasons"
                  checked={!showingProposedSeasons}
                  disabled={!cropSeasons.length}
                  onChange={(event) => {
                    const restrict = event.target.checked;
                    setValue("season_scope", restrict ? "specific" : "all", {
                      shouldDirty: true,
                    });
                    setValue(
                      "season_ids",
                      restrict ? [...eligibleSeasonIds] : [],
                      { shouldDirty: true },
                    );
                    clearErrors("season_ids");
                  }}
                  className="accent-brand-600 mt-0.5 size-4 shrink-0"
                />
                {t("restrictLegacySeasons")}
              </label>
            </div>
          )}
        </div>
        <Controller
          name="variety_scope"
          control={control}
          render={({ field }) => (
            <ScopeCards
              name="stage-builder-variety-scope"
              legend={stage("fields.varietyApplicability")}
              value={field.value}
              labels={{
                all: [
                  stage("applicability.allVarieties"),
                  t("allVarietiesHelp"),
                ],
                specific: [
                  stage("applicability.specificVarieties"),
                  stage("applicability.specificVarietiesHelp"),
                ],
              }}
              onChange={(scope) => {
                field.onChange(scope);
                if (scope === "all") {
                  setValue("crop_variety_ids", [], { shouldDirty: true });
                  clearErrors("crop_variety_ids");
                }
              }}
            />
          )}
        />
        {varietyScope === "specific" && (
          <Controller
            name="crop_variety_ids"
            control={control}
            rules={{
              validate: (ids) =>
                getValues("variety_scope") === "all" ||
                ids.length > 0 ||
                stage("validation.varieties"),
            }}
            render={({ field }) => (
              <CropActivityTemplateMultiSelect
                kind="variety"
                id="stage-builder-varieties"
                label={stage("fields.varieties")}
                placeholder={stage("placeholders.varieties")}
                cropId={cropId}
                value={field.value}
                onChange={field.onChange}
                onSelectionChange={(selected) =>
                  remember("varieties", selected)
                }
                initialSelected={labels.varieties}
                inputRef={field.ref}
                onBlur={field.onBlur}
                required
                error={errors.crop_variety_ids?.message}
              />
            )}
          />
        )}
        <Controller
          name="region_ids"
          control={control}
          rules={{
            validate: (ids) =>
              getValues("region_scope") === "all" ||
              validDistrictSelection(ids, states, savedDistricts) ||
              stage("validation.districts"),
          }}
          render={({ field }) => (
            <RegionScopeSelector
              scope={regionScope}
              scopeInput={regionRegister}
              states={states}
              selectedIds={field.value}
              onChange={field.onChange}
              districtRef={field.ref}
              busy={false}
              districtError={errors.region_ids?.message}
            />
          )}
        />
        <Controller
          name="knowledge_source_ids"
          control={control}
          render={({ field }) => (
            <CropActivityTemplateMultiSelect
              kind="source"
              id="stage-builder-sources"
              eligible={common}
              label={stage("fields.knowledgeSources")}
              placeholder={stage("placeholders.knowledgeSources")}
              value={field.value}
              onChange={field.onChange}
              onSelectionChange={(selected) => remember("sources", selected)}
              initialSelected={labels.sources}
              inputRef={field.ref}
              onBlur={field.onBlur}
            />
          )}
        />
      </div>
    </BuilderDialog>
  );
}
