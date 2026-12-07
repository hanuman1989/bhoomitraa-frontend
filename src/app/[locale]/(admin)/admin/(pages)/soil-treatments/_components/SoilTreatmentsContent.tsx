import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { soilTreatmentsAPI } from "@/lib/apis/admin/soilTreatments";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";
import type { PageProps } from "@/types/api";
import type {
  SoilTreatmentConfiguration,
  SoilTreatmentStatistics as Statistics,
  SoilTreatmentFilters,
  SoilTreatmentsResponse,
} from "@/types/admin/soilTreatment";
import SoilTreatmentFiltersForm from "./SoilTreatmentFilters";
import SoilTreatmentStatistics from "./SoilTreatmentStatistics";
import SoilTreatmentsList from "./SoilTreatmentsList";
import SoilTreatmentLoadError from "./SoilTreatmentLoadError";

export default async function SoilTreatmentsContent({
  searchParams,
}: PageProps) {
  const t = await getTranslations("soilTreatments"),
    params = await searchParams;
  const value = (key: string) => {
    const item = params[key];
    return Array.isArray(item) ? (item[0] ?? "") : (item ?? "");
  };
  let configuration: SoilTreatmentConfiguration,
    statistics: Statistics,
    response: SoilTreatmentsResponse,
    filters: SoilTreatmentFilters;
  try {
    await requireAdmin();
    const [config, stats] = await Promise.all([
      soilTreatmentsAPI.configuration(),
      soilTreatmentsAPI.statistics(),
    ]);
    if (!config.status || !stats.status)
      throw new ApiError("Invalid soil treatment configuration", 502);
    configuration = config.data;
    statistics = stats.data;
    const option = (key: string, options: { value: string }[]) =>
      options.find((item) => item.value === value(key))?.value ?? "";
    filters = {
      search: value("search").slice(0, 255),
      treatment_type: option("treatment_type", configuration.treatment_types),
      application_timing: option(
        "application_timing",
        configuration.application_timings,
      ),
      verification_status: option(
        "verification_status",
        configuration.verification_statuses,
      ),
      setup_status: option("setup_status", configuration.setup_statuses),
      is_active:
        value("is_active") === "0"
          ? "0"
          : value("is_active") === "1"
            ? "1"
            : "",
    };
    const page = Number(value("page"));
    response = await soilTreatmentsAPI.list({
      ...filters,
      page: Number.isSafeInteger(page) && page > 0 ? page : 1,
      per_page: 15,
    });
    if (
      !response.status ||
      !Array.isArray(response.data) ||
      !response.pagination
    )
      throw new ApiError("Invalid soil treatment list", 502);
  } catch (error) {
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return <SoilTreatmentLoadError message={failure.message} />;
  }
  return (
    <>
      <SoilTreatmentStatistics values={statistics} />
      <SoilTreatmentFiltersForm
        initial={filters}
        configuration={configuration}
      />
      <SoilTreatmentsList
        response={response}
        filtered={Object.values(filters).some(Boolean)}
      />
    </>
  );
}
