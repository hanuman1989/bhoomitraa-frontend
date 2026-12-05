import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { soilProblemsAPI } from "@/lib/apis/admin/soilProblems";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";
import type { PageProps } from "@/types/api";
import type {
  SoilProblemConfiguration,
  SoilProblemFilters as Filters,
  SoilProblemsResponse,
} from "@/types/admin/soilProblem";
import SoilProblemFilters from "./SoilProblemFilters";
import SoilProblemList from "./SoilProblemList";
import SoilProblemLoadError from "./SoilProblemLoadError";

export default async function SoilProblemsContent({ searchParams }: PageProps) {
  const t = await getTranslations("soilProblems"),
    params = await searchParams;
  const value = (key: string) => {
    const item = params[key];
    return Array.isArray(item) ? (item[0] ?? "") : (item ?? "");
  };
  let configuration: SoilProblemConfiguration,
    response: SoilProblemsResponse,
    filters: Filters;
  try {
    await requireAdmin();
    const options = await soilProblemsAPI.options();
    if (!options.status || !options.data)
      throw new ApiError("Invalid soil problem configuration", 502);
    configuration = options.data;
    filters = {
      search: value("search").slice(0, 255),
      problem_type:
        configuration.problem_types.find(
          (option) => option.value === value("problem_type"),
        )?.value ?? "",
      verification_status:
        configuration.verification_statuses.find(
          (option) => option.value === value("verification_status"),
        )?.value ?? "",
      is_active:
        value("is_active") === "0"
          ? "0"
          : value("is_active") === "1"
            ? "1"
            : "",
    };
    const page = Number(value("page"));
    response = await soilProblemsAPI.list({
      ...filters,
      page: Number.isSafeInteger(page) && page > 0 ? page : 1,
      per_page: 15,
    });
    if (
      !response.status ||
      !Array.isArray(response.data) ||
      !response.pagination
    )
      throw new ApiError("Invalid soil problem list", 502);
  } catch (error) {
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return <SoilProblemLoadError message={failure.message} />;
  }
  return (
    <div className="min-w-0">
      <SoilProblemFilters initial={filters} configuration={configuration} />
      <SoilProblemList
        response={response}
        filtered={Object.values(filters).some((value) => value !== "")}
      />
    </div>
  );
}
