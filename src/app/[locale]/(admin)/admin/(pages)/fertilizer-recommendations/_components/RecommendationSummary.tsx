"use client";

import type { ReactNode } from "react";
import { useWatch, type Control, type UseFormGetValues } from "react-hook-form";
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
  NutrientGroup,
} from "@/types/admin/fertilizerRecommendation";
import type { TimelineOption } from "@/types/admin/cropStageTimeline";
import LevelCoverageList, { type LevelCoverageItem } from "./LevelCoverageList";
import { levelCoverage, soilTestFor } from "./nutrientLevels";

export default function RecommendationSummary({
  control,
  getValues,
  configuration,
  groups = [],
  crop,
}: {
  control: Control<FertilizerRecommendationFormValues>;
  getValues: UseFormGetValues<FertilizerRecommendationFormValues>;
  configuration: FertilizerRecommendationConfiguration;
  groups?: NutrientGroup[];
  crop: TimelineOption | null;
}) {
  const t = useTranslations("fertilizerRecommendations");
  useWatch({ control });
  const values = getValues();
  // Only quantities that would save: a supported nutrient, a valid unit pair
  // and, for a level, one of the nutrient's current levels.
  const counts: LevelCoverageItem[] = [];
  for (const row of values.nutrients) {
    if (
      !configuration.nutrient_codes.some(
        (option) => option.value === row.nutrient_code,
      ) ||
      !configuration.unit_codes.some(
        (option) => option.value === row.unit_code,
      ) ||
      !configuration.area_unit_codes.some(
        (option) => option.value === row.area_unit_code,
      )
    )
      continue;
    counts.push({
      nutrientCode: row.nutrient_code,
      ...levelCoverage(
        row.quantities,
        soilTestFor(configuration, groups, row.nutrient_code),
      ),
    });
  }
  const hasGeneral = counts.some((item) => item.general),
    hasSoil = counts.some((item) => item.filled > 0);
  const filled = counts.filter((item) => item.general || item.filled > 0);
  const rows: { label: string; value: ReactNode; icon: typeof LeafIcon }[] = [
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
      value: (
        <>
          {t(
            hasGeneral && hasSoil
              ? "coverage.both"
              : hasGeneral
                ? "coverage.generalOnly"
                : hasSoil
                  ? "coverage.soilOnly"
                  : "coverage.none",
          )}
          <LevelCoverageList items={filled} />
        </>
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
