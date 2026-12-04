import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { seedsAPI } from "@/lib/apis/admin/seeds";
import {
  getTimelineOptions,
  getTimelineSelections,
} from "@/lib/apis/admin/cropStageTimelines";
import { handleActionError } from "@/lib/api/handleActionError";
import { ApiError } from "@/lib/api/ApiError";
import type {
  SeedFilters,
  MaterialType,
  SeedOptions,
  SeedsResponse,
} from "@/types/admin/seed";
import type {
  TimelineChoices,
  TimelineSelections,
} from "@/types/admin/cropStageTimeline";
import type { PageProps } from "@/types/api";
import SeedsFilters from "./SeedsFilters";
import SeedsList from "./SeedsList";
export default async function SeedsContent({ searchParams }: PageProps) {
  const t = await getTranslations("seeds"),
    params = await searchParams;
  const value = (key: string) => {
    const raw = params[key];
    return Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "");
  };
  const id = (key: string) =>
    Number.isSafeInteger(Number(value(key))) && Number(value(key)) > 0
      ? String(Number(value(key)))
      : "";
  let loaded: {
    filters: SeedFilters;
    options: SeedOptions;
    result: SeedsResponse;
    choices: TimelineChoices;
    selections: TimelineSelections;
  };
  try {
    await requireAdmin();
    const registry = await seedsAPI.options();
    if (!registry.status || !registry.data)
      throw new ApiError(t("feedback.loadFailed"), 502);
    const filters: SeedFilters = {
      keyword: value("keyword").trim().slice(0, 150),
      crop_id: id("crop_id"),
      crop_variety_id: id("crop_id") ? id("crop_variety_id") : "",
      material_type: (registry.data.material_types.find(
        (item) => item.value === value("material_type"),
      )?.value ?? "") as MaterialType | "",
      is_active:
        value("is_active") === "0"
          ? "0"
          : value("is_active") === "1"
            ? "1"
            : "",
    };
    const [response, crop, variety] = await Promise.all([
      seedsAPI.list({
        ...filters,
        page: Number(id("page")) || 1,
        per_page: 15,
      }),
      getTimelineOptions("crop", null, false),
      filters.crop_id
        ? getTimelineOptions("variety", Number(filters.crop_id), false)
        : undefined,
    ]);
    if (
      !response.status ||
      !Array.isArray(response.data) ||
      !response.pagination
    )
      throw new ApiError(t("feedback.loadFailed"), 502);
    if (response.pagination.current_page > response.pagination.last_page)
      redirect({
        href: {
          pathname: "/admin/seeds",
          query: {
            ...params,
            page: Math.max(1, response.pagination.last_page),
          },
        },
        locale: await getLocale(),
      });
    const choices = { crop, variety },
      selections = await getTimelineSelections(choices, {
        crop: filters.crop_id ? Number(filters.crop_id) : null,
        variety: filters.crop_variety_id
          ? Number(filters.crop_variety_id)
          : null,
      });
    loaded = {
      filters,
      options: registry.data,
      result: response,
      choices,
      selections,
    };
  } catch (error) {
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return (
      <p
        role="alert"
        className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-xl p-5"
      >
        {failure.message}
      </p>
    );
  }
  return (
    <div className="space-y-5">
      <SeedsFilters
        key={JSON.stringify(params)}
        initialFilters={loaded.filters}
        options={loaded.options}
        choices={loaded.choices}
        selections={loaded.selections}
      />
      <SeedsList
        result={loaded.result}
        filtered={Object.values(loaded.filters).some(Boolean)}
      />
    </div>
  );
}
