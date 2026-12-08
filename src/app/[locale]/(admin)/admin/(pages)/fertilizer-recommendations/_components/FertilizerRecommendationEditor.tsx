import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { fertilizerRecommendationsAPI } from "@/lib/apis/admin/fertilizerRecommendations";
import {
  getTimelineOptions,
  getTimelineSelections,
  getTimelineRegions,
} from "@/lib/apis/admin/cropStageTimelines";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";
import FertilizerRecommendationForm from "./FertilizerRecommendationForm";
import FertilizerRecommendationDetails from "./FertilizerRecommendationDetails";
import type {
  FertilizerRecommendation,
  FertilizerRecommendationConfiguration,
} from "@/types/admin/fertilizerRecommendation";
import type {
  TimelineChoices,
  TimelineSelections,
  TimelineState,
} from "@/types/admin/cropStageTimeline";

export default async function FertilizerRecommendationEditor({
  id,
  viewOnly = false,
}: {
  id?: string;
  viewOnly?: boolean;
}) {
  const t = await getTranslations("fertilizerRecommendations");
  let configuration: FertilizerRecommendationConfiguration;
  let recommendation: FertilizerRecommendation | null = null;
  let choices: TimelineChoices = {},
    selections: TimelineSelections = {},
    states: TimelineState[] = [];
  try {
    await requireAdmin();
    const number = id === undefined ? null : Number(id);
    if (number !== null && (!Number.isSafeInteger(number) || number < 1))
      notFound();
    const [configurationResponse, response] = await Promise.all([
      fertilizerRecommendationsAPI.configuration(),
      number === null ? undefined : fertilizerRecommendationsAPI.show(number),
    ]);
    if (
      !configurationResponse.status ||
      !configurationResponse.data ||
      (response && (!response.status || !response.data?.id))
    )
      throw new ApiError(t("feedback.loadFailed"), 502);
    configuration = configurationResponse.data;
    recommendation = response?.data ?? null;
    if (!viewOnly) {
      const cropId = recommendation?.crop_id ?? null;
      const [crop, variety, season, regions] = await Promise.all([
        getTimelineOptions("crop", null, true),
        cropId ? getTimelineOptions("variety", cropId, true) : undefined,
        getTimelineOptions("season", null, true),
        getTimelineRegions(recommendation?.regions ?? []),
      ]);
      choices = { crop, variety, season };
      states = regions;
      selections = await getTimelineSelections(choices, { crop: cropId });
    }
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) notFound();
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
  return viewOnly && recommendation ? (
    <FertilizerRecommendationDetails recommendation={recommendation} />
  ) : (
    <FertilizerRecommendationForm
      key={recommendation?.id ?? "new"}
      recommendation={recommendation}
      configuration={configuration}
      choices={choices}
      selections={selections}
      states={states}
    />
  );
}
