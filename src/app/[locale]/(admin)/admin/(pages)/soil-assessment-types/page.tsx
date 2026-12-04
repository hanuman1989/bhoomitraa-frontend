import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { PageSearchParams } from "@/types/api";
import PageBreadcrumb from "@/components/admin/common/PageBreadCrumb";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import { Link } from "@/i18n/navigation";
import { FlaskConicalIcon, PlusIcon } from "@/icons";
import SoilAssessmentTypeContent from "./_components/SoilAssessmentTypeContent";

export const instant = false;

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<PageSearchParams>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("soilAssessmentTypes");
  return (
    <>
      <div className="relative mb-6">
        <div className="relative [&>header]:mb-0 [&>header]:flex-col-reverse [&>header]:gap-5 [&>header>div]:ps-20 lg:[&>header>div]:pe-72 [&>header>nav]:pt-0">
          <PageBreadcrumb
            pageTitle={t("title")}
            description={t("description")}
            breadcrumbs={[
              { label: t("dashboard"), href: "/admin/dashboard" },
              { label: t("title") },
            ]}
          />
          <span className="bg-brand-100 text-brand-600 dark:bg-brand-950 dark:text-brand-300 absolute start-0 bottom-1 flex size-16 items-center justify-center rounded-2xl">
            <FlaskConicalIcon aria-hidden="true" className="size-9" />
          </span>
        </div>
        <Link
          href="/admin/soil-assessment-types/create"
          className="bg-brand-600 hover:bg-brand-700 focus-visible:outline-brand-500 mt-5 inline-flex h-9 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white focus-visible:outline-2 lg:absolute lg:end-0 lg:bottom-1 lg:mt-0"
        >
          <PlusIcon aria-hidden="true" className="size-5" />
          {t("add")}
        </Link>
      </div>
      <Suspense
        fallback={
          <SuspenseFallback variant="table" rows={8} title={t("loading")} />
        }
      >
        <SoilAssessmentTypeContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
