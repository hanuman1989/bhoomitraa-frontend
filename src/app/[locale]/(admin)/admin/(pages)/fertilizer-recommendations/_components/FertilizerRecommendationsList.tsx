import { useLocale, useTranslations } from "next-intl";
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
import type { FertilizerRecommendationsResponse } from "@/types/admin/fertilizerRecommendation";
import FertilizerRecommendationRowActions from "./FertilizerRecommendationRowActions";

const COLUMNS = [
  "crop",
  "applicability",
  "nutrients",
  "coverage",
  "verified",
  "active",
  "updated",
  "actions",
] as const;
const LIST = "/admin/fertilizer-recommendations";

export default function FertilizerRecommendationsList({
  result,
  filtered,
}: {
  result: FertilizerRecommendationsResponse;
  filtered: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    locale = useLocale();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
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
            {result.data.map((item) => (
              <TableRow
                key={item.id}
                className="hover:bg-gray-50/70 dark:hover:bg-white/3"
              >
                <TableCell className={cell}>
                  <Link
                    href={`${LIST}/${item.id}`}
                    className="font-semibold text-gray-900 hover:underline dark:text-white"
                  >
                    {item.crop.name ?? `#${item.crop.id}`}
                  </Link>
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {t("recordId", { id: item.id })}
                  </p>
                </TableCell>
                <TableCell className={`${cell} min-w-56`}>
                  <ul className="space-y-0.5">
                    <li>{item.applicability.varieties}</li>
                    <li>{item.applicability.seasons}</li>
                    <li>{item.applicability.regions}</li>
                    <li className="text-xs text-gray-500 dark:text-gray-400">
                      {item.applicability.irrigation}
                    </li>
                  </ul>
                </TableCell>
                <TableCell className={cell}>{item.nutrient_count}</TableCell>
                <TableCell className={`${cell} min-w-44`}>
                  {item.coverage.label}
                </TableCell>
                <TableCell className={cell}>
                  <Badge color={item.is_verified ? "success" : "warning"}>
                    {t(item.is_verified ? "verified" : "unverified")}
                  </Badge>
                </TableCell>
                <TableCell className={cell}>
                  <Badge color={item.is_active ? "primary" : "light"}>
                    {t(item.is_active ? "active" : "inactive")}
                  </Badge>
                </TableCell>
                <TableCell className={`${cell} whitespace-nowrap`}>
                  {item.updated_at
                    ? dates.format(new Date(item.updated_at))
                    : t("none")}
                </TableCell>
                <TableCell className={cell}>
                  <FertilizerRecommendationRowActions recommendation={item} />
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
            href={filtered ? LIST : `${LIST}/create`}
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
