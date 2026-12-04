import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth/dal";
import { soilAssessmentTypesAPI } from "@/lib/apis/admin/soilAssessmentTypes";
import { handleActionError } from "@/lib/api/handleActionError";
import { ApiError } from "@/lib/api/ApiError";
import { soilAssessmentCategories } from "@/types/soilAssessment";
import type { SoilAssessmentTypesResponse } from "@/types/admin/soilAssessmentType";
import type { PageProps } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { CheckCircleIcon, FlaskConicalIcon } from "@/icons";
import ImagePreview from "@/components/common/ImagePreview";
import Badge from "@/components/admin/ui/badge/Badge";
import UrlPagination from "@/components/admin/common/UrlPagination";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/admin/ui/table";
import SoilAssessmentTypeActions from "./SoilAssessmentTypeActions";
import SoilAssessmentTypeFilters from "./SoilAssessmentTypeFilters";
export default async function SoilAssessmentTypeContent({
  searchParams,
}: PageProps) {
  const t = await getTranslations("soilAssessmentTypes"),
    params = await searchParams;
  const value = (key: string) => {
    const item = params[key];
    return Array.isArray(item) ? (item[0] ?? "") : (item ?? "");
  };
  const filters = {
    keyword: value("keyword").trim().slice(0, 150),
    assessment_type:
      soilAssessmentCategories.find(
        (category) => category === value("assessment_type"),
      ) ?? "",
    status: ["0", "1"].includes(value("status")) ? value("status") : "",
  };
  const page = Number(value("page"));
  let response: SoilAssessmentTypesResponse;
  try {
    await requireAdmin();
    response = await soilAssessmentTypesAPI.list({
      ...filters,
      page: Number.isSafeInteger(page) && page > 0 ? page : 1,
      per_page: 15,
    });
    if (
      !response.status ||
      !Array.isArray(response.data) ||
      !response.pagination
    )
      throw new ApiError("Invalid soil assessment options response", 502);
  } catch (error) {
    const failure = await handleActionError(error, t("loadFailed"));
    return (
      <p
        role="alert"
        className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-xl p-5"
      >
        {failure.message}
      </p>
    );
  }
  const cell = "px-6 py-4 text-start text-sm text-gray-700 dark:text-gray-300";
  const filtered = Object.values(filters).some((value) => value !== "");
  return (
    <div className="min-w-0">
      <SoilAssessmentTypeFilters
        key={JSON.stringify(params)}
        initial={filters}
      />
      <section
        className="shadow-theme-xs overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
        aria-label={t("title")}
      >
        <div className="custom-scrollbar overflow-x-auto">
          <Table>
            <caption className="sr-only">{t("description")}</caption>
            <TableHeader className="border-b border-gray-200 bg-gray-100/70 dark:border-gray-800 dark:bg-gray-800">
              <TableRow>
                {[
                  "image",
                  "assessment_type",
                  "title",
                  "hindiTitle",
                  "slug",
                  "sort_order",
                  "status",
                  "actions",
                ].map((key) => (
                  <TableCell
                    key={key}
                    isHeader
                    scope="col"
                    className="px-6 py-3 text-start text-sm font-semibold whitespace-nowrap text-gray-900 dark:text-gray-100"
                  >
                    {t(`fields.${key}`)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
              {response.data.map((option) => (
                <TableRow
                  key={option.id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800/40"
                >
                  <TableCell className={cell}>
                    {option.image_url ? (
                      <ImagePreview
                        src={option.image_url}
                        alt={option.title ?? ""}
                        width={40}
                        height={40}
                        className="size-10 max-w-none rounded-lg object-cover"
                      />
                    ) : (
                      <span className="flex size-10 items-center justify-center rounded-lg bg-gray-100 text-gray-400 dark:bg-gray-800">
                        <FlaskConicalIcon
                          aria-hidden="true"
                          className="size-5"
                        />
                        <span className="sr-only">{t("unavailable")}</span>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className={`${cell} min-w-36`}>
                    {t(`categories.${option.assessment_type}`)}
                  </TableCell>
                  <TableCell className={`${cell} min-w-40 font-semibold`}>
                    <Link
                      href={`/admin/soil-assessment-types/${option.id}`}
                      className="hover:text-brand-600 dark:hover:text-brand-300 text-gray-900 dark:text-gray-100"
                    >
                      {option.translations.en?.title ??
                        option.title ??
                        t("unavailable")}
                    </Link>
                  </TableCell>
                  <TableCell className={`${cell} min-w-36`}>
                    <span lang="hi">
                      {option.translations.hi?.title ?? t("unavailable")}
                    </span>
                  </TableCell>
                  <TableCell className={cell}>
                    <span className="inline-flex rounded-full bg-gray-100 px-3 py-1 font-medium whitespace-nowrap dark:bg-gray-800">
                      {option.slug}
                    </span>
                  </TableCell>
                  <TableCell className={cell}>{option.sort_order}</TableCell>
                  <TableCell className={cell}>
                    <Badge
                      color={option.status ? "success" : "light"}
                      startIcon={
                        option.status ? (
                          <CheckCircleIcon
                            aria-hidden="true"
                            className="block size-4 shrink-0"
                          />
                        ) : undefined
                      }
                    >
                      {t(option.status ? "active" : "inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className={cell}>
                    <SoilAssessmentTypeActions option={option} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!response.data.length && (
          <div className="px-5 py-12 text-center">
            <FlaskConicalIcon
              aria-hidden="true"
              className="mx-auto mb-3 size-10 text-gray-400"
            />
            <p className="font-medium text-gray-800 dark:text-gray-200">
              {t(filtered ? "emptyFiltered" : "empty")}
            </p>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              {t(filtered ? "emptyFilteredHelp" : "emptyHelp")}
            </p>
          </div>
        )}
      </section>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-gray-700 dark:text-gray-300">
          {t("results", {
            from: response.pagination.from ?? 0,
            to: response.pagination.to ?? 0,
            total: response.pagination.total,
          })}
        </p>
        <UrlPagination
          currentPage={response.pagination.current_page}
          totalPages={response.pagination.last_page}
        />
      </div>
    </div>
  );
}
