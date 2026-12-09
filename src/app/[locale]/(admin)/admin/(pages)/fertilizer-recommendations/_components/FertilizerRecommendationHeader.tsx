import { useTranslations } from "next-intl";
import PageBreadcrumb from "@/components/admin/common/PageBreadCrumb";
import { Link } from "@/i18n/navigation";
import { PlusIcon } from "@/icons";

export default function FertilizerRecommendationHeader({
  mode = "list",
}: {
  mode?: "list" | "create" | "edit" | "view";
}) {
  const t = useTranslations("fertilizerRecommendations"),
    title = t(mode === "list" ? "title" : `form.${mode}Title`);
  return (
    <div className="mb-5">
      <PageBreadcrumb
        pageTitle={title}
        description={t(
          mode === "list" ? "description" : `form.${mode}Description`,
        )}
        breadcrumbs={[
          { label: t("home"), href: "/admin/dashboard" },
          { label: t("manager") },
          ...(mode === "list"
            ? []
            : [
                {
                  label: t("title"),
                  href: "/admin/fertilizer-recommendations",
                },
              ]),
          { label: title },
        ]}
      />
      {mode === "list" && (
        <div className="flex justify-end">
          <Link
            href="/admin/fertilizer-recommendations/create"
            className="bg-brand-500 hover:bg-brand-600 inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white"
          >
            <PlusIcon aria-hidden="true" className="size-5" />
            {t("add")}
          </Link>
        </div>
      )}
    </div>
  );
}
