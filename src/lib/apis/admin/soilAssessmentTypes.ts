import "server-only";
import { apiRequest } from "@/lib/api/request";
import type { ApiParams, ApiResponse } from "@/types/api";
import type {
  SoilAssessmentType,
  SoilAssessmentTypeInput,
  SoilAssessmentTypesResponse,
} from "@/types/admin/soilAssessmentType";
const endpoint = "/admin/soil-assessment-types";
export const soilAssessmentTypesAPI = {
  list: (params: ApiParams = {}) =>
    apiRequest<SoilAssessmentTypesResponse>(endpoint, { params }),
  show: (id: number) =>
    apiRequest<ApiResponse<SoilAssessmentType>>(`${endpoint}/${id}`),
  create: (data: SoilAssessmentTypeInput) =>
    apiRequest<ApiResponse<SoilAssessmentType>>(endpoint, {
      method: "POST",
      data,
    }),
  update: (id: number, data: Partial<SoilAssessmentTypeInput>) =>
    apiRequest<ApiResponse<SoilAssessmentType>>(`${endpoint}/${id}`, {
      method: "PATCH",
      data,
    }),
  image: (id: number, data: FormData) =>
    apiRequest<ApiResponse<SoilAssessmentType>>(`${endpoint}/${id}/image`, {
      method: "POST",
      data,
    }),
  delete: (id: number) =>
    apiRequest<ApiResponse<null>>(`${endpoint}/${id}`, { method: "DELETE" }),
};
