import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import ComponentCard from "@/components/admin/common/ComponentCard";
import Badge from "@/components/admin/ui/badge/Badge";
import { PencilIcon } from "@/icons";
import type {
  FertilizerRecommendation,
  NamedRecord,
  RecommendationNutrient,
} from "@/types/admin/fertilizerRecommendation";
import LevelLabel from "./LevelLabel";

const cardClass =
  "shadow-theme-xs rounded-xl [&_h3]:text-lg [&_h3]:font-semibold";
const LIST = "/admin/fertilizer-recommendations";

function Facts({ items }: { items: [string, string][] }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
          <dd className="mt-0.5 text-sm font-semibold break-words text-gray-900 dark:text-gray-100">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** One nutrient, read only: General, each level's quantity or "Uses General", and stale rows. */
function NutrientDetails({ nutrient }: { nutrient: RecommendationNutrient }) {
  const t = useTranslations("fertilizerRecommendations");
  const unit = `${nutrient.unit_label}/${nutrient.area_unit_label}`;
  const standard = nutrient.soil_test.standard;
  return (
    <article className="rounded-xl border border-gray-200 p-5 dark:border-gray-700">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-semibold text-gray-900 dark:text-white">
          {nutrient.label}
        </h4>
        <Badge
          size="sm"
          color={nutrient.coverage.general_plus ? "success" : "light"}
        >
          {nutrient.coverage.label}
        </Badge>
      </div>
      <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">
        {t("form.general")}:{" "}
        <span className="font-semibold text-gray-900 dark:text-white">
          {nutrient.general_quantity === null
            ? t("none")
            : `${nutrient.general_quantity} ${unit}`}
        </span>
      </p>
      {nutrient.soil_test.available && standard ? (
        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800/40">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {[
              standard.parameter_label,
              standard.method_label,
              standard.unit_label,
              t("form.allIndia"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <ul className="mt-3 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
            {nutrient.levels.map((level) => (
              <li key={level.status_code}>
                <LevelLabel level={level} />
                <p className="mt-0.5 text-gray-900 dark:text-gray-100">
                  {level.quantity === null
                    ? t("view.usesGeneral")
                    : `${level.quantity} ${unit}`}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300 mt-4 rounded-lg p-3 text-sm">
          {nutrient.soil_test.reason ?? t("form.noLevels")}
        </p>
      )}
      {nutrient.saved_levels
        .filter((level) => level.stale)
        .map((level) => (
          <p
            key={level.status_code}
            className="bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300 mt-3 rounded-lg px-4 py-2.5 text-sm"
          >
            {t("view.stale", {
              level: level.label,
              quantity: level.quantity ?? "",
              unit,
            })}
          </p>
        ))}
    </article>
  );
}

export default function RecommendationDetails({
  recommendation,
}: {
  recommendation: FertilizerRecommendation;
}) {
  const t = useTranslations("fertilizerRecommendations");
  const names = (scope: string, list: NamedRecord[], all: string) =>
    scope === "all"
      ? all
      : list.map((item) => item.name ?? `#${item.id}`).join(", ");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-end gap-3">
        <Link
          href={LIST}
          className="inline-flex h-10 items-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          {t("back")}
        </Link>
        <Link
          href={`${LIST}/${recommendation.id}/edit`}
          className="bg-brand-500 hover:bg-brand-600 inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white"
        >
          <PencilIcon aria-hidden="true" className="size-4" />
          {t("actions.edit")}
        </Link>
      </div>
      <ComponentCard title={t("form.basics")} className={cardClass}>
        <Facts
          items={[
            [
              t("form.crop"),
              recommendation.crop.name ?? `#${recommendation.crop.id}`,
            ],
            [
              t("form.irrigation"),
              recommendation.irrigation_condition?.label ??
                t("form.anyIrrigation"),
            ],
          ]}
        />
      </ComponentCard>
      <ComponentCard title={t("form.applicability")} className={cardClass}>
        <Facts
          items={[
            [
              t("form.variety.title"),
              names(
                recommendation.variety_scope,
                recommendation.varieties,
                t("form.variety.all"),
              ),
            ],
            [
              t("form.season.title"),
              names(
                recommendation.season_scope,
                recommendation.seasons,
                t("form.season.all"),
              ),
            ],
            [
              t("form.region.title"),
              names(
                recommendation.region_scope,
                recommendation.regions,
                t("form.region.all"),
              ),
            ],
            [
              t("form.source"),
              recommendation.knowledge_source?.title ?? t("form.noSource"),
            ],
          ]}
        />
      </ComponentCard>
      <ComponentCard title={t("form.nutrients")} className={cardClass}>
        {recommendation.nutrients.map((nutrient) => (
          <NutrientDetails key={nutrient.nutrient_code} nutrient={nutrient} />
        ))}
        {!recommendation.nutrients.length && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t("form.noNutrients")}
          </p>
        )}
      </ComponentCard>
      <ComponentCard title={t("publication.title")} className={cardClass}>
        <div className="flex flex-wrap gap-2">
          <Badge color={recommendation.is_verified ? "success" : "warning"}>
            {t(recommendation.is_verified ? "verified" : "unverified")}
          </Badge>
          <Badge color={recommendation.is_active ? "primary" : "light"}>
            {t(recommendation.is_active ? "active" : "inactive")}
          </Badge>
        </div>
      </ComponentCard>
    </div>
  );
}
