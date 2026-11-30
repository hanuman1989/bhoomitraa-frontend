"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LeafIcon, LocationPinIcon } from "@/icons";
import type { CropDetailsSmartAction } from "@/types/account/cropTimeline";

interface Fact {
  label: string;
  value: string;
  highlight?: boolean;
}

function FactCard({
  title,
  icon,
  facts,
  className = "",
}: {
  title: string;
  icon?: ReactNode;
  facts: Fact[];
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-700 dark:bg-gray-900 ${className}`}
    >
      <h4 className="flex items-center gap-2 text-sm font-bold text-gray-950 dark:text-white">
        {icon}
        {title}
      </h4>
      <dl className="mt-1 divide-y divide-gray-100 dark:divide-gray-800">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="flex items-baseline justify-between gap-4 py-2"
          >
            <dt className="text-theme-sm shrink-0 text-gray-500 dark:text-gray-400">
              {fact.label}
            </dt>
            <dd
              className={`text-theme-sm text-end font-semibold ${fact.highlight ? "text-success-700 dark:text-success-300" : "text-gray-950 dark:text-white"}`}
            >
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * Farm & location and Crop & variety side by side from `sm`. Phones show one
 * Farm & crop list, which also carries the crop duration from the date tiles.
 */
export default function CropDetailsFacts({
  crop,
  variety,
  season,
  farm,
  durationLabel,
}: Pick<CropDetailsSmartAction, "crop" | "variety" | "season" | "farm"> & {
  durationLabel: string | null;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.cropDetails");
  const tc = useTranslations("farmerCrops");
  const show = (value: string | null | undefined) => value ?? tc("unavailable");
  const farmFact: Fact = { label: tc("farm"), value: show(farm.name) };
  const area: Fact = { label: t("area"), value: show(farm.area_label) };
  const location: Fact = {
    label: t("location"),
    value: show(farm.location_label),
  };
  const seasonFact: Fact = {
    label: tc("season"),
    value:
      season?.name && season.month_range_label
        ? t("seasonWithMonths", {
            season: season.name,
            months: season.month_range_label,
          })
        : show(season?.name),
  };
  const duration: Fact = {
    label: t("duration"),
    value: show(durationLabel),
    highlight: durationLabel !== null,
  };
  const iconClass = "text-success-700 dark:text-success-300 size-4";
  return (
    <>
      <div className="hidden gap-3 sm:grid sm:grid-cols-2">
        <FactCard
          title={t("farmLocation")}
          icon={<LocationPinIcon aria-hidden="true" className={iconClass} />}
          facts={[farmFact, area, location]}
        />
        <FactCard
          title={t("cropVariety")}
          icon={<LeafIcon aria-hidden="true" className={iconClass} />}
          facts={[
            { label: tc("crop"), value: show(crop.name) },
            { label: tc("variety"), value: show(variety?.name) },
            seasonFact,
          ]}
        />
      </div>
      <FactCard
        className="sm:hidden"
        title={t("farmAndCrop")}
        facts={[farmFact, area, location, duration, seasonFact]}
      />
    </>
  );
}
