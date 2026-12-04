import "server-only";
import { apiRequest } from "@/lib/api/request";
import type { ApiParams, ApiResponse } from "@/types/api";
import type { Seed, SeedOptions, SeedsResponse } from "@/types/admin/seed";
const endpoint = "/admin/seeds";
export const seedsAPI = {
  list: (params: ApiParams = {}) =>
    apiRequest<SeedsResponse>(endpoint, { params }),
  options: () => apiRequest<ApiResponse<SeedOptions>>(endpoint + "/options"),
  show: (id: number) => apiRequest<ApiResponse<Seed>>(endpoint + "/" + id),
  create: (data: FormData) =>
    apiRequest<ApiResponse<Seed>>(endpoint, { method: "POST", data }),
  update: (id: number, data: FormData) => {
    data.set("_method", "PATCH");
    return apiRequest<ApiResponse<Seed>>(endpoint + "/" + id, {
      method: "POST",
      data,
    });
  },
  updateStatus: (id: number, is_active: boolean) =>
    apiRequest<ApiResponse<Seed>>(endpoint + "/" + id + "/status", {
      method: "PATCH",
      data: { is_active },
    }),
  delete: (id: number) =>
    apiRequest<ApiResponse<null>>(endpoint + "/" + id, { method: "DELETE" }),
};
