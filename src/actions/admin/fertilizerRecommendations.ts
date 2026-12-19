"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { fertilizerRecommendationsAPI } from "@/lib/apis/admin/fertilizerRecommendations";
import { cropVarietiesAPI } from "@/lib/apis/admin/cropVarieties";
import { handleActionError } from "@/lib/api/handleActionError";
import type { ActionResult, ApiResponse } from "@/types/api";
import type {
  FertilizerRecommendation,
  FertilizerRecommendationPayload,
  NamedRecord,
  RecommendationAction,
} from "@/types/admin/fertilizerRecommendation";

const ACTIONS: RecommendationAction[] = [
  "verify",
  "unverify",
  "activate",
  "deactivate",
  "duplicate",
];

function validId(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}
function invalidate() {
  revalidatePath("/[locale]/admin/fertilizer-recommendations", "page");
  revalidatePath("/[locale]/admin/fertilizer-recommendations/[id]", "page");
  revalidatePath(
    "/[locale]/admin/fertilizer-recommendations/[id]/edit",
    "page",
  );
}
async function saved(
  response: ApiResponse<FertilizerRecommendation>,
): Promise<ActionResult<FertilizerRecommendation>> {
  if (!response.status || !response.data?.id) {
    const t = await getTranslations("fertilizerRecommendations.feedback");
    return { success: false, message: t("failed") };
  }
  invalidate();
  return { success: true, message: response.message, data: response.data };
}

/** Keeps only the contract's fields; Laravel validates the values. */
function contractPayload(
  values: FertilizerRecommendationPayload,
): FertilizerRecommendationPayload {
  return {
    crop_id: values.crop_id,
    irrigation_condition: values.irrigation_condition,
    variety_scope: values.variety_scope,
    crop_variety_ids: values.crop_variety_ids,
    season_scope: values.season_scope,
    season_ids: values.season_ids,
    region_scope: values.region_scope,
    region_ids: values.region_ids,
    knowledge_source_id: values.knowledge_source_id,
    nutrients: values.nutrients.map((nutrient) => ({
      nutrient_code: nutrient.nutrient_code,
      unit_code: nutrient.unit_code,
      area_unit_code: nutrient.area_unit_code,
      general_quantity: nutrient.general_quantity,
      levels: nutrient.levels,
    })),
  };
}

export async function saveFertilizerRecommendation(
  id: number | null,
  values: FertilizerRecommendationPayload,
): Promise<ActionResult<FertilizerRecommendation>> {
  const t = await getTranslations("fertilizerRecommendations.feedback");
  try {
    await requireAdmin();
    if (
      (id !== null && !validId(id)) ||
      !values ||
      !Array.isArray(values.nutrients) ||
      !Array.isArray(values.crop_variety_ids) ||
      !Array.isArray(values.season_ids) ||
      !Array.isArray(values.region_ids)
    )
      return { success: false, message: t("invalid") };
    const payload = contractPayload(values);
    return await saved(
      id === null
        ? await fertilizerRecommendationsAPI.create(payload)
        : await fertilizerRecommendationsAPI.update(id, payload),
    );
  } catch (error: unknown) {
    return handleActionError<FertilizerRecommendation>(error, t("failed"));
  }
}

export async function runFertilizerRecommendationAction(
  id: number,
  action: RecommendationAction,
): Promise<ActionResult<FertilizerRecommendation>> {
  const t = await getTranslations("fertilizerRecommendations.feedback");
  try {
    await requireAdmin();
    if (!validId(id) || !ACTIONS.includes(action))
      return { success: false, message: t("invalid") };
    return await saved(await fertilizerRecommendationsAPI.run(id, action));
  } catch (error: unknown) {
    return handleActionError<FertilizerRecommendation>(error, t("failed"));
  }
}

export async function deleteFertilizerRecommendation(
  id: number,
): Promise<ActionResult> {
  const t = await getTranslations("fertilizerRecommendations.feedback");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("invalid") };
    const response = await fertilizerRecommendationsAPI.delete(id);
    if (!response.status) return { success: false, message: t("failed") };
    invalidate();
    return { success: true, message: response.message || t("deleted") };
  } catch (error: unknown) {
    return handleActionError(error, t("failed"));
  }
}

/** The active varieties of a crop, for the Applicability card. */
export async function loadRecommendationVarieties(
  cropId: number,
): Promise<ActionResult<NamedRecord[]>> {
  const t = await getTranslations("fertilizerRecommendations.feedback");
  try {
    await requireAdmin();
    if (!validId(cropId)) return { success: false, message: t("invalid") };
    const response = await cropVarietiesAPI.list({
      crop_id: cropId,
      status: 1,
      per_page: 100,
    });
    if (!response.status || !Array.isArray(response.data))
      return { success: false, message: t("varietiesFailed") };
    return {
      success: true,
      message: response.message,
      data: response.data.map(({ id, name }) => ({ id, name })),
    };
  } catch (error: unknown) {
    return handleActionError<NamedRecord[]>(error, t("varietiesFailed"));
  }
}
