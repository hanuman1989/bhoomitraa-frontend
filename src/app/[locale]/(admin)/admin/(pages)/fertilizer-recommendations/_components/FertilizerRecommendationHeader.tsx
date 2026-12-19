import { useTranslations } from "next-intl";
import PageBreadcrumb from "@/components/admin/common/PageBreadCrumb";
import { Link } from "@/i18n/navigation";
import { PlusIcon } from "@/icons";

const LIST = "/admin/fertilizer-recommendations";

export default function FertilizerRecommendationHeader({
  mode,
}: {
  mode: "list" | "create" | "edit" | "view";
}) {
  const t = useTranslations("fertilizerRecommendations");
  const title = mode === "list" ? t("title") : t(`pages.${mode}Title`);
  return (
    <div className="mb-5">
      <PageBreadcrumb
        pageTitle={title}
        description={
          mode === "list" ? t("description") : t(`pages.${mode}Description`)
        }
        breadcrumbs={[
          { label: t("home"), href: "/admin/dashboard" },
          { label: t("manager") },
          ...(mode === "list" ? [] : [{ label: t("title"), href: LIST }]),
          { label: mode === "list" ? title : t(`pages.${mode}`) },
        ]}
      />
      {mode === "list" && (
        <div className="flex justify-end">
          <Link
            href={`${LIST}/create`}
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
