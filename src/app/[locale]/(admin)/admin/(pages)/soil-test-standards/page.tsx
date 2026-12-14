import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import type { PageProps } from "@/types/api";
import SoilTestStandardHeader from "./_components/SoilTestStandardHeader";
import SoilTestStandardsContent from "./_components/SoilTestStandardsContent";

export const instant = false;
export default async function Page({
  params,
  searchParams,
}: PageProps & { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("soilTestStandards");
  return (
    <>
      <SoilTestStandardHeader mode="list" />
      <Suspense
        fallback={<SuspenseFallback variant="table" title={t("loading")} />}
      >
        <SoilTestStandardsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
