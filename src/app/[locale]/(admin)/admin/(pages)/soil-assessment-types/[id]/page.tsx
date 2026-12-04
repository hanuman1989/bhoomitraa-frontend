import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import PageBreadcrumb from "@/components/admin/common/PageBreadCrumb";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import SoilAssessmentTypeEditor from "../_components/SoilAssessmentTypeEditor";
export const instant = false;
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("soilAssessmentTypes");
  return (
    <>
      <PageBreadcrumb
        pageTitle={t("view")}
        breadcrumbs={[
          { label: t("title"), href: "/admin/soil-assessment-types" },
          { label: t("view") },
        ]}
      />
      <Suspense
        fallback={<SuspenseFallback variant="page" title={t("loading")} />}
      >
        <SoilAssessmentTypeEditor id={id} viewOnly />
      </Suspense>
    </>
  );
}
