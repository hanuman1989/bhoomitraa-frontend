import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import { ClipboardListIcon, InfoIcon } from "@/icons";
import type {
  FertilizerRecommendationFormValues,
  FertilizerRecommendationOptions,
  NamedRecord,
} from "@/types/admin/fertilizerRecommendation";
import CoverageBadge from "./CoverageBadge";
import { coverageOf, unitSuffix } from "./recommendationForm";

/** What the form says so far, and each nutrient's coverage. */
export default function RecommendationSummary({
  values,
  options,
  crops,
  varieties,
  seasons,
  states,
}: {
  values: FertilizerRecommendationFormValues;
  options: FertilizerRecommendationOptions;
  crops: NamedRecord[];
  varieties: NamedRecord[];
  seasons: NamedRecord[];
  states: NamedRecord[];
}) {
  const t = useTranslations("fertilizerRecommendations.summary");
  const names = (list: NamedRecord[], ids: number[]) =>
    list
      .filter((item) => ids.includes(item.id))
      .map((item) => item.name ?? `#${item.id}`)
      .join(", ") || t("nonePicked");
  const scope = (
    value: string,
    list: NamedRecord[],
    ids: number[],
    all: string,
  ) => (value === "all" ? all : names(list, ids));
  const details: [string, string][] = [
    [
      t("crop"),
      crops.find((crop) => String(crop.id) === values.crop_id)?.name ??
        t("notChosen"),
    ],
    [
      t("varieties"),
      scope(
        values.variety_scope,
        varieties,
        values.crop_variety_ids,
        t("allVarieties"),
      ),
    ],
    [
      t("seasons"),
      scope(values.season_scope, seasons, values.season_ids, t("allSeasons")),
    ],
    [
      t("regions"),
      scope(values.region_scope, states, values.region_ids, t("allIndia")),
    ],
    [
      t("irrigation"),
      options.irrigation_conditions.find(
        (condition) => condition.code === values.irrigation_condition,
      )?.label ?? t("anyIrrigation"),
    ],
    [
      t("source"),
      options.knowledge_sources.find(
        (source) => String(source.id) === values.knowledge_source_id,
      )?.title ?? t("noSource"),
    ],
  ];

  return (
    <ComponentCard
      title={
        <span className="flex items-center gap-2">
          <ClipboardListIcon
            aria-hidden="true"
            className="text-brand-500 size-5"
          />
          {t("title")}
        </span>
      }
      className="shadow-theme-xs rounded-xl [&_h3]:text-lg [&_h3]:font-semibold"
    >
      <dl className="divide-y divide-gray-100 dark:divide-gray-800">
        {details.map(([label, value]) => (
          <div key={label} className="py-2.5 first:pt-0">
            <dt className="text-xs text-gray-500 dark:text-gray-400">
              {label}
            </dt>
            <dd className="mt-0.5 text-sm font-semibold break-words text-gray-900 dark:text-gray-100">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
          {t("coverage")}{" "}
          <span className="font-normal text-gray-500 dark:text-gray-400">
            ({unitSuffix(options)})
          </span>
        </h4>
        <ul className="mt-2 space-y-2">
          {values.nutrients.map((nutrient) => {
            const option = options.nutrients.find(
              (item) => item.code === nutrient.nutrient_code,
            );
            return (
              <li
                key={nutrient.nutrient_code}
                className="flex items-center justify-between gap-2 text-sm text-gray-700 dark:text-gray-300"
              >
                <span>{option?.label ?? nutrient.nutrient_code}</span>
                <CoverageBadge coverage={coverageOf(nutrient, option)} />
              </li>
            );
          })}
          {!values.nutrients.length && (
            <li className="text-sm text-gray-500 dark:text-gray-400">
              {t("noNutrients")}
            </li>
          )}
        </ul>
      </div>
      <p className="bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300 flex gap-2 rounded-lg p-3 text-xs leading-5">
        <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t("help")}
      </p>
    </ComponentCard>
  );
}
