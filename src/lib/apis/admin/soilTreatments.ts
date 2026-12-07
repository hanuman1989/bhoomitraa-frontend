import "server-only";
import { apiRequest } from "@/lib/api/request";
import type { ApiParams, ApiResponse, PaginatedResponse } from "@/types/api";
import type { SoilProblemVerification } from "@/types/admin/soilProblem";
import type {
  SoilTreatment,
  SoilTreatmentConfiguration,
  SoilTreatmentStatistics,
  SoilTreatmentsResponse,
  TreatmentBasicInput,
  TreatmentRelationsInput,
  SoilTreatmentTranslation,
  TreatmentFertilizer,
} from "@/types/admin/soilTreatment";

const endpoint = "/admin/soil-treatments";
export const soilTreatmentsAPI = {
  list: (params: ApiParams = {}) =>
    apiRequest<SoilTreatmentsResponse>(endpoint, { params }),
  configuration: () =>
    apiRequest<ApiResponse<SoilTreatmentConfiguration>>(
      `${endpoint}/configuration`,
    ),
  statistics: () =>
    apiRequest<ApiResponse<SoilTreatmentStatistics>>(`${endpoint}/statistics`),
  fertilizerOptions: (params: ApiParams = {}) =>
    apiRequest<PaginatedResponse<TreatmentFertilizer>>(
      `${endpoint}/fertilizer-options`,
      { params },
    ),
  show: (id: number) =>
    apiRequest<ApiResponse<SoilTreatment>>(`${endpoint}/${id}`),
  review: (id: number) =>
    apiRequest<ApiResponse<SoilTreatment>>(`${endpoint}/${id}/review`),
  createBasic: (data: TreatmentBasicInput) =>
    apiRequest<ApiResponse<SoilTreatment>>(`${endpoint}/step-1`, {
      method: "POST",
      data,
    }),
  updateBasic: (
    id: number,
    data: TreatmentBasicInput,
    expected_updated_at: string,
  ) =>
    apiRequest<ApiResponse<SoilTreatment>>(`${endpoint}/${id}/step-1`, {
      method: "PATCH",
      data: { ...data, expected_updated_at },
    }),
  saveImages: (id: number, data: FormData) => {
    data.set("_method", "PATCH");
    return apiRequest<ApiResponse<SoilTreatment>>(`${endpoint}/${id}/step-2`, {
      method: "POST",
      data,
    });
  },
  saveTranslations: (
    id: number,
    translations: Record<string, SoilTreatmentTranslation>,
    expected_updated_at: string,
  ) =>
    apiRequest<ApiResponse<SoilTreatment>>(`${endpoint}/${id}/step-3`, {
      method: "PATCH",
      data: { translations, expected_updated_at },
    }),
  saveRelations: (
    id: number,
    data: TreatmentRelationsInput,
    expected_updated_at: string,
  ) =>
    apiRequest<ApiResponse<SoilTreatment>>(`${endpoint}/${id}/step-4`, {
      method: "PATCH",
      data: { ...data, expected_updated_at },
    }),
  finalize: (id: number, expected_updated_at: string) =>
    apiRequest<ApiResponse<SoilTreatment>>(`${endpoint}/${id}/finalize`, {
      method: "POST",
      data: { expected_updated_at },
    }),
  updateStatus: (id: number, is_active: boolean, expected_updated_at: string) =>
    apiRequest<ApiResponse<SoilTreatment>>(`${endpoint}/${id}/status`, {
      method: "PATCH",
      data: { is_active, expected_updated_at },
    }),
  updateVerification: (
    id: number,
    verification_status: SoilProblemVerification,
    expected_updated_at: string,
  ) =>
    apiRequest<ApiResponse<SoilTreatment>>(
      `${endpoint}/${id}/verification-status`,
      { method: "PATCH", data: { verification_status, expected_updated_at } },
    ),
  delete: (id: number, expected_updated_at: string) =>
    apiRequest<ApiResponse<null>>(`${endpoint}/${id}`, {
      method: "DELETE",
      params: { expected_updated_at },
    }),
};
