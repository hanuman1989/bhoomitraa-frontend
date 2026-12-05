"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { languages } from "@/i18n/languages";
import { requireAdmin } from "@/lib/auth/dal";
import { handleActionError } from "@/lib/api/handleActionError";
import { soilProblemsAPI } from "@/lib/apis/admin/soilProblems";
import type { ActionResult } from "@/types/api";
import type { SoilProblem, SoilProblemInput } from "@/types/admin/soilProblem";

function validId(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}
function invalidate() {
  revalidatePath("/[locale]/admin/soil-problems", "page");
  revalidatePath("/[locale]/admin/soil-problems/[id]/edit", "page");
}

export async function saveSoilProblem(
  id: number | null,
  values: SoilProblemInput,
  uploads: FormData,
): Promise<ActionResult<SoilProblem>> {
  const t = await getTranslations("soilProblems.feedback");
  try {
    await requireAdmin();
    if (
      (id !== null && !validId(id)) ||
      !values ||
      !(uploads instanceof FormData) ||
      typeof values.is_active !== "boolean" ||
      languages.some(({ id: locale }) => !values.translations?.[locale])
    )
      return { success: false, message: t("invalidInput") };
    const files = uploads.getAll("image"),
      image = files[0];
    if (
      files.length > 1 ||
      (files.length === 1 && (!(image instanceof File) || !image.size)) ||
      (image instanceof File && values.remove_image)
    )
      return {
        success: false,
        message: t("invalidImage"),
        errors: { image: [t("invalidImage")] },
      };

    const payload: SoilProblemInput = {
      slug: values.slug,
      problem_type: values.problem_type,
      default_priority: values.default_priority,
      sort_order: values.sort_order,
      is_active: values.is_active,
      ...(values.verification_status !== undefined && {
        verification_status: values.verification_status,
      }),
      ...(values.remove_image === true && { remove_image: true }),
      translations: Object.fromEntries(
        languages.map(({ id: locale }) => {
          const entry = values.translations[locale];
          return [
            locale,
            {
              name: entry.name,
              short_description: entry.short_description,
              description: entry.description,
              possible_causes: entry.possible_causes,
              crop_impact: entry.crop_impact,
              identification_signs: entry.identification_signs,
              confirmation_guidance: entry.confirmation_guidance,
            },
          ];
        }),
      ),
    };
    let data: SoilProblemInput | FormData = payload;
    if (image instanceof File) {
      data = new FormData();
      data.set("slug", payload.slug);
      data.set("problem_type", payload.problem_type);
      data.set("default_priority", payload.default_priority);
      data.set("sort_order", String(payload.sort_order));
      data.set("is_active", payload.is_active ? "1" : "0");
      if (payload.verification_status !== undefined)
        data.set("verification_status", payload.verification_status);
      for (const [locale, translation] of Object.entries(payload.translations))
        for (const [field, value] of Object.entries(translation))
          data.set(`translations[${locale}][${field}]`, value ?? "");
      data.set("image", image);
    }
    const response =
      id === null
        ? await soilProblemsAPI.create(data)
        : await soilProblemsAPI.update(id, data);
    if (!response.status || !response.data?.id)
      return { success: false, message: response.message || t("saveFailed") };
    invalidate();
    return {
      success: true,
      data: response.data,
      message: response.message || t("saved"),
    };
  } catch (error) {
    return handleActionError<SoilProblem>(error, t("saveFailed"));
  }
}

export async function updateSoilProblemStatus(
  id: number,
  active: boolean,
): Promise<ActionResult<SoilProblem>> {
  const t = await getTranslations("soilProblems.feedback");
  try {
    await requireAdmin();
    if (!validId(id) || typeof active !== "boolean")
      return { success: false, message: t("invalidInput") };
    const response = await soilProblemsAPI.updateStatus(id, active);
    if (!response.status || !response.data?.id)
      return { success: false, message: response.message || t("actionFailed") };
    invalidate();
    return {
      success: true,
      data: response.data,
      message: response.message || t("statusSaved"),
    };
  } catch (error) {
    return handleActionError<SoilProblem>(error, t("actionFailed"));
  }
}

export async function deleteSoilProblem(id: number): Promise<ActionResult> {
  const t = await getTranslations("soilProblems.feedback");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("invalidInput") };
    const response = await soilProblemsAPI.delete(id);
    if (!response.status)
      return { success: false, message: response.message || t("actionFailed") };
    invalidate();
    return { success: true, message: response.message || t("deleted") };
  } catch (error) {
    return handleActionError(error, t("actionFailed"));
  }
}
