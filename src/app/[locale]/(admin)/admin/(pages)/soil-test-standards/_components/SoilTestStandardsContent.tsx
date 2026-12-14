import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { soilTestStandardsAPI } from "@/lib/apis/admin/soilTestStandards";
import { handleActionError } from "@/lib/api/handleActionError";
import { ApiError } from "@/lib/api/ApiError";
import type { PageProps } from "@/types/api";
import type {
  SoilTestStandardFilters,
  SoilTestStandardOptions,
  SoilTestStandardsResponse,
} from "@/types/admin/soilTestStandard";
import SoilTestStandardsFilters from "./SoilTestStandardsFilters";
import SoilTestStandardsList from "./SoilTestStandardsList";
import SoilTestStandardLoadError from "./SoilTestStandardLoadError";

const STATUSES = ["active", "inactive", "verified", "unverified"] as const;

/** Reads the URL filters, keeping only values the options allow. */
function readFilters(
  params: Record<string, string | string[] | undefined>,
  options: SoilTestStandardOptions,
): SoilTestStandardFilters {
  const value = (key: string) => {
    const raw = params[key];
    return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
  };
  const parameter = value("parameter_code"),
    region = value("region_id"),
    status = value("status");
  return {
    parameter_code: options.parameters.some((item) => item.code === parameter)
      ? parameter
      : "",
    region_id: options.states.some((state) => String(state.id) === region)
      ? region
      : "",
    status: STATUSES.find((item) => item === status) ?? "",
    search: value("search").slice(0, 100),
  };
}

export default async function SoilTestStandardsContent({
  searchParams,
}: PageProps) {
  const t = await getTranslations("soilTestStandards"),
    params = await searchParams;
  const page = Number(params.page);
  let options: SoilTestStandardOptions,
    filters: SoilTestStandardFilters,
    result: SoilTestStandardsResponse;
  try {
    await requireAdmin();
    const optionsResponse = await soilTestStandardsAPI.options();
    if (!optionsResponse.status || !optionsResponse.data)
      throw new ApiError(t("feedback.loadFailed"), 502);
    options = optionsResponse.data;
    filters = readFilters(params, options);
    result = await soilTestStandardsAPI.list({
      ...filters,
      page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    });
    if (!result.status || !Array.isArray(result.data) || !result.pagination)
      throw new ApiError(t("feedback.loadFailed"), 502);
  } catch (error: unknown) {
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return <SoilTestStandardLoadError message={failure.message} />;
  }
  if (result.pagination.current_page > result.pagination.last_page)
    redirect({
      href: {
        pathname: "/admin/soil-test-standards",
        query: { ...params, page: Math.max(1, result.pagination.last_page) },
      },
      locale: await getLocale(),
    });
  return (
    <div className="min-w-0 space-y-5">
      <SoilTestStandardsFilters
        key={JSON.stringify(filters)}
        initialFilters={filters}
        options={options}
      />
      <SoilTestStandardsList
        result={result}
        filtered={Object.values(filters).some((value) => value !== "")}
      />
    </div>
  );
}
