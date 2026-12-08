"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { fertilizerRecommendationsAPI } from "@/lib/apis/admin/fertilizerRecommendations";
import { handleActionError } from "@/lib/api/handleActionError";
import type { ActionResult, ApiResponse } from "@/types/api";
import type {
  FertilizerRecommendation,
  FertilizerRecommendationPayload,
} from "@/types/admin/fertilizerRecommendation";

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
  if (!response.status || !response.data?.id)
    return {
      success: false,
      message: (await getTranslations("fertilizerRecommendations.feedback"))(
        "failed",
      ),
    };
  invalidate();
  return { success: true, message: response.message, data: response.data };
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
      !validId(values.crop_id) ||
      typeof values.is_active !== "boolean" ||
      typeof values.is_verified !== "boolean" ||
      !Array.isArray(values.nutrients)
    )
      return { success: false, message: t("invalid") };
    const payload: FertilizerRecommendationPayload = {
      crop_id: values.crop_id,
      variety_scope: values.variety_scope,
      crop_variety_ids:
        values.variety_scope === "all" ? [] : values.crop_variety_ids,
      season_scope: values.season_scope,
      season_ids: values.season_scope === "all" ? [] : values.season_ids,
      irrigation_condition: values.irrigation_condition,
      nutrients: values.nutrients.map(
        ({
          nutrient_code,
          soil_status,
          soil_test_standard_code,
          recommended_quantity,
          unit_code,
          area_unit_code,
        }) => ({
          nutrient_code,
          soil_status,
          soil_test_standard_code,
          recommended_quantity,
          unit_code,
          area_unit_code,
        }),
      ),
      is_verified: values.is_verified,
      is_active: values.is_active,
      region_scope: values.region_scope,
      region_ids: values.region_scope === "all" ? [] : values.region_ids,
    };
    return await saved(
      id === null
        ? await fertilizerRecommendationsAPI.create(payload)
        : await fertilizerRecommendationsAPI.update(id, payload),
    );
  } catch (error: unknown) {
    return handleActionError<FertilizerRecommendation>(error, t("failed"));
  }
}
export async function updateFertilizerRecommendationStatus(
  id: number,
  active: boolean,
): Promise<ActionResult<FertilizerRecommendation>> {
  const t = await getTranslations("fertilizerRecommendations.feedback");
  try {
    const admin = await requireAdmin();
    if (!validId(id) || typeof active !== "boolean")
      return { success: false, message: t("invalid") };
    if (active && !admin.is_super_user)
      return { success: false, message: t("reviewRequired") };
    return await saved(
      await fertilizerRecommendationsAPI.updateStatus(id, active),
    );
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
export async function getFertilizerRecommendation(
  id: number,
): Promise<ActionResult<FertilizerRecommendation>> {
  const t = await getTranslations("fertilizerRecommendations.feedback");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("invalid") };
    const response = await fertilizerRecommendationsAPI.show(id);
    return response.status && response.data?.id
      ? { success: true, data: response.data, message: response.message }
      : { success: false, message: t("loadFailed") };
  } catch (error: unknown) {
    return handleActionError<FertilizerRecommendation>(error, t("loadFailed"));
  }
}
export async function updateFertilizerRecommendationVerification(
  id: number,
  verified: boolean,
): Promise<ActionResult<FertilizerRecommendation>> {
  const t = await getTranslations("fertilizerRecommendations.feedback");
  try {
    const admin = await requireAdmin();
    if (!validId(id) || typeof verified !== "boolean")
      return { success: false, message: t("invalid") };
    if (!admin.is_super_user)
      return { success: false, message: t("reviewRequired") };
    return await saved(
      await fertilizerRecommendationsAPI.updateVerification(id, verified),
    );
  } catch (error: unknown) {
    return handleActionError<FertilizerRecommendation>(error, t("failed"));
  }
}
export async function duplicateFertilizerRecommendation(
  id: number,
): Promise<ActionResult<FertilizerRecommendation>> {
  const t = await getTranslations("fertilizerRecommendations.feedback");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("invalid") };
    return await saved(await fertilizerRecommendationsAPI.duplicate(id));
  } catch (error: unknown) {
    return handleActionError<FertilizerRecommendation>(error, t("failed"));
  }
}
