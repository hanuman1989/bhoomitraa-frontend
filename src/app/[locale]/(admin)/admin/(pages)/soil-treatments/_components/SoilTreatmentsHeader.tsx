import { useTranslations } from "next-intl";
import PageBreadcrumb from "@/components/admin/common/PageBreadCrumb";
import { Link } from "@/i18n/navigation";
import { MapLayersIcon, PlusIcon } from "@/icons";

export default function SoilTreatmentsHeader({
  mode = "list",
}: {
  mode?: "list" | "create" | "edit" | "view";
}) {
  const t = useTranslations("soilTreatments");
  const title = mode === "list" ? t("title") : t(`${mode}Title`);
  return (
    <div className="relative mb-6">
      <div className={mode === "list" ? "relative lg:pe-56 [&>header>div]:ps-20" : ""}>
        <PageBreadcrumb
          pageTitle={title}
          description={t(
            mode === "list" ? "description" : "wizard.description",
          )}
          breadcrumbs={[
            { label: t("dashboard"), href: "/admin/dashboard" },
            { label: t("soilManagement") },
            ...(mode === "list"
              ? [{ label: title }]
              : [
                  { label: t("title"), href: "/admin/soil-treatments" },
                  { label: title },
                ]),
          ]}
        />
        {mode === "list" && <span className="bg-brand-100 text-brand-600 dark:bg-brand-950 dark:text-brand-300 absolute start-0 top-1 flex size-16 items-center justify-center rounded-2xl"><MapLayersIcon aria-hidden="true" className="size-9" /></span>}
      </div>
      {mode === "list" && (
        <Link
          href="/admin/soil-treatments/create"
          className="bg-brand-500 hover:bg-brand-600 focus-visible:outline-brand-500 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white focus-visible:outline-2 lg:absolute lg:end-0 lg:bottom-1"
        >
          <PlusIcon aria-hidden="true" className="size-5" />
          {t("add")}
        </Link>
      )}
    </div>
  );
}
