import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import ImagePreview from "@/components/common/ImagePreview";
import Badge from "@/components/admin/ui/badge/Badge";
import CalculatorReadinessChip from "@/components/admin/common/CalculatorReadinessChip";
import UrlPagination from "@/components/admin/common/UrlPagination";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/admin/ui/table";
import type { SeedsResponse } from "@/types/admin/seed";
import SeedRowActions from "./SeedRowActions";
export default function SeedsList({
  result,
  filtered,
}: {
  result: SeedsResponse;
  filtered: boolean;
}) {
  const t = useTranslations("seeds"),
    format = useFormatter(),
    cell = "px-4 py-3 text-start text-sm text-gray-700 dark:text-gray-300";
  return (
    <section
      aria-label={t("listTitle")}
      className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex items-center justify-between p-5">
        <h2 className="font-semibold text-gray-900 dark:text-white">
          {t("listTitle")}
        </h2>
        <Link
          href="/admin/seeds/create"
          className="bg-brand-500 rounded-lg px-4 py-2 text-sm text-white"
        >
          {t("add")}
        </Link>
      </div>
      <div className="custom-scrollbar overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {[
                "images",
                "name",
                "crop_id",
                "material_type",
                "brandProducer",
                "thousand_unit_weight_g",
                "is_active",
                "calculator",
                "sort_order",
                "updated_at",
                "actions",
              ].map((key) => (
                <TableCell isHeader key={key} className={cell}>
                  {t(`fields.${key}`)}
                </TableCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.data.map((seed) => (
              <TableRow key={seed.id}>
                <TableCell className={cell}>
                  {seed.primary_image ? (
                    <ImagePreview
                      src={seed.primary_image.image_url}
                      alt={seed.name ?? ""}
                      width={52}
                      height={52}
                      className="rounded-lg object-cover"
                    />
                  ) : (
                    t("notAvailable")
                  )}
                </TableCell>
                <TableCell className={cell}>
                  {seed.name ?? t("recordId", { id: seed.id })}
                </TableCell>
                <TableCell className={cell}>
                  {seed.crop_name ?? t("notAvailable")}
                  <p className="text-xs text-gray-500">
                    {seed.crop_variety_name ?? t("form.anyVariety")}
                  </p>
                </TableCell>
                <TableCell className={cell}>
                  {seed.material_type_label}
                </TableCell>
                <TableCell className={cell}>
                  {seed.brand_name ?? t("notAvailable")}
                  <p className="text-xs text-gray-500">{seed.producer_name}</p>
                </TableCell>
                <TableCell className={cell}>
                  {seed.thousand_unit_weight_g ?? t("notAvailable")}
                </TableCell>
                <TableCell className={cell}>
                  <Badge color={seed.is_active ? "success" : "light"}>
                    {t(seed.is_active ? "active" : "inactive")}
                  </Badge>
                </TableCell>
                <TableCell className={cell}>
                  <CalculatorReadinessChip readiness={seed} />
                </TableCell>
                <TableCell className={cell}>{seed.sort_order}</TableCell>
                <TableCell className={cell}>
                  {seed.updated_at
                    ? format.dateTime(new Date(seed.updated_at), {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : t("notAvailable")}
                </TableCell>
                <TableCell className={cell}>
                  <SeedRowActions seed={seed} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {!result.data.length && (
        <p className="p-8 text-center text-gray-500">
          {t(filtered ? "emptyFiltered" : "empty")}
        </p>
      )}
      <div className="border-t border-gray-200 p-4 dark:border-gray-800">
        <UrlPagination
          currentPage={result.pagination.current_page}
          totalPages={result.pagination.last_page}
        />
      </div>
    </section>
  );
}
