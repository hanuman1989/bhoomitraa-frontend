"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { handleActionError } from "@/lib/api/handleActionError";
import { soilAssessmentTypesAPI } from "@/lib/apis/admin/soilAssessmentTypes";
import type { ActionResult } from "@/types/api";
import type {
  SoilAssessmentType,
  SoilAssessmentTypeInput,
} from "@/types/admin/soilAssessmentType";
const validId = (id: number) => Number.isSafeInteger(id) && id > 0;
function invalidate(id?: number) {
  revalidatePath("/[locale]/admin/soil-assessment-types", "page");
  if (id) {
    revalidatePath("/[locale]/admin/soil-assessment-types/[id]", "page");
    revalidatePath("/[locale]/admin/soil-assessment-types/[id]/edit", "page");
  }
}
export async function saveSoilAssessmentType(
  id: number | null,
  input: SoilAssessmentTypeInput,
  uploads: FormData,
): Promise<ActionResult<SoilAssessmentType>> {
  const t = await getTranslations("soilAssessmentTypes");
  let saved: SoilAssessmentType | undefined;
  try {
    await requireAdmin();
    if ((id !== null && !validId(id)) || !(uploads instanceof FormData))
      return { success: false, message: t("failed") };
    const file = uploads.get("image");
    if (
      file !== null &&
      (!(file instanceof File) ||
        !file.size ||
        file.size > 5 * 1024 * 1024 ||
        !/^image\/(jpeg|png|webp)$/.test(file.type) ||
        !/\.(jpe?g|png|webp)$/i.test(file.name))
    )
      return {
        success: false,
        message: t("invalidImage"),
        errors: { image: [t("invalidImage")] },
      };
    const data: SoilAssessmentTypeInput = {
      assessment_type: input.assessment_type,
      slug: input.slug,
      sort_order: input.sort_order,
      status: input.status,
      translations: Object.fromEntries(
        Object.entries(input.translations).map(([locale, entry]) => [
          locale,
          {
            title: entry.title,
            short_description: entry.short_description,
            description: entry.description,
          },
        ]),
      ),
    };
    const response =
      id === null
        ? await soilAssessmentTypesAPI.create(data)
        : await soilAssessmentTypesAPI.update(id, data);
    if (!response.status || !response.data?.id)
      return { success: false, message: t("failed") };
    saved = response.data;
    invalidate(saved.id);
    if (file instanceof File) {
      const form = new FormData();
      form.set("image", file);
      const image = await soilAssessmentTypesAPI.image(saved.id, form);
      if (!image.status || !image.data)
        return {
          success: false,
          data: saved,
          message: t("imageSaveFailed"),
          errors: { image: [t("imageSaveFailed")] },
        };
      saved = image.data;
    }
    invalidate(saved.id);
    return { success: true, data: saved, message: t("saved") };
  } catch (error) {
    const result = await handleActionError<SoilAssessmentType>(
      error,
      t("failed"),
    );
    return saved
      ? { ...result, data: saved, message: t("imageSaveFailed") }
      : result;
  }
}
export async function setSoilAssessmentTypeStatus(
  id: number,
  status: boolean,
): Promise<ActionResult<SoilAssessmentType>> {
  const t = await getTranslations("soilAssessmentTypes");
  try {
    await requireAdmin();
    if (!validId(id) || typeof status !== "boolean")
      return { success: false, message: t("failed") };
    const response = await soilAssessmentTypesAPI.update(id, { status });
    if (response.status) invalidate(id);
    return {
      success: response.status,
      data: response.data,
      message: response.message,
    };
  } catch (error) {
    return handleActionError(error, t("failed"));
  }
}
export async function deleteSoilAssessmentType(
  id: number,
): Promise<ActionResult> {
  const t = await getTranslations("soilAssessmentTypes");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("failed") };
    const response = await soilAssessmentTypesAPI.delete(id);
    if (response.status) invalidate(id);
    return { success: response.status, message: response.message };
  } catch (error) {
    return handleActionError(error, t("failed"));
  }
}
