import "server-only";
import { seasonsAPI } from "@/lib/apis/admin/seasons";
import { ApiError } from "@/lib/api/ApiError";
import type { CropSeason } from "@/types/admin/crop";

// Season Master order (name, then ID). Every page is loaded, as for categories.
export default async function loadSeasonOptions(
  activeOnly: boolean,
): Promise<CropSeason[]> {
  const seasons: CropSeason[] = [];
  let page = 1;
  let lastPage = 1;
  do {
    const response = await seasonsAPI.list({
      page,
      per_page: 100,
      status: activeOnly ? 1 : undefined,
    });
    if (
      !response.status ||
      !Array.isArray(response.data) ||
      !response.pagination
    )
      throw new ApiError("Unable to load seasons", 502);
    // Only what the selector shows reaches the client.
    seasons.push(
      ...response.data.map(({ id, slug, name, is_active, icon }) => ({
        id,
        slug,
        name,
        is_active,
        icon,
      })),
    );
    lastPage = response.pagination.last_page;
    page++;
  } while (page <= lastPage);
  return seasons;
}
