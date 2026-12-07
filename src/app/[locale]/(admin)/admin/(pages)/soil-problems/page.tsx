import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { PageSearchParams } from "@/types/api";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import SoilProblemsHeader from "./_components/SoilProblemsHeader";
import SoilProblemsContent from "./_components/SoilProblemsContent";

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
  const t = await getTranslations("soilProblems");
  return (
    <>
      <SoilProblemsHeader />
      <Suspense
        fallback={
          <SuspenseFallback variant="table" rows={8} title={t("loading")} />
        }
      >
        <SoilProblemsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
