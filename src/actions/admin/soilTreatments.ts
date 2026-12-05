"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { soilTreatmentsAPI } from "@/lib/apis/admin/soilTreatments";
import { soilProblemsAPI } from "@/lib/apis/admin/soilProblems";
import { handleActionError } from "@/lib/api/handleActionError";
import { languages } from "@/i18n/languages";
import type { ActionResult, ApiResponse, PaginatedResponse } from "@/types/api";
import type {
  SoilProblemVerification,
  SoilProblemsResponse,
} from "@/types/admin/soilProblem";
import type {
  SoilTreatment,
  SoilTreatmentTranslation,
  TreatmentBasicInput,
  TreatmentImageInput,
  TreatmentRelationsInput,
  TreatmentFertilizer,
} from "@/types/admin/soilTreatment";

function validId(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}
function invalidate() {
  revalidatePath("/[locale]/admin/soil-treatments", "page");
  revalidatePath("/[locale]/admin/soil-treatments/[id]", "page");
  revalidatePath("/[locale]/admin/soil-treatments/[id]/step/[step]", "page");
}
async function mutate(
  id: number | null,
  version: string | null,
  operation: () => Promise<ApiResponse<SoilTreatment>>,
): Promise<ActionResult<SoilTreatment>> {
  const t = await getTranslations("soilTreatments.feedback");
  try {
    await requireAdmin();
    if (
      id !== null &&
      (!validId(id) || typeof version !== "string" || !version)
    )
      return { success: false, message: t("invalid") };
    const response = await operation();
    if (!response.status || !response.data?.id)
      return { success: false, message: t("failed") };
    invalidate();
    return { success: true, message: response.message, data: response.data };
  } catch (error) {
    return handleActionError<SoilTreatment>(error, t("failed"));
  }
}
export async function saveTreatmentBasic(
  id: number | null,
  values: TreatmentBasicInput,
  version: string | null,
): Promise<ActionResult<SoilTreatment>> {
  return mutate(id, version, () => {
    const data: TreatmentBasicInput = {
      slug: values.slug,
      treatment_type: values.treatment_type,
      application_timing: values.application_timing,
      application_days: values.application_days,
      requires_soil_test: values.requires_soil_test,
      requires_expert_review: values.requires_expert_review,
      sort_order: values.sort_order,
      verification_status: values.verification_status,
      requested_is_active: values.requested_is_active,
    };
    return id === null
      ? soilTreatmentsAPI.createBasic(data)
      : soilTreatmentsAPI.updateBasic(id, data, version!);
  });
}
export async function saveTreatmentImages(
  id: number,
  values: TreatmentImageInput,
  uploads: FormData,
  version: string,
): Promise<ActionResult<SoilTreatment>> {
  return mutate(id, version, async () => {
    const data = new FormData();
    data.set("expected_updated_at", version);
    // PHP treats an empty multipart string as null. Explicit removals still clear the gallery.
    values.retain_image_ids.forEach((value) =>
      data.append("retain_image_ids[]", String(value)),
    );
    values.remove_image_ids.forEach((value) =>
      data.append("remove_image_ids[]", String(value)),
    );
    values.image_order.forEach((value) => data.append("image_order[]", value));
    let count = 0;
    for (const [key, file] of uploads.entries()) {
      if (
        !/^images\[[a-zA-Z0-9_-]{1,50}\]$/.test(key) ||
        !(file instanceof File) ||
        !file.size ||
        file.size > 5 * 1024 * 1024 ||
        !/\.(jpe?g|png|webp)$/i.test(file.name) ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        ++count > 8
      )
        throw new Error("Invalid image upload");
      data.append(key, file);
    }
    return soilTreatmentsAPI.saveImages(id, data);
  });
}
export async function saveTreatmentTranslations(
  id: number,
  values: Record<string, SoilTreatmentTranslation>,
  version: string,
): Promise<ActionResult<SoilTreatment>> {
  return mutate(id, version, () => {
    const translations: Record<string, SoilTreatmentTranslation> = {};
    for (const { id: locale } of languages) {
      const value = values[locale];
      translations[locale] = {
        name: value.name,
        short_description: value.short_description,
        description: value.description,
        benefits: value.benefits,
        application_guidance: value.application_guidance,
        precautions: value.precautions,
        expected_improvement: value.expected_improvement,
      };
    }
    return soilTreatmentsAPI.saveTranslations(id, translations, version);
  });
}
export async function saveTreatmentRelations(
  id: number,
  values: TreatmentRelationsInput,
  version: string,
): Promise<ActionResult<SoilTreatment>> {
  return mutate(id, version, () =>
    soilTreatmentsAPI.saveRelations(
      id,
      {
        problem_mappings: values.problem_mappings.map((mapping) => ({
          soil_problem_id: mapping.soil_problem_id,
          recommendation_type: mapping.recommendation_type,
          allowed_evidence: mapping.allowed_evidence,
          sort_order: mapping.sort_order,
          verification_status: mapping.verification_status,
          is_active: mapping.is_active,
          // Omission preserves unsupported saved conditions. New mappings explicitly use null.
          ...(mapping.applicability_conditions === null
            ? { applicability_conditions: null }
            : {}),
        })),
        fertilizer_ids: values.fertilizer_ids,
      },
      version,
    ),
  );
}
export async function finalizeTreatment(id: number, version: string) {
  return mutate(id, version, () => soilTreatmentsAPI.finalize(id, version));
}
export async function updateTreatmentStatus(
  id: number,
  active: boolean,
  version: string,
) {
  return mutate(id, version, () =>
    soilTreatmentsAPI.updateStatus(id, active, version),
  );
}
export async function updateTreatmentVerification(
  id: number,
  status: SoilProblemVerification,
  version: string,
) {
  return mutate(id, version, () =>
    soilTreatmentsAPI.updateVerification(id, status, version),
  );
}
export async function deleteTreatment(
  id: number,
  version: string,
): Promise<ActionResult<null>> {
  const t = await getTranslations("soilTreatments.feedback");
  try {
    await requireAdmin();
    if (!validId(id) || !version)
      return { success: false, message: t("invalid") };
    const response = await soilTreatmentsAPI.delete(id, version);
    if (!response.status) return { success: false, message: t("failed") };
    invalidate();
    return { success: true, message: response.message, data: null };
  } catch (error) {
    return handleActionError<null>(error, t("failed"));
  }
}
export async function searchTreatmentProblems(
  search: string,
  page: number,
): Promise<ActionResult<SoilProblemsResponse>> {
  const t = await getTranslations("soilTreatments.feedback");
  try {
    await requireAdmin();
    const data = await soilProblemsAPI.list({ search, page, per_page: 10 });
    return { success: data.status, message: data.message, data };
  } catch (error) {
    return handleActionError<SoilProblemsResponse>(error, t("loadFailed"));
  }
}
export async function searchTreatmentFertilizers(
  search: string,
  page: number,
): Promise<ActionResult<PaginatedResponse<TreatmentFertilizer>>> {
  const t = await getTranslations("soilTreatments.feedback");
  try {
    await requireAdmin();
    const data = await soilTreatmentsAPI.fertilizerOptions({
      search,
      page,
      per_page: 10,
    });
    return { success: data.status, message: data.message, data };
  } catch (error) {
    return handleActionError<PaginatedResponse<TreatmentFertilizer>>(
      error,
      t("loadFailed"),
    );
  }
}
