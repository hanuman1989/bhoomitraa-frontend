import { useTranslations } from "next-intl";
import PageBreadcrumb from "@/components/admin/common/PageBreadCrumb";
import { CropCategoryIcon } from "@/icons";

export default function CropsHeader({
  mode = "list",
}: {
  mode?: "list" | "create" | "edit";
}) {
  const t = useTranslations("crops");
  const title = mode === "list" ? t("title") : t(`form.${mode}Title`);
  // The list matches Crop Varieties: icon tile, breadcrumb below the subtitle.
  // Add Crop lives in the list card header.
  if (mode === "list")
    return (
      <div className="relative mb-6 ps-18 [&>header]:mb-0 [&>header]:flex-col">
        <span className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 absolute start-0 top-1 flex size-14 items-center justify-center rounded-xl">
          <CropCategoryIcon aria-hidden="true" className="size-8" />
        </span>
        <PageBreadcrumb
          pageTitle={title}
          description={t("description")}
          breadcrumbs={[
            { label: t("dashboard"), href: "/admin/dashboard" },
            { label: title },
            { label: t("breadcrumbCrops") },
          ]}
        />
      </div>
    );
  return (
    <div className="relative mb-6">
      <div className="relative [&>header]:mb-0 [&>header]:flex-col-reverse [&>header]:gap-5 [&>header>div]:ps-20 [&>header>nav]:pt-0">
        <PageBreadcrumb
          pageTitle={title}
          description={t(`form.${mode}Description`)}
          breadcrumbs={[
            { label: t("dashboard"), href: "/admin/dashboard" },
            { label: t("title"), href: "/admin/crops" },
            { label: title },
          ]}
        />
        <span className="bg-brand-100 text-brand-600 dark:bg-brand-950 dark:text-brand-300 absolute start-0 bottom-1 flex size-16 items-center justify-center rounded-2xl">
          <CropCategoryIcon aria-hidden="true" className="size-9" />
        </span>
      </div>
    </div>
  );
}
