import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { fertilizerRecommendationsAPI } from "@/lib/apis/admin/fertilizerRecommendations";
import {
  getTimelineOptions,
  getTimelineSelections,
} from "@/lib/apis/admin/cropStageTimelines";
import { handleActionError } from "@/lib/api/handleActionError";
import { ApiError } from "@/lib/api/ApiError";
import type {
  FertilizerRecommendationFilters,
  FertilizerRecommendationConfiguration,
  FertilizerRecommendationsResponse,
  FertilizerRecommendationStatistics as Statistics,
} from "@/types/admin/fertilizerRecommendation";
import type {
  TimelineChoices,
  TimelineSelections,
} from "@/types/admin/cropStageTimeline";
import type { PageProps } from "@/types/api";
import FertilizerRecommendationsFilters from "./FertilizerRecommendationsFilters";
import FertilizerRecommendationsList from "./FertilizerRecommendationsList";
import FertilizerRecommendationStatistics from "./FertilizerRecommendationStatistics";

export default async function FertilizerRecommendationsContent({
  searchParams,
}: PageProps) {
  const t = await getTranslations("fertilizerRecommendations"),
    params = await searchParams;
  const value = (key: string) => {
    const raw = params[key];
    return Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "");
  };
  const positiveId = (key: string) =>
    Number.isSafeInteger(Number(value(key))) && Number(value(key)) > 0
      ? String(Number(value(key)))
      : "";
  const filters: FertilizerRecommendationFilters = {
    keyword: value("keyword").trim().slice(0, 150),
    crop_id: positiveId("crop_id"),
    coverage: value("coverage") || "all",
    irrigation_condition: value("irrigation_condition"),
    is_verified:
      value("is_verified") === "0"
        ? "0"
        : value("is_verified") === "1"
          ? "1"
          : "",
    is_active:
      value("is_active") === "0" ? "0" : value("is_active") === "1" ? "1" : "",
  };
  let options: FertilizerRecommendationConfiguration,
    statisticsData: Statistics,
    result: FertilizerRecommendationsResponse,
    choices: TimelineChoices,
    selections: TimelineSelections;
  try {
    await requireAdmin();
    const [configuration, statistics, crop] = await Promise.all([
      fertilizerRecommendationsAPI.configuration(),
      fertilizerRecommendationsAPI.statistics(),
      getTimelineOptions("crop", null, false),
    ]);
    if (
      !configuration.status ||
      !configuration.data ||
      !statistics.status ||
      !statistics.data
    )
      throw new ApiError(t("feedback.loadFailed"), 502);
    options = configuration.data;
    statisticsData = statistics.data;
    choices = { crop };
    if (
      !options.coverage_options.some(
        (option) => option.value === filters.coverage,
      )
    )
      filters.coverage = "all";
    if (
      !options.irrigation_conditions.some(
        (option) => option.value === filters.irrigation_condition,
      )
    )
      filters.irrigation_condition = "";
    const [response, selected] = await Promise.all([
      fertilizerRecommendationsAPI.list({
        ...filters,
        page: Number(positiveId("page") || 1),
      }),
      getTimelineSelections(
        { crop },
        { crop: filters.crop_id ? Number(filters.crop_id) : null },
      ),
    ]);
    result = response;
    selections = selected;
    if (!result.status || !Array.isArray(result.data) || !result.pagination)
      throw new ApiError(t("feedback.loadFailed"), 502);
    if (result.pagination.current_page > result.pagination.last_page)
      redirect({
        href: {
          pathname: "/admin/fertilizer-recommendations",
          query: { ...params, page: Math.max(1, result.pagination.last_page) },
        },
        locale: await getLocale(),
      });
  } catch (error: unknown) {
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return (
      <p
        role="alert"
        className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-xl p-5"
      >
        {failure.message}
      </p>
    );
  }
  return (
    <div className="min-w-0 space-y-5">
      <FertilizerRecommendationStatistics statistics={statisticsData} />
      <FertilizerRecommendationsFilters
        key={JSON.stringify(params)}
        initialFilters={filters}
        configuration={options}
        choices={choices}
        selections={selections}
      />
      <FertilizerRecommendationsList
        result={result}
        filtered={Object.entries(filters).some(
          ([key, value]) =>
            value !== "" && !(key === "coverage" && value === "all"),
        )}
        configuration={options}
      />
    </div>
  );
}
