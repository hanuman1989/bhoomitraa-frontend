import "server-only";
import { apiRequest } from "@/lib/api/request";
import type { ApiParams, ApiResponse } from "@/types/api";
import type {
  SoilTestStandard,
  SoilTestStandardAction,
  SoilTestStandardOptions,
  SoilTestStandardPayload,
  SoilTestStandardsResponse,
  StandardImpact,
} from "@/types/admin/soilTestStandard";

const endpoint = "/admin/soil-test-standards";
export const soilTestStandardsAPI = {
  list: (params: ApiParams = {}) =>
    apiRequest<SoilTestStandardsResponse>(endpoint, { params }),
  options: () =>
    apiRequest<ApiResponse<SoilTestStandardOptions>>(`${endpoint}/options`),
  show: (id: number) =>
    apiRequest<ApiResponse<SoilTestStandard>>(`${endpoint}/${id}`),
  create: (data: SoilTestStandardPayload) =>
    apiRequest<ApiResponse<SoilTestStandard>>(endpoint, {
      method: "POST",
      data,
    }),
  update: (id: number, data: SoilTestStandardPayload) =>
    apiRequest<ApiResponse<SoilTestStandard>>(`${endpoint}/${id}`, {
      method: "PUT",
      data,
    }),
  /** The recommendations that use the standard; read before a change. */
  impact: (id: number) =>
    apiRequest<ApiResponse<StandardImpact>>(`${endpoint}/${id}/impact`),
  delete: (id: number) =>
    apiRequest<ApiResponse<null>>(`${endpoint}/${id}`, { method: "DELETE" }),
  /** verify, unverify, activate or deactivate; none takes a body. */
  run: (id: number, action: SoilTestStandardAction) =>
    apiRequest<ApiResponse<SoilTestStandard>>(`${endpoint}/${id}/${action}`, {
      method: "POST",
    }),
};
