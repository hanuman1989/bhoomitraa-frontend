import "server-only";
import { apiRequest } from "@/lib/api/request";
import type { ApiParams, ApiResponse } from "@/types/api";
import type {
  FertilizerRecommendation,
  FertilizerRecommendationPayload,
  FertilizerRecommendationsResponse,
  FertilizerRecommendationOptions,
  FertilizerRecommendationConfiguration,
  FertilizerRecommendationStatistics,
} from "@/types/admin/fertilizerRecommendation";

const endpoint = "/admin/fertilizer-recommendations";
export const fertilizerRecommendationsAPI = {
  configuration: () =>
    apiRequest<ApiResponse<FertilizerRecommendationConfiguration>>(
      `${endpoint}/configuration`,
    ),
  statistics: () =>
    apiRequest<ApiResponse<FertilizerRecommendationStatistics>>(
      `${endpoint}/statistics`,
    ),
  options: () =>
    apiRequest<ApiResponse<FertilizerRecommendationOptions>>(
      `${endpoint}/options`,
    ),
  list: (params: ApiParams = {}) =>
    apiRequest<FertilizerRecommendationsResponse>(endpoint, { params }),
  show: (id: number) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(`${endpoint}/${id}`),
  create: (data: FertilizerRecommendationPayload) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(endpoint, {
      method: "POST",
      data,
    }),
  update: (id: number, data: FertilizerRecommendationPayload) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(`${endpoint}/${id}`, {
      method: "PATCH",
      data,
    }),
  updateStatus: (id: number, is_active: boolean) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(
      `${endpoint}/${id}/status`,
      {
        method: "PATCH",
        data: { is_active },
      },
    ),
  delete: (id: number) =>
    apiRequest<ApiResponse<null>>(`${endpoint}/${id}`, { method: "DELETE" }),
  updateVerification: (id: number, is_verified: boolean) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(
      `${endpoint}/${id}/verification-status`,
      { method: "PATCH", data: { is_verified } },
    ),
  duplicate: (id: number) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(
      `${endpoint}/${id}/duplicate`,
      { method: "POST" },
    ),
};
