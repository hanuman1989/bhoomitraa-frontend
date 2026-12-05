import "server-only";
import { apiRequest } from "@/lib/api/request";
import type { ApiParams, ApiResponse } from "@/types/api";
import type {
  BulkAction,
  BulkResult,
  CoverageReport,
  RuleBuilderOptions,
  SoilProblemRule,
  SoilProblemRuleInput,
  SoilProblemRuleUpdate,
  SoilProblemRulesResponse,
  VerificationAction,
} from "@/types/admin/soilProblemRule";

const endpoint = "/admin/soil-problem-rules";

export const soilProblemRulesAPI = {
  list: (params: ApiParams = {}) =>
    apiRequest<SoilProblemRulesResponse>(endpoint, { params }),
  builderOptions: () =>
    apiRequest<ApiResponse<RuleBuilderOptions>>(`${endpoint}/builder-options`),
  coverage: () =>
    apiRequest<ApiResponse<CoverageReport>>(`${endpoint}/coverage`),
  show: (id: number) =>
    apiRequest<ApiResponse<SoilProblemRule>>(`${endpoint}/${id}`),
  create: (data: SoilProblemRuleInput) =>
    apiRequest<ApiResponse<SoilProblemRule>>(endpoint, {
      method: "POST",
      data,
    }),
  update: (id: number, data: SoilProblemRuleInput) =>
    apiRequest<ApiResponse<SoilProblemRuleUpdate>>(`${endpoint}/${id}`, {
      method: "PUT",
      data,
    }),
  delete: (id: number) =>
    apiRequest<ApiResponse<null>>(`${endpoint}/${id}`, { method: "DELETE" }),
  verification: (id: number, status: VerificationAction, reason: string) =>
    apiRequest<ApiResponse<SoilProblemRule>>(`${endpoint}/${id}/verification`, {
      method: "POST",
      data: reason ? { status, reason } : { status },
    }),
  activation: (id: number, is_active: boolean) =>
    apiRequest<ApiResponse<SoilProblemRule>>(`${endpoint}/${id}/activation`, {
      method: "POST",
      data: { is_active },
    }),
  bulk: (action: BulkAction, ids: number[]) =>
    apiRequest<ApiResponse<BulkResult>>(`${endpoint}/bulk`, {
      method: "POST",
      data: { action, ids },
    }),
};
