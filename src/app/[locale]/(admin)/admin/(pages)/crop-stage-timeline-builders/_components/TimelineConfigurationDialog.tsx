"use client";

import { useState, type ChangeEvent, type ComponentProps } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import FilterSelect from "@/components/admin/common/FilterSelect";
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

function ConfigurationScope({
  common,
  ...props
}: ComponentProps<typeof ScopeCards> & { common: boolean }) {
  if (!common) return <ScopeCards {...props} />;

  const { name, legend, value, labels, onChange } = props;
  return (
    <FilterSelect
      id={name}
      name={name}
      label={legend}
      value={value}
      onChange={(event: ChangeEvent<HTMLSelectElement>) =>
        onChange(event.target.value === "all" ? "all" : "specific")
      }
    >
      <option value="all">{labels.all[0]}</option>
      <option value="specific">{labels.specific[0]}</option>
    </FilterSelect>
  );
}

export default function TimelineConfigurationDialog({
  cropId,
  value,
  labels,
  common,
  commonValues,
  savedDistricts,
  onSave,
  onClose,
}: {
  cropId: number;
  value: StageTimelineConfiguration;
  labels: TimelineLabels;
  common: boolean;
  commonValues: StageTimelineConfiguration;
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

  return (
    <BuilderDialog
      title={t(common ? "commonConfiguration" : "recordConfiguration")}
      description={t(common ? "commonHelp" : "recordHelp")}
      onClose={onClose}
      onSubmit={handleSubmit((values) =>
        onSave(configuration(values), options),
      )}
      submitLabel={t("applyConfiguration")}
      extraActions={
        !common && (
          <button
            type="button"
            className={buttonClass}
            onClick={() =>
              reset(configuration(commonValues), { keepDefaultValues: true })
            }
          >
            {t("useCommon")}
          </button>
        )
      }
      dirty={isDirty}
      wide
    >
      <div className="space-y-4">
        <Controller
          name="variety_scope"
          control={control}
          render={({ field }) => (
            <ConfigurationScope
              common={common}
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
          name="season_scope"
          control={control}
          render={({ field }) => (
            <ConfigurationScope
              common={common}
              name="stage-builder-season-scope"
              legend={stage("fields.seasonApplicability")}
              value={field.value}
              labels={{
                all: [stage("applicability.allSeasons"), t("allSeasonsHelp")],
                specific: [
                  stage("applicability.specificSeasons"),
                  stage("applicability.specificSeasonsHelp"),
                ],
              }}
              onChange={(scope) => {
                field.onChange(scope);
                if (scope === "all") {
                  setValue("season_ids", [], { shouldDirty: true });
                  clearErrors("season_ids");
                }
              }}
            />
          )}
        />
        {seasonScope === "specific" && (
          <Controller
            name="season_ids"
            control={control}
            rules={{
              validate: (ids) =>
                getValues("season_scope") === "all" ||
                ids.length > 0 ||
                stage("validation.seasons"),
            }}
            render={({ field }) => (
              <CropActivityTemplateMultiSelect
                kind="season"
                id="stage-builder-seasons"
                label={stage("fields.seasons")}
                placeholder={stage("placeholders.seasons")}
                value={field.value}
                onChange={field.onChange}
                onSelectionChange={(selected) => remember("seasons", selected)}
                initialSelected={labels.seasons}
                inputRef={field.ref}
                onBlur={field.onBlur}
                required
                error={errors.season_ids?.message}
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
