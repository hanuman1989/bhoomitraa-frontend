import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { fertilizerRecommendationsAPI } from "@/lib/apis/admin/fertilizerRecommendations";
import { cropVarietiesAPI } from "@/lib/apis/admin/cropVarieties";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";
import type {
  FertilizerRecommendation,
  FertilizerRecommendationOptions,
  NamedRecord,
} from "@/types/admin/fertilizerRecommendation";
import FertilizerRecommendationForm from "./FertilizerRecommendationForm";
import RecommendationLoadError from "./RecommendationLoadError";

/** Loads the options, and on edit the recommendation and its crop's active varieties. */
export default async function FertilizerRecommendationEditor({
  id,
}: {
  id?: string;
}) {
  const t = await getTranslations("fertilizerRecommendations");
  const number = id === undefined ? null : Number(id);
  if (number !== null && (!Number.isSafeInteger(number) || number < 1))
    notFound();
  let options: FertilizerRecommendationOptions,
    recommendation: FertilizerRecommendation | null,
    varieties: NamedRecord[] = [];
  try {
    await requireAdmin();
    const [optionsResponse, shown] = await Promise.all([
      fertilizerRecommendationsAPI.options(),
      number === null ? null : fertilizerRecommendationsAPI.show(number),
    ]);
    if (
      !optionsResponse.status ||
      !Array.isArray(optionsResponse.data?.nutrients) ||
      (shown && (!shown.status || !shown.data?.id))
    )
      throw new ApiError(t("feedback.loadFailed"), 502);
    options = optionsResponse.data;
    recommendation = shown?.data ?? null;
    if (recommendation) {
      const active = await cropVarietiesAPI.list({
        crop_id: recommendation.crop.id,
        status: 1,
        per_page: 100,
      });
      if (!active.status || !Array.isArray(active.data))
        throw new ApiError(t("feedback.loadFailed"), 502);
      varieties = active.data.map(({ id, name }) => ({ id, name }));
    }
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) notFound();
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return <RecommendationLoadError message={failure.message} showBack />;
  }
  return (
    <FertilizerRecommendationForm
      key={recommendation?.id ?? "new"}
      recommendation={recommendation}
      options={options}
      initialVarieties={varieties}
    />
  );
}
