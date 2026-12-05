"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { handleActionError } from "@/lib/api/handleActionError";
import { soilProblemRulesAPI } from "@/lib/apis/admin/soilProblemRules";
import { soilProblemsAPI } from "@/lib/apis/admin/soilProblems";
import { knowledgeSourcesAPI } from "@/lib/apis/admin/knowledgeSources";
import type { ActionResult } from "@/types/api";
import type { SoilProblemsResponse } from "@/types/admin/soilProblem";
import type { KnowledgeSourcesListResponse } from "@/types/admin/knowledgeSource";
import type {
  BulkAction,
  BulkResult,
  SoilProblemRule,
  SoilProblemRuleInput,
  SoilProblemRuleUpdate,
  VerificationAction,
} from "@/types/admin/soilProblemRule";

const verificationActions: VerificationAction[] = [
  "verified",
  "rejected",
  "outdated",
];
const bulkActions: BulkAction[] = [
  "verify",
  "activate",
  "deactivate",
  "outdated",
];

function validId(id: unknown): id is number {
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0;
}
function invalidate() {
  revalidatePath("/[locale]/admin/soil-problem-rules", "page");
}
/** Send only the fields the backend accepts; it rejects unknown keys. */
function rulePayload(input: SoilProblemRuleInput): SoilProblemRuleInput {
  return {
    soil_problem_id: input.soil_problem_id,
    conditions: input.conditions,
    evidence_status: input.evidence_status,
    source_id: input.source_id,
    source_reference: input.source_reference,
    ...(input.updated_at !== undefined && { updated_at: input.updated_at }),
  };
}
function validInput(input: SoilProblemRuleInput) {
  return (
    !!input &&
    validId(input.soil_problem_id) &&
    !!input.conditions &&
    (input.source_id === null || validId(input.source_id))
  );
}

export async function getSoilProblemRule(
  id: number,
): Promise<ActionResult<SoilProblemRule>> {
  const t = await getTranslations("soilProblemRules.feedback");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("invalidInput") };
    const response = await soilProblemRulesAPI.show(id);
    if (!response.status || !response.data?.id)
      return { success: false, message: response.message || t("loadFailed") };
    return { success: true, message: response.message, data: response.data };
  } catch (error) {
    return handleActionError<SoilProblemRule>(error, t("loadFailed"));
  }
}

export async function createSoilProblemRule(
  input: SoilProblemRuleInput,
): Promise<ActionResult<SoilProblemRule>> {
  const t = await getTranslations("soilProblemRules.feedback");
  try {
    await requireAdmin();
    if (!validInput(input))
      return { success: false, message: t("invalidInput") };
    const response = await soilProblemRulesAPI.create(rulePayload(input));
    if (!response.status || !response.data?.id)
      return { success: false, message: response.message || t("saveFailed") };
    invalidate();
    return { success: true, message: response.message, data: response.data };
  } catch (error) {
    return handleActionError<SoilProblemRule>(error, t("saveFailed"));
  }
}

export async function updateSoilProblemRule(
  id: number,
  input: SoilProblemRuleInput,
): Promise<ActionResult<SoilProblemRuleUpdate>> {
  const t = await getTranslations("soilProblemRules.feedback");
  try {
    await requireAdmin();
    if (!validId(id) || !validInput(input) || !input.updated_at)
      return { success: false, message: t("invalidInput") };
    const response = await soilProblemRulesAPI.update(id, rulePayload(input));
    if (!response.status || !response.data?.rule?.id)
      return { success: false, message: response.message || t("saveFailed") };
    invalidate();
    return { success: true, message: response.message, data: response.data };
  } catch (error) {
    return handleActionError<SoilProblemRuleUpdate>(error, t("saveFailed"));
  }
}

export async function deleteSoilProblemRule(id: number): Promise<ActionResult> {
  const t = await getTranslations("soilProblemRules.feedback");
  try {
    await requireAdmin();
    if (!validId(id)) return { success: false, message: t("invalidInput") };
    const response = await soilProblemRulesAPI.delete(id);
    if (!response.status)
      return { success: false, message: response.message || t("actionFailed") };
    invalidate();
    return { success: true, message: response.message };
  } catch (error) {
    return handleActionError(error, t("actionFailed"));
  }
}

