import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { fertilizerRecommendationsAPI } from "@/lib/apis/admin/fertilizerRecommendations";
import { handleActionError } from "@/lib/api/handleActionError";
import { ApiError } from "@/lib/api/ApiError";
import type { PageProps, PageSearchParams } from "@/types/api";
import type {
  FertilizerRecommendationFilters,
  FertilizerRecommendationsResponse,
  NamedRecord,
} from "@/types/admin/fertilizerRecommendation";
import FertilizerRecommendationsFilters from "./FertilizerRecommendationsFilters";
import FertilizerRecommendationsList from "./FertilizerRecommendationsList";
import RecommendationLoadError from "./RecommendationLoadError";

/** Reads the URL filters, keeping only values the API accepts. */
export function readFilters(
  params: PageSearchParams,
  crops: NamedRecord[],
): FertilizerRecommendationFilters {
  const value = (key: string) => {
    const raw = params[key];
    return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
  };
  const flag = (key: string) =>
    value(key) === "1" ? "1" : value(key) === "0" ? "0" : "";
  const coverage = value("coverage");
  return {
    crop_id: crops.some((crop) => String(crop.id) === value("crop_id"))
      ? value("crop_id")
      : "",
    is_verified: flag("is_verified"),
    is_active: flag("is_active"),
    coverage:
      coverage === "general_only" || coverage === "with_levels" ? coverage : "",
  };
}

export default async function FertilizerRecommendationsContent({
  searchParams,
}: PageProps) {
  const t = await getTranslations("fertilizerRecommendations"),
    params = await searchParams;
  const page = Number(params.page);
  let crops: NamedRecord[],
    filters: FertilizerRecommendationFilters,
    result: FertilizerRecommendationsResponse;
  try {
    await requireAdmin();
    const options = await fertilizerRecommendationsAPI.options();
    if (!options.status || !Array.isArray(options.data?.crops))
      throw new ApiError(t("feedback.loadFailed"), 502);
    crops = options.data.crops;
    filters = readFilters(params, crops);
    result = await fertilizerRecommendationsAPI.list({
      ...filters,
      page: Number.isSafeInteger(page) && page > 0 ? page : 1,
      per_page: 15,
    });
    if (!result.status || !Array.isArray(result.data) || !result.pagination)
      throw new ApiError(t("feedback.loadFailed"), 502);
  } catch (error: unknown) {
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return <RecommendationLoadError message={failure.message} />;
  }
  if (result.pagination.current_page > result.pagination.last_page)
    redirect({
      href: {
        pathname: "/admin/fertilizer-recommendations",
        query: { ...params, page: Math.max(1, result.pagination.last_page) },
      },
      locale: await getLocale(),
    });
  return (
    <div className="min-w-0 space-y-5">
      <FertilizerRecommendationsFilters
        key={JSON.stringify(filters)}
        initialFilters={filters}
        crops={crops}
      />
      <FertilizerRecommendationsList
        result={result}
        filtered={Object.values(filters).some((value) => value !== "")}
      />
    </div>
  );
}
