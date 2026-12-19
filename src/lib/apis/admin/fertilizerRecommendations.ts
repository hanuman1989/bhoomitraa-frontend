import "server-only";
import { apiRequest } from "@/lib/api/request";
import type { ApiParams, ApiResponse } from "@/types/api";
import type {
  FertilizerRecommendation,
  FertilizerRecommendationOptions,
  FertilizerRecommendationPayload,
  FertilizerRecommendationsResponse,
  RecommendationAction,
} from "@/types/admin/fertilizerRecommendation";

const endpoint = "/admin/fertilizer-recommendations";
export const fertilizerRecommendationsAPI = {
  list: (params: ApiParams = {}) =>
    apiRequest<FertilizerRecommendationsResponse>(endpoint, { params }),
  /** Crops, seasons, states, sources, units and every dose nutrient with its soil test levels. */
  options: () =>
    apiRequest<ApiResponse<FertilizerRecommendationOptions>>(
      `${endpoint}/options`,
    ),
  show: (id: number) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(`${endpoint}/${id}`),
  create: (data: FertilizerRecommendationPayload) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(endpoint, {
      method: "POST",
      data,
    }),
  /** Sends the whole form; a missing knowledge_source_id clears the source. */
  update: (id: number, data: FertilizerRecommendationPayload) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(`${endpoint}/${id}`, {
      method: "PUT",
      data,
    }),
  delete: (id: number) =>
    apiRequest<ApiResponse<null>>(`${endpoint}/${id}`, { method: "DELETE" }),
  /** verify, unverify, activate, deactivate or duplicate; none takes a body. */
  run: (id: number, action: RecommendationAction) =>
    apiRequest<ApiResponse<FertilizerRecommendation>>(
      `${endpoint}/${id}/${action}`,
      { method: "POST" },
    ),
};
