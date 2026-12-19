import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LeafIcon, PlusIcon } from "@/icons";
import Badge from "@/components/admin/ui/badge/Badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/admin/ui/table";
import UrlPagination from "@/components/admin/common/UrlPagination";
import type { CropStagesListResponse } from "@/types/admin/cropStage";
import CropStageRowActions from "./CropStageRowActions";

export default function CropStagesList({
  result,
  filtered,
  returnQuery = "",
  cropId = "",
}: {
  result: CropStagesListResponse;
  filtered: boolean;
  returnQuery?: string;
  cropId?: string;
}) {
  const t = useTranslations("cropStages");
  const builder = useTranslations("stageTimelineBuilder");
  const query = returnQuery ? `?${returnQuery}` : "";
  const cell = "px-5 py-4 text-start text-sm text-gray-700 dark:text-gray-300";
  return (
    <section
      aria-labelledby="stage-list-title"
      className="shadow-theme-xs overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2
            id="stage-list-title"
            className="text-xl font-semibold text-gray-900 md:text-2xl dark:text-white"
          >
            {t("listTitle")}
          </h2>
          <Badge color="success">
            {t("count", { count: result.pagination.total })}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={{
              pathname: "/admin/crop-stage-timeline-builders",
              query: cropId ? { crop_id: cropId } : {},
            }}
            className="focus-visible:outline-brand-500 inline-flex h-9 items-center gap-2 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            <LeafIcon aria-hidden="true" className="size-5" />
            {builder("open")}
          </Link>
          <Link
            href={`/admin/crop-stages/create${query}`}
            className="bg-brand-600 hover:bg-brand-700 focus-visible:outline-brand-500 inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white focus-visible:outline-2"
          >
            <PlusIcon aria-hidden="true" className="size-5" />
            {t("add")}
          </Link>
        </div>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <caption className="sr-only">{t("description")}</caption>
          <TableHeader className="border-y border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-gray-800/50">
            <TableRow>
              {[
                "name",
                "crop",
                "code",
                "sequence",
                "status",
                "addedAt",
                "actions",
              ].map((key) => (
                <TableCell
                  key={key}
                  isHeader
                  className="px-5 py-3 text-start text-sm font-semibold whitespace-nowrap text-gray-900 dark:text-gray-100"
                >
                  {t(`fields.${key}`)}
                </TableCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {result.data.map((stage) => {
              const name = stage.name ?? stage.code;
              return (
                <TableRow
                  key={stage.id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800/40"
                >
                  <TableCell className={`${cell} min-w-48`}>
                    <Link
                      href={`/admin/crop-stages/${stage.id}/edit${query}`}
                      className="hover:text-brand-600 dark:hover:text-brand-400 font-semibold text-gray-900 dark:text-gray-100"
                    >
                      {name}
                    </Link>
                  </TableCell>
                  <TableCell className={cell}>
                    {stage.crop_name ??
                      t("form.missingCrop", { id: stage.crop_id })}
                  </TableCell>
                  <TableCell className={cell}>{stage.code}</TableCell>
                  <TableCell className={cell}>{stage.sequence}</TableCell>
                  <TableCell className={cell}>
                    <Badge color={stage.is_active ? "success" : "error"}>
                      {stage.is_active ? t("active") : t("inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className={`${cell} whitespace-nowrap`}>
                    {stage.added_at ?? t("notAvailable")}
                  </TableCell>
                  <TableCell className={cell}>
                    <CropStageRowActions
                      stage={stage}
                      name={name}
                      returnQuery={returnQuery}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {!result.data.length && (
        <div className="space-y-3 p-10 text-center">
          <LeafIcon
            aria-hidden="true"
            className="mx-auto size-10 text-gray-400"
          />
          <p className="text-gray-700 dark:text-gray-300">
            {t(filtered ? "emptyFiltered" : "empty")}
          </p>
          <Link
            href={
              filtered
                ? "/admin/crop-stages"
                : `/admin/crop-stages/create${query}`
            }
            className="text-brand-600 dark:text-brand-400 inline-block text-sm font-medium hover:underline"
          >
            {t(filtered ? "filters.reset" : "add")}
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 p-5 dark:border-gray-800">
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {t("results", {
            from: result.pagination.from ?? 0,
            to: result.pagination.to ?? 0,
            total: result.pagination.total,
          })}
        </p>
        <UrlPagination
          currentPage={result.pagination.current_page}
          totalPages={result.pagination.last_page}
        />
      </div>
    </section>
  );
}
