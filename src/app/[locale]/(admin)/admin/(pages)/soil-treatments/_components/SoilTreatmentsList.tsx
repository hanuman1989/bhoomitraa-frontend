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
  LeafIcon,
  MapLayersIcon,
  FlaskConicalIcon,
  UserRoundCheckIcon,
} from "@/icons";
import type { SoilTreatmentsResponse } from "@/types/admin/soilTreatment";
import SoilTreatmentStatus from "./SoilTreatmentStatus";
import SoilTreatmentActions from "./SoilTreatmentActions";

export default async function SoilTreatmentsList({
  response,
  filtered,
}: {
  response: SoilTreatmentsResponse;
  filtered: boolean;
}) {
  const t = await getTranslations("soilTreatments");
  const cell = "px-4 py-4 text-start text-sm text-gray-700 dark:text-gray-300";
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
                "treatment",
                "treatmentType",
                "timing",
                "requirements",
                "verification",
                "status",
                "sortOrder",
                "actions",
              ].map((key) => (
                <TableCell
                  key={key}
                  isHeader
                  scope="col"
                  className={`${cell} font-semibold whitespace-nowrap text-gray-950 dark:text-white`}
                >
                  {t(`table.${key}`)}
                </TableCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {response.data.map((record) => (
              <TableRow
                key={record.id}
                className="hover:bg-gray-50 dark:hover:bg-gray-800/40"
              >
                <TableCell className={`${cell} min-w-64`}>
                  <div className="flex items-center gap-3">
                    <ImagePreview
                      src={record.primary_image_url ?? ""}
                      alt={record.name}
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
                        {record.name_en ?? record.name}
                      </p>
                      {record.name_hi && (
                        <p
                          lang="hi"
                          dir="ltr"
                          className="mt-1 break-words text-gray-500 dark:text-gray-400"
                        >
                          {record.name_hi}
                        </p>
                      )}
                      {record.setup_status === "draft" && (
                        <Badge size="sm" color="light">
                          {record.setup_status_label}
                        </Badge>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className={cell}>
                  <Badge
                    color={
                      record.treatment_type === "organic" ||
                      record.treatment_type === "biological"
                        ? "success"
                        : "primary"
                    }
                    startIcon={
                      record.treatment_type === "organic" ? (
                        <LeafIcon className="size-4" aria-hidden="true" />
                      ) : (
                        <MapLayersIcon className="size-4" aria-hidden="true" />
                      )
                    }
                  >
                    {record.treatment_type_label}
                  </Badge>
                </TableCell>
                <TableCell className={cell}>
                  {record.formatted_timing_label}
                </TableCell>
                <TableCell className={`${cell} space-y-2 whitespace-nowrap`}>
                  {record.requires_soil_test && (
                    <p className="flex items-center gap-2">
                      <FlaskConicalIcon aria-hidden="true" className="size-4" />
                      {t("fields.requires_soil_test")}
                    </p>
                  )}
                  {record.requires_expert_review && (
                    <p className="flex items-center gap-2">
                      <UserRoundCheckIcon
                        aria-hidden="true"
                        className="size-4"
                      />
                      {t("fields.requires_expert_review")}
                    </p>
                  )}
                  {!record.requires_soil_test &&
                    !record.requires_expert_review &&
                    t("none")}
                </TableCell>
                <TableCell className={cell}>
                  <Badge
                    color={
                      record.verification_status === "verified"
                        ? "success"
                        : record.verification_status === "rejected"
                          ? "error"
                          : "warning"
                    }
                  >
                    {record.verification_status_label}
                  </Badge>
                </TableCell>
                <TableCell className={cell}>
                  <SoilTreatmentStatus record={record} />
                </TableCell>
                <TableCell className={cell}>{record.sort_order}</TableCell>
                <TableCell className={cell}>
                  <SoilTreatmentActions record={record} />
                </TableCell>
              </TableRow>
            ))}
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
