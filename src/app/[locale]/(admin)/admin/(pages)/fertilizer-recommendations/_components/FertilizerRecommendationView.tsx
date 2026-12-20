import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { fertilizerRecommendationsAPI } from "@/lib/apis/admin/fertilizerRecommendations";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";
import type { FertilizerRecommendation } from "@/types/admin/fertilizerRecommendation";
import RecommendationDetails from "./RecommendationDetails";
import RecommendationLoadError from "./RecommendationLoadError";

export default async function FertilizerRecommendationView({
  id,
}: {
  id: string;
}) {
  const t = await getTranslations("fertilizerRecommendations");
  const number = Number(id);
  if (!Number.isSafeInteger(number) || number < 1) notFound();
  let recommendation: FertilizerRecommendation;
  try {
    await requireAdmin();
    const response = await fertilizerRecommendationsAPI.show(number);
    if (!response.status || !response.data?.id)
      throw new ApiError(t("feedback.loadFailed"), 502);
    recommendation = response.data;
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) notFound();
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return <RecommendationLoadError message={failure.message} showBack />;
  }
  return <RecommendationDetails recommendation={recommendation} />;
}
