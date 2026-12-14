import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Badge from "@/components/admin/ui/badge/Badge";
import UrlPagination from "@/components/admin/common/UrlPagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/admin/ui/table";
import type {
  SoilTestStandard,
  SoilTestStandardsResponse,
} from "@/types/admin/soilTestStandard";
import SoilTestStandardRowActions from "./SoilTestStandardRowActions";
import StandardLevels from "./StandardLevels";

const COLUMNS = [
  "standard",
  "methodUnit",
  "region",
  "levels",
  "nutrients",
  "status",
  "actions",
] as const;

function RegionCell({ standard }: { standard: SoilTestStandard }) {
  const t = useTranslations("soilTestStandards");
  if (standard.region_scope === "all")
    return (
      <span className="whitespace-nowrap">
        <Badge color="light">{t("allIndia")}</Badge>
      </span>
    );
  const shown = standard.regions.slice(0, 2).map((region) => region.name);
  const more = standard.regions.length - shown.length;
  return (
    <span className="min-w-32">
      {shown.join(", ")}
      {more > 0 && (
        <span className="text-brand-500 ms-1">
          {t("moreRegions", { count: more })}
        </span>
      )}
    </span>
  );
}

export default function SoilTestStandardsList({
  result,
  filtered,
}: {
  result: SoilTestStandardsResponse;
  filtered: boolean;
}) {
  const t = useTranslations("soilTestStandards");
  const cell = "px-4 py-4 text-start text-sm text-gray-700 dark:text-gray-300";
  return (
    <section
      aria-label={t("title")}
      className="shadow-theme-xs overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="overflow-x-auto">
        <Table>
          <caption className="sr-only">{t("description")}</caption>
          <TableHeader className="border-b border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-gray-800/40">
            <TableRow>
              {COLUMNS.map((key) => (
                <TableCell
                  key={key}
                  isHeader
                  scope="col"
                  className="px-4 py-3 text-start text-sm font-semibold whitespace-nowrap text-gray-800 dark:text-gray-200"
                >
                  {t(`columns.${key}`)}
                </TableCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {result.data.map((standard) => (
              <TableRow
                key={standard.id}
                className="hover:bg-gray-50/70 dark:hover:bg-white/3"
              >
                <TableCell className={cell}>
                  <p className="font-semibold text-gray-900 dark:text-white">
                    {standard.parameter_label}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-gray-500 dark:text-gray-400">
                    {standard.code}
                  </p>
                </TableCell>
                <TableCell className={`${cell} min-w-40`}>
                  {standard.test_method_label ?? t("noMethod")}
                  <span className="whitespace-nowrap">
                    {" · "}
                    {standard.unit_label}
                  </span>
                </TableCell>
                <TableCell className={cell}>
                  <RegionCell standard={standard} />
                </TableCell>
                <TableCell className={cell}>
                  <StandardLevels ranges={standard.ranges} />
                </TableCell>
                <TableCell className={`${cell} font-mono text-xs`}>
                  {standard.nutrient_codes.join(", ") || t("none")}
                </TableCell>
                <TableCell className={cell}>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge color={standard.is_verified ? "success" : "warning"}>
                      {t(standard.is_verified ? "verified" : "pending")}
                    </Badge>
                    <Badge color={standard.is_active ? "primary" : "light"}>
                      {t(standard.is_active ? "active" : "inactive")}
                    </Badge>
                  </div>
                </TableCell>
                <TableCell className={cell}>
                  <SoilTestStandardRowActions standard={standard} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {!result.data.length && (
        <div className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
          <p>{t(filtered ? "emptyFiltered" : "empty")}</p>
          <Link
            href={
              filtered
                ? "/admin/soil-test-standards"
                : "/admin/soil-test-standards/create"
            }
            className="text-brand-500 mt-3 inline-block hover:underline"
          >
            {t(filtered ? "filters.reset" : "add")}
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 p-5 dark:border-gray-800">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {t("showing", {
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
