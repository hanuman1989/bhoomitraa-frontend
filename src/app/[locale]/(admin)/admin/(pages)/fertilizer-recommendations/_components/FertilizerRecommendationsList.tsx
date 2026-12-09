import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Badge from "@/components/admin/ui/badge/Badge";
import ImagePreview from "@/components/common/ImagePreview";
import UrlPagination from "@/components/admin/common/UrlPagination";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/admin/ui/table";
import type {
  FertilizerRecommendationsResponse,
  FertilizerRecommendationConfiguration,
} from "@/types/admin/fertilizerRecommendation";
import FertilizerRecommendationRowActions from "./FertilizerRecommendationRowActions";
import RecommendationApplicability from "./RecommendationApplicability";

export default function FertilizerRecommendationsList({
  result,
  filtered,
  configuration,
}: {
  result: FertilizerRecommendationsResponse;
  filtered: boolean;
  configuration: FertilizerRecommendationConfiguration;
}) {
  const t = useTranslations("fertilizerRecommendations");
  const cell = "px-4 py-4 text-start text-sm text-gray-700 dark:text-gray-300";
  return (
    <section
      aria-label={t("title")}
      className="shadow-theme-xs overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="overflow-x-auto">
        <Table>
          <caption className="sr-only">{t("description")}</caption>
          <TableHeader className="border-b border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-gray-800/40">
            <TableRow>
              {[
                "crop",
                "varieties",
                "seasons",
                "regions",
                "coverage",
                "irrigation",
                "nutrients",
                "verification",
                "status",
                "actions",
              ].map((key) => (
                <TableCell
                  key={key}
                  isHeader
                  scope="col"
                  className="px-4 py-3 text-start text-sm font-semibold whitespace-nowrap text-gray-800 dark:text-gray-200"
                >
                  {t(`columns.${key}`)}
                </TableCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {result.data.map((recommendation) => (
              <TableRow
                key={recommendation.id}
                className="hover:bg-gray-50/70 dark:hover:bg-white/3"
              >
                <TableCell className={cell}>
                  <div className="flex min-w-36 items-center gap-3">
                    <ImagePreview
                      src={recommendation.crop_image_url}
                      alt={recommendation.crop_name ?? t("fields.crop_id")}
                      width={48}
                      height={48}
                      className="size-12 shrink-0 rounded-lg object-cover"
                    />
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {recommendation.crop_name ??
                        t("cropId", { id: recommendation.crop_id })}
                    </span>
                  </div>
                </TableCell>
                <TableCell className={cell}>
                  <RecommendationApplicability
                    scope={recommendation.variety_scope}
                    items={recommendation.varieties}
                    label={t("columns.varieties")}
                    allLabel={
                      configuration.variety_scopes.find(
                        (option) => option.value === "all",
                      )?.label ?? t("allVarieties")
                    }
                  />
                </TableCell>
                <TableCell className={cell}>
                  <RecommendationApplicability
                    scope={recommendation.season_scope}
                    items={recommendation.seasons}
                    label={t("columns.seasons")}
                    allLabel={
                      configuration.season_scopes.find(
                        (option) => option.value === "all",
                      )?.label ?? t("allSeasons")
                    }
                  />
                </TableCell>
                <TableCell className={cell}>
                  <RecommendationApplicability
                    scope={recommendation.region_scope}
                    items={recommendation.regions}
                    label={t("columns.regions")}
                    allLabel={
                      configuration.region_scopes.find(
                        (option) => option.value === "all",
                      )?.label ?? t("allRegions")
                    }
                  />
                </TableCell>
                <TableCell className={cell}>
                  <Badge
                    color={
                      recommendation.has_general &&
                      recommendation.has_soil_test_based
                        ? "primary"
                        : recommendation.has_general
                          ? "success"
                          : "info"
                    }
                  >
                    {t(
                      recommendation.has_general &&
                        recommendation.has_soil_test_based
                        ? "coverage.both"
                        : recommendation.has_general
                          ? "coverage.generalOnly"
                          : recommendation.has_soil_test_based
                            ? "coverage.soilOnly"
                            : "coverage.none",
                    )}
                  </Badge>
                </TableCell>
                <TableCell className={cell}>
                  <Badge color="info">
                    {recommendation.irrigation_condition_label}
                  </Badge>
                </TableCell>
                <TableCell className={cell}>
                  <div className="min-w-40 space-y-1 text-xs">
                    <p>
                      {[
                        ...new Set(
                          recommendation.nutrients.map(
                            (row) => row.nutrient_code,
                          ),
                        ),
                      ]
                        .slice(0, 3)
                        .join(", ")}
                    </p>
                    <p>
                      {t("nutrientCount", {
                        count:
                          recommendation.nutrient_plan_summary.nutrients_count,
                      })}
                    </p>
                    {recommendation.nutrient_plan_summary.nutrients_count >
                      3 && (
                      <p className="text-brand-500">
                        {t("moreNutrients", {
                          count:
                            recommendation.nutrient_plan_summary
                              .nutrients_count - 3,
                        })}
                      </p>
                    )}
                    {!recommendation.nutrients.length && t("notAvailable")}
                  </div>
                </TableCell>
                <TableCell className={cell}>
                  <Badge
                    color={recommendation.is_verified ? "success" : "warning"}
                  >
                    {t(recommendation.is_verified ? "verified" : "pending")}
                  </Badge>
                </TableCell>
                <TableCell className={cell}>
                  <FertilizerRecommendationRowActions
                    recommendation={recommendation}
                    statusOnly
                  />
                </TableCell>
                <TableCell className={cell}>
                  <FertilizerRecommendationRowActions
                    recommendation={recommendation}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {!result.data.length && (
        <div className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
          <p>{t(filtered ? "emptyFiltered" : "empty")}</p>
          <Link
            href={
              filtered
                ? "/admin/fertilizer-recommendations"
                : "/admin/fertilizer-recommendations/create"
            }
            className="text-brand-500 mt-3 inline-block hover:underline"
          >
            {t(filtered ? "filters.reset" : "add")}
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 p-5 dark:border-gray-800">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {t("showing", {
            from: result.pagination.from ?? 0,
            to: result.pagination.to ?? 0,
            total: result.pagination.total,
          })}
        </p>
        <UrlPagination
          currentPage={result.pagination.current_page}
          totalPages={result.pagination.last_page}
        />
      </div>
    </section>
  );
}
