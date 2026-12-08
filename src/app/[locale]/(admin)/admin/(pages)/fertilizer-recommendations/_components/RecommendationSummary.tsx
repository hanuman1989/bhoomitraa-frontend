"use client";

import { useWatch, type Control, type UseFormGetValues } from "react-hook-form";
import { compatibleStandards } from "./NutrientRecommendations";
import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import {
  LeafIcon,
  SproutIcon,
  CalenderIcon,
  LocationPinIcon,
  MapLayersIcon,
  DropletsIcon,
  InfoIcon,
  ClipboardListIcon,
} from "@/icons";
import type {
  FertilizerRecommendationConfiguration,
  FertilizerRecommendationFormValues,
} from "@/types/admin/fertilizerRecommendation";
import type { TimelineOption } from "@/types/admin/cropStageTimeline";

export default function RecommendationSummary({
  control,
  getValues,
  configuration,
  crop,
}: {
  control: Control<FertilizerRecommendationFormValues>;
  getValues: UseFormGetValues<FertilizerRecommendationFormValues>;
  configuration: FertilizerRecommendationConfiguration;
  crop: TimelineOption | null;
}) {
  const t = useTranslations("fertilizerRecommendations");
  useWatch({ control });
  const values = getValues();
  let hasGeneral = false,
    hasSoil = false;
  for (const row of values.nutrients) {
    if (
      !configuration.nutrient_codes.some(
        (option) => option.value === row.nutrient_code,
      )
    )
      continue;
    const standard = compatibleStandards(
      configuration,
      values,
      row.nutrient_code,
    ).find((option) => option.code === row.soil_test_standard_code);
    for (const [status, quantity] of Object.entries(row.quantities)) {
      const units = row.status_units?.[status] ?? row;
      if (
        !/^\d+(?:\.\d{1,4})?$/.test(quantity) ||
        Number(quantity) > 9999999999.9999 ||
        !configuration.unit_codes.some(
          (option) => option.value === units.unit_code,
        ) ||
        !configuration.area_unit_codes.some(
          (option) => option.value === units.area_unit_code,
        )
      )
        continue;
      if (status === "general") hasGeneral = true;
      else if (
        standard?.soil_statuses.some((option) => option.value === status) &&
        standard.unit_codes.includes(units.unit_code) &&
        standard.area_unit_codes.includes(units.area_unit_code)
      )
        hasSoil = true;
    }
  }
  const rows = [
    {
      label: t("fields.crop_id"),
      value: crop?.label ?? t("form.selectCrop"),
      icon: LeafIcon,
    },
    {
      label: t("summary.varietyScope"),
      value: t(
        values.variety_scope === "all" ? "allVarieties" : "summary.varieties",
        { count: values.crop_variety_ids?.length ?? 0 },
      ),
      icon: SproutIcon,
    },
    {
      label: t("summary.seasonScope"),
      value: t(
        values.season_scope === "all" ? "allSeasons" : "summary.seasons",
        { count: values.season_ids?.length ?? 0 },
      ),
      icon: CalenderIcon,
    },
    {
      label: t("fields.region_scope"),
      value: t(
        values.region_scope === "all" ? "allRegions" : "summary.regions",
        { count: values.region_ids?.length ?? 0 },
      ),
      icon: LocationPinIcon,
    },
    {
      label: t("fields.coverage"),
      value: t(
        hasGeneral && hasSoil
          ? "coverage.both"
          : hasGeneral
            ? "coverage.generalOnly"
            : hasSoil
              ? "coverage.soilOnly"
              : "coverage.none",
      ),
      icon: MapLayersIcon,
    },
    {
      label: t("fields.irrigation_condition"),
      value:
        configuration.irrigation_conditions.find(
          (option) => option.value === values.irrigation_condition,
        )?.label ?? t("notRestricted"),
      icon: DropletsIcon,
    },
  ];
  return (
    <ComponentCard
      title={
        <span className="flex items-center gap-2">
          <ClipboardListIcon
            aria-hidden="true"
            className="text-brand-500 size-5"
          />
          {t("summary.title")}
        </span>
      }
      className="shadow-theme-xs rounded-xl"
    >
      <dl className="divide-y divide-gray-100 dark:divide-gray-800">
        {rows.map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex items-start gap-3 py-3 first:pt-0">
            <span className="bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400 flex size-9 shrink-0 items-center justify-center rounded-lg">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <dt className="text-xs text-gray-500 dark:text-gray-400">
                {label}
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
                {value}
              </dd>
            </div>
          </div>
        ))}
      </dl>
      <p className="bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300 flex gap-2 rounded-lg p-3 text-xs leading-5">
        <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t("summary.help")}
      </p>
      <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">
        {t("summary.coverageHelp")}
      </p>
    </ComponentCard>
  );
}