export async function setSoilProblemRuleVerification(
  id: number,
  status: VerificationAction,
  reason = "",
): Promise<ActionResult<SoilProblemRule>> {
  const t = await getTranslations("soilProblemRules.feedback");
  try {
    await requireAdmin();
    if (
      !validId(id) ||
      !verificationActions.includes(status) ||
      typeof reason !== "string"
    )
      return { success: false, message: t("invalidInput") };
    const response = await soilProblemRulesAPI.verification(
      id,
      status,
      reason.trim().slice(0, 1000),
    );
    if (!response.status || !response.data?.id)
      return { success: false, message: response.message || t("actionFailed") };
    invalidate();
    return { success: true, message: response.message, data: response.data };
  } catch (error) {
    return handleActionError<SoilProblemRule>(error, t("actionFailed"));
  }
}

export async function setSoilProblemRuleActive(
  id: number,
  isActive: boolean,
): Promise<ActionResult<SoilProblemRule>> {
  const t = await getTranslations("soilProblemRules.feedback");
  try {
    await requireAdmin();
    if (!validId(id) || typeof isActive !== "boolean")
      return { success: false, message: t("invalidInput") };
    const response = await soilProblemRulesAPI.activation(id, isActive);
    if (!response.status || !response.data?.id)
      return { success: false, message: response.message || t("actionFailed") };
    invalidate();
    return { success: true, message: response.message, data: response.data };
  } catch (error) {
    return handleActionError<SoilProblemRule>(error, t("actionFailed"));
  }
}

export async function bulkSoilProblemRules(
  action: BulkAction,
  ids: number[],
): Promise<ActionResult<BulkResult>> {
  const t = await getTranslations("soilProblemRules.feedback");
  try {
    await requireAdmin();
    if (
      !bulkActions.includes(action) ||
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 100 ||
      !ids.every(validId)
    )
      return { success: false, message: t("invalidInput") };
    const response = await soilProblemRulesAPI.bulk(action, [...new Set(ids)]);
    if (!response.status || !response.data)
      return { success: false, message: response.message || t("actionFailed") };
    invalidate();
    return { success: true, message: response.message, data: response.data };
  } catch (error) {
    return handleActionError<BulkResult>(error, t("actionFailed"));
  }
}

/** Soil problem lookup for the rule dialog (existing Soil Problems list). */
export async function searchSoilProblemOptions(
  search: string,
  page: number,
): Promise<ActionResult<SoilProblemsResponse>> {
  const t = await getTranslations("soilProblemRules.feedback");
  try {
    await requireAdmin();
    if (typeof search !== "string" || !validId(page))
      return { success: false, message: t("invalidInput") };
    const response = await soilProblemsAPI.list({
      search: search.trim().slice(0, 255),
      page,
      per_page: 10,
    });
    if (
      !response.status ||
      !Array.isArray(response.data) ||
      !response.pagination
    )
      return { success: false, message: response.message || t("loadFailed") };
    return { success: true, message: response.message, data: response };
  } catch (error) {
    return handleActionError<SoilProblemsResponse>(error, t("loadFailed"));
  }
}

/** Verified, active knowledge sources for the rule dialog. */
export async function searchKnowledgeSourceOptions(
  keyword: string,
  page: number,
): Promise<ActionResult<KnowledgeSourcesListResponse>> {
  const t = await getTranslations("soilProblemRules.feedback");
  try {
    await requireAdmin();
    if (typeof keyword !== "string" || !validId(page))
      return { success: false, message: t("invalidInput") };
    const response = await knowledgeSourcesAPI.list({
      keyword: keyword.trim().slice(0, 150),
      is_active: 1,
      verification_status: "verified",
      page,
      per_page: 10,
    });
    if (
      !response.status ||
      !Array.isArray(response.data) ||
      !response.pagination
    )
      return { success: false, message: response.message || t("loadFailed") };
    return { success: true, message: response.message, data: response };
  } catch (error) {
    return handleActionError<KnowledgeSourcesListResponse>(
      error,
      t("loadFailed"),
    );
  }
}
