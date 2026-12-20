"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";
import { seedsAPI } from "@/lib/apis/admin/seeds";
import { languages } from "@/i18n/languages";
import type { ActionResult } from "@/types/api";
import type { Seed, SeedInput } from "@/types/admin/seed";
const validId = (id: number) => Number.isSafeInteger(id) && id > 0;
function invalidate(id?: number) {
  revalidatePath("/[locale]/admin/seeds", "page");
  if (id) {
    revalidatePath("/[locale]/admin/seeds/[id]", "page");
    revalidatePath("/[locale]/admin/seeds/[id]/edit", "page");
  }
}
export async function saveSeed(
  id: number | null,
  input: SeedInput,
  uploads: FormData,
): Promise<ActionResult<Seed>> {
  const t = await getTranslations("seeds.feedback");
  try {
    await requireAdmin();
    if (
      (id !== null && !validId(id)) ||
      !input ||
      !(uploads instanceof FormData)
    )
      return { success: false, message: t("invalid") };
    const data = new FormData();
    const fields = [
      "crop_id",
      "crop_variety_id",
      "producer_name",
      "brand_name",
      "material_type",
      "treatment_status",
      "default_unit_code",
      "thousand_unit_weight_g",
      "germination_reference_pct",
      "sort_order",
      "is_active",
    ] as const;
    for (const key of fields) {
      const value = input[key];
      data.set(
        key,
        value === null
          ? ""
          : typeof value === "boolean"
            ? value
              ? "1"
              : "0"
            : String(value),
      );
    }
    for (const { id: locale } of languages) {
      const entry = input.translations?.[locale];
      if (!entry) continue;
      data.set("translations[" + locale + "][name]", entry.name);
      data.set(
        "translations[" + locale + "][description]",
        entry.description ?? "",
      );
    }
    for (const key of [
      "retain_image_ids",
      "remove_image_ids",
      "image_order",
    ] as const)
      for (const value of input[key] ?? [])
        data.append(key + "[]", String(value));
    let count = 0;
    for (const [key, file] of uploads) {
      if (
        !/^images\[[a-zA-Z0-9_-]{1,50}\]$/.test(key) ||
        !(file instanceof File) ||
        !file.size ||
        file.size > 5 * 1024 * 1024 ||
        !/^image\/(jpeg|png|webp)$/.test(file.type) ||
        !/\.(jpe?g|png|webp)$/i.test(file.name)
      )
        return {
          success: false,
          message: t("invalidImage"),
          errors: { images: [t("invalidImage")] },
        };
      data.append(key, file);
      count++;
    }
    if (count + (input.retain_image_ids?.length ?? 0) > 8)
      return {
        success: false,
        message: t("imageCount"),
        errors: { images: [t("imageCount")] },
      };
    const response =
      id === null
        ? await seedsAPI.create(data)
        : await seedsAPI.update(id, data);
    if (!response.status || !response.data?.id)
      return { success: false, message: t("failed") };
    invalidate(response.data.id);
    return { success: true, message: response.message, data: response.data };
  } catch (error) {
    return handleActionError<Seed>(error, t("failed"));
  }
}
export async function updateSeedStatus(
  id: number,
  active: boolean,
): Promise<ActionResult<Seed>> {
  const t = await getTranslations("seeds.feedback");
  try {
    await requireAdmin();
    if (!validId(id) || typeof active !== "boolean")
      return { success: false, message: t("invalid") };
    const response = await seedsAPI.updateStatus(id, active);
    if (!response.status) return { success: false, message: t("failed") };
    invalidate(id);
    return { success: true, message: response.message, data: response.data };
  } catch (error) {
    return handleActionError<Seed>(error, t("failed"));
  }
}
export async function deleteSeed(id: number): Promise<ActionResult> {
  const t = await getTranslations("seeds.feedback");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("invalid") };
    const response = await seedsAPI.delete(id);
    if (!response.status) return { success: false, message: t("failed") };
    invalidate();
    return { success: true, message: response.message || t("deleted") };
  } catch (error) {
    // Laravel refuses an active seed with a generic "Conflict." message.
    if (error instanceof ApiError && error.status === 409)
      return { success: false, message: t("deactivateFirst") };
    return handleActionError(error, t("failed"));
  }
}
