"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { soilTestStandardsAPI } from "@/lib/apis/admin/soilTestStandards";
import { handleActionError } from "@/lib/api/handleActionError";
import type { ActionResult, ApiResponse } from "@/types/api";
import type {
  SoilTestStandard,
  SoilTestStandardAction,
  SoilTestStandardPayload,
  StandardImpact,
} from "@/types/admin/soilTestStandard";

const ACTIONS: SoilTestStandardAction[] = [
  "verify",
  "unverify",
  "activate",
  "deactivate",
];

function validId(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}
function invalidate() {
  revalidatePath("/[locale]/admin/soil-test-standards", "page");
  revalidatePath("/[locale]/admin/soil-test-standards/[id]/edit", "page");
}
async function saved(
  response: ApiResponse<SoilTestStandard>,
): Promise<ActionResult<SoilTestStandard>> {
  if (!response.status || !response.data?.id) {
    const t = await getTranslations("soilTestStandards.feedback");
    return { success: false, message: t("failed") };
  }
  invalidate();
  return { success: true, message: response.message, data: response.data };
}

/** Keeps only the contract's fields; Laravel validates the values. */
function contractPayload(
  values: SoilTestStandardPayload,
  creating: boolean,
): SoilTestStandardPayload {
  return {
    ...(creating && { parameter_code: values.parameter_code }),
    unit_code: values.unit_code,
    reporting_basis: values.reporting_basis,
    test_method: values.test_method,
    region_scope: values.region_scope,
    region_ids: values.region_scope === "all" ? [] : values.region_ids,
    nutrient_codes: values.nutrient_codes,
    knowledge_source_id: values.knowledge_source_id,
    review_notes: values.review_notes,
    ranges: values.ranges.map((range) => ({
      status_code: range.status_code,
      min_value: range.min_value,
      min_operator: range.min_operator,
      max_value: range.max_value,
      max_operator: range.max_operator,
      light_override: range.light_override,
    })),
  };
}

export async function saveSoilTestStandard(
  id: number | null,
  values: SoilTestStandardPayload,
): Promise<ActionResult<SoilTestStandard>> {
  const t = await getTranslations("soilTestStandards.feedback");
  try {
    await requireAdmin();
    if (
      (id !== null && !validId(id)) ||
      !values ||
      !Array.isArray(values.ranges) ||
      !Array.isArray(values.region_ids) ||
      !Array.isArray(values.nutrient_codes)
    )
      return { success: false, message: t("invalid") };
    const payload = contractPayload(values, id === null);
    return await saved(
      id === null
        ? await soilTestStandardsAPI.create(payload)
        : await soilTestStandardsAPI.update(id, payload),
    );
  } catch (error: unknown) {
    return handleActionError<SoilTestStandard>(error, t("failed"));
  }
}

export async function runSoilTestStandardAction(
  id: number,
  action: SoilTestStandardAction,
): Promise<ActionResult<SoilTestStandard>> {
  const t = await getTranslations("soilTestStandards.feedback");
  try {
    await requireAdmin();
    if (!validId(id) || !ACTIONS.includes(action))
      return { success: false, message: t("invalid") };
    return await saved(await soilTestStandardsAPI.run(id, action));
  } catch (error: unknown) {
    return handleActionError<SoilTestStandard>(error, t("failed"));
  }
}

export async function deleteSoilTestStandard(
  id: number,
): Promise<ActionResult> {
  const t = await getTranslations("soilTestStandards.feedback");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("invalid") };
    const response = await soilTestStandardsAPI.delete(id);
    if (!response.status) return { success: false, message: t("failed") };
    invalidate();
    return { success: true, message: response.message || t("deleted") };
  } catch (error: unknown) {
    return handleActionError(error, t("failed"));
  }
}

/** Read-only: which recommendations a change to the standard affects. */
export async function getSoilTestStandardImpact(
  id: number,
): Promise<ActionResult<StandardImpact>> {
  const t = await getTranslations("soilTestStandards.feedback");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("invalid") };
    const response = await soilTestStandardsAPI.impact(id);
    return response.status && response.data
      ? { success: true, data: response.data, message: response.message }
      : { success: false, message: t("failed") };
  } catch (error: unknown) {
    return handleActionError<StandardImpact>(error, t("failed"));
  }
}
