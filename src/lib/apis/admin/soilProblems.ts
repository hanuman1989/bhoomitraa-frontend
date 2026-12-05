import "server-only";
import { apiRequest } from "@/lib/api/request";
import type { ApiParams, ApiResponse } from "@/types/api";
import type {
  SoilProblem,
  SoilProblemConfiguration,
  SoilProblemInput,
  SoilProblemsResponse,
} from "@/types/admin/soilProblem";

const endpoint = "/admin/soil-problems";

export const soilProblemsAPI = {
  list: (params: ApiParams = {}) =>
    apiRequest<SoilProblemsResponse>(endpoint, { params }),
  options: () =>
    apiRequest<ApiResponse<SoilProblemConfiguration>>(`${endpoint}/options`),
  show: (id: number) =>
    apiRequest<ApiResponse<SoilProblem>>(`${endpoint}/${id}`),
  create: (data: SoilProblemInput | FormData) =>
    apiRequest<ApiResponse<SoilProblem>>(endpoint, { method: "POST", data }),
  update: (id: number, data: SoilProblemInput | FormData) => {
    if (data instanceof FormData) data.set("_method", "PATCH");
    return apiRequest<ApiResponse<SoilProblem>>(`${endpoint}/${id}`, {
      method: data instanceof FormData ? "POST" : "PATCH",
      data,
    });
  },
  updateStatus: (id: number, is_active: boolean) =>
    apiRequest<ApiResponse<SoilProblem>>(`${endpoint}/${id}/status`, {
      method: "PATCH",
      data: { is_active },
    }),
  delete: (id: number) =>
    apiRequest<ApiResponse<null>>(`${endpoint}/${id}`, { method: "DELETE" }),
};
