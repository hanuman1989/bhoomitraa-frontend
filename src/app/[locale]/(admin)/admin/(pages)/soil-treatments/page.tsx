import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { PageSearchParams } from "@/types/api";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import SoilTreatmentsHeader from "./_components/SoilTreatmentsHeader";
import SoilTreatmentsContent from "./_components/SoilTreatmentsContent";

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
  const t = await getTranslations("soilTreatments");
  return (
    <>
      <SoilTreatmentsHeader />
      <Suspense
        fallback={
          <SuspenseFallback variant="table" rows={8} title={t("loading")} />
        }
      >
        <SoilTreatmentsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
