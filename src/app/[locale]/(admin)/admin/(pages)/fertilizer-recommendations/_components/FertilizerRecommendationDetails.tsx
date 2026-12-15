import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ImagePreview from "@/components/common/ImagePreview";
import Badge from "@/components/admin/ui/badge/Badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/admin/ui/table";
import type { FertilizerRecommendation } from "@/types/admin/fertilizerRecommendation";
import LevelCoverageList from "./LevelCoverageList";

export default function FertilizerRecommendationDetails({
  recommendation,
}: {
  recommendation: FertilizerRecommendation;
}) {
  const t = useTranslations("fertilizerRecommendations");
  const cell = "px-3 py-3 text-start text-sm text-gray-700 dark:text-gray-300";
  // Saved levels per nutrient; stale rows are not current levels.
  const levelCounts = recommendation.nutrient_groups.map((group) => ({
    nutrientCode: group.nutrient_code,
    filled: group.soil_test_rows.filter((row) => !row.stale).length,
    total: group.levels.length,
    general: group.general !== null,
  }));
  const sections = [
    {
      label: t("columns.varieties"),
      scope: recommendation.variety_scope,
      items: recommendation.varieties,
      all: t("allVarieties"),
    },
    {
      label: t("columns.seasons"),
      scope: recommendation.season_scope,
      items: recommendation.seasons,
      all: t("allSeasons"),
    },
    {
      label: t("columns.regions"),
      scope: recommendation.region_scope,
      items: recommendation.regions,
      all: t("allRegions"),
    },
  ];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <ImagePreview
          src={recommendation.crop_image_url}
          alt={recommendation.crop_name ?? t("fields.crop_id")}
          width={64}
          height={64}
          className="size-16 rounded-lg object-cover"
        />
        <div>
          <p className="text-xl font-semibold text-gray-900 dark:text-white">
            {recommendation.crop_name ??
              t("cropId", { id: recommendation.crop_id })}
          </p>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            {recommendation.irrigation_condition_label}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge color="primary">
              {t(
                recommendation.has_general && recommendation.has_soil_test_based
                  ? "coverage.both"
                  : recommendation.has_general
                    ? "coverage.generalOnly"
                    : recommendation.has_soil_test_based
                      ? "coverage.soilOnly"
                      : "coverage.none",
              )}
            </Badge>
            <Badge color={recommendation.is_verified ? "success" : "warning"}>
              {t(recommendation.is_verified ? "verified" : "pending")}
            </Badge>
            <Badge color={recommendation.is_active ? "success" : "light"}>
              {t(recommendation.is_active ? "active" : "inactive")}
            </Badge>
          </div>
          <LevelCoverageList items={levelCounts} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {sections.map((section) => (
          <div
            key={section.label}
            className="rounded-lg border border-gray-200 p-4 dark:border-gray-700"
          >
            <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-gray-200">
              {section.label}
            </h3>
            {section.scope === "all" ? (
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {section.all}
              </p>
            ) : (
              <ul className="custom-scrollbar max-h-48 space-y-2 overflow-y-auto text-sm text-gray-600 dark:text-gray-400">
                {section.items.map((item) => (
                  <li key={item.id}>
                    {item.name ?? t("notAvailable")}
                    {!item.is_active && (
                      <span className="text-warning-700 dark:text-warning-400 ms-1">
                        {t("historicalInactive")}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <ComponentCard title={t("form.nutrientTargets")}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-gray-50 dark:bg-gray-800">
              <TableRow>
                {[
                  "nutrient",
                  "soilStatus",
                  "standard",
                  "quantity",
                  "unit",
                  "areaUnit",
                ].map((key) => (
                  <TableCell
                    key={key}
                    isHeader
                    scope="col"
                    className="px-3 py-3 text-start text-xs font-semibold text-gray-700 dark:text-gray-300"
                  >
                    {t(`nutrients.${key}`)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
              {recommendation.nutrients.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className={cell}>{row.nutrient_label}</TableCell>
                  <TableCell className={cell}>
                    {row.soil_status_label}
                  </TableCell>
                  <TableCell className={cell}>
                    {row.soil_test_standard_label ?? t("notAvailable")}
                    {row.soil_test_standard_code !== null &&
                      !row.soil_test_standard_available && (
                        <p className="text-warning-700 dark:text-warning-400 mt-1 text-xs">
                          {t("nutrients.standardUnavailable")}
                        </p>
                      )}
                  </TableCell>
                  <TableCell className={cell}>
                    {row.recommended_quantity}
                  </TableCell>
                  <TableCell className={cell}>{row.unit_label}</TableCell>
                  <TableCell className={cell}>{row.area_unit_label}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ComponentCard>
    </div>
  );
}
