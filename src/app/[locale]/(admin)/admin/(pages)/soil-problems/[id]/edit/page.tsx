import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import SoilProblemsHeader from "../../_components/SoilProblemsHeader";
import SoilProblemEditor from "../../_components/SoilProblemEditor";

export const instant = false;
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("soilProblems");
  return (
    <>
      <SoilProblemsHeader mode="edit" />
      <Suspense
        fallback={<SuspenseFallback variant="page" title={t("loading")} />}
      >
        <SoilProblemEditor id={id} />
      </Suspense>
    </>
  );
}
