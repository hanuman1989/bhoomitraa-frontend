import { getTranslations } from "next-intl/server";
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
import {
  CheckCircleIcon,
  MapLayersIcon,
  FlaskConicalIcon,
  LeafIcon,
  DropletsIcon,
  TimeIcon,
} from "@/icons";
import type { SoilProblemsResponse } from "@/types/admin/soilProblem";
import SoilProblemStatus from "./SoilProblemStatus";
import SoilProblemActions from "./SoilProblemActions";

export default async function SoilProblemList({
  response,
  filtered,
}: {
  response: SoilProblemsResponse;
  filtered: boolean;
}) {
  const t = await getTranslations("soilProblems");
  const cell = "px-5 py-4 text-start text-sm text-gray-700 dark:text-gray-300";
  return (
    <section
      aria-label={t("title")}
      className="shadow-theme-xs rounded-xl border border-gray-200 bg-white p-3 sm:p-4 dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="custom-scrollbar overflow-x-auto">
        <Table>
          <caption className="sr-only">{t("description")}</caption>
          <TableHeader className="bg-brand-25 border-b border-gray-200 dark:border-gray-700 dark:bg-gray-800">
            <TableRow>
              {[
                "problem",
                "problemType",
                "priority",
                "verification",
                "status",
                "sortOrder",
                "actions",
              ].map((key) => (
                <TableCell
                  key={key}
                  isHeader
                  scope="col"
                  className="px-5 py-4 text-start text-sm font-semibold whitespace-nowrap text-gray-950 dark:text-white"
                >
                  {t(`table.${key}`)}
                </TableCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {response.data.map((problem) => {
              const TypeIcon =
                problem.problem_type === "water"
                  ? DropletsIcon
                  : problem.problem_type === "nutrient" ||
                      problem.problem_type === "biological"
                    ? LeafIcon
                    : problem.problem_type === "chemical" ||
                        problem.problem_type === "contamination"
                      ? FlaskConicalIcon
                      : MapLayersIcon;
              return (
                <TableRow
                  key={problem.id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800/40"
                >
                  <TableCell className={`${cell} min-w-64`}>
                    <div className="flex items-center gap-3">
                      <ImagePreview
                        src={problem.image_url ?? ""}
                        alt={problem.name_en ?? problem.name ?? ""}
                        width={64}
                        height={48}
                        className="h-12 w-16 shrink-0 rounded-lg object-cover"
                      />
                      <div className="max-w-80 min-w-0">
                        <p
                          lang="en"
                          dir="ltr"
                          className="font-semibold break-words text-gray-950 dark:text-white"
                        >
                          {problem.name_en ?? t("unavailable")}
                        </p>
                        <p
                          lang="hi"
                          dir="ltr"
                          className="mt-1 break-words text-gray-500 dark:text-gray-400"
                        >
                          {problem.name_hi ?? t("unavailable")}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className={cell}>
                    <Badge
                      color={
                        problem.problem_type === "nutrient" ||
                        problem.problem_type === "biological"
                          ? "success"
                          : problem.problem_type === "physical"
                            ? "primary"
                            : "info"
                      }
                      startIcon={
                        <TypeIcon aria-hidden="true" className="block size-4" />
                      }
                    >
                      {problem.problem_type_label}
                    </Badge>
                  </TableCell>
                  <TableCell className={cell}>
                    <Badge
                      color={
                        problem.default_priority === "critical" ||
                        problem.default_priority === "high"
                          ? "error"
                          : problem.default_priority === "medium"
                            ? "warning"
                            : "light"
                      }
                    >
                      {problem.default_priority_label}
                    </Badge>
                  </TableCell>
                  <TableCell className={cell}>
                    <Badge
                      color={
                        problem.verification_status === "verified"
                          ? "success"
                          : problem.verification_status === "rejected"
                            ? "error"
                            : problem.verification_status === "outdated"
                              ? "warning"
                              : "light"
                      }
                      startIcon={
                        problem.verification_status === "verified" ? (
                          <CheckCircleIcon
                            aria-hidden="true"
                            className="block size-4"
                          />
                        ) : (
                          <TimeIcon
                            aria-hidden="true"
                            className="block size-4"
                          />
                        )
                      }
                    >
                      {problem.verification_status_label}
                    </Badge>
                  </TableCell>
                  <TableCell className={cell}>
                    <SoilProblemStatus problem={problem} />
                  </TableCell>
                  <TableCell className={cell}>{problem.sort_order}</TableCell>
                  <TableCell className={cell}>
                    <SoilProblemActions problem={problem} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {!response.data.length && (
        <div className="px-5 py-12 text-center">
          <MapLayersIcon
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
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 px-2 pb-2">
        <p className="text-sm text-gray-600 dark:text-gray-400">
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
    </section>
  );
}
