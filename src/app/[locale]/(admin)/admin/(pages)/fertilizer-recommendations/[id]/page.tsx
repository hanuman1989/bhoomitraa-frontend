import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import FertilizerRecommendationHeader from "../_components/FertilizerRecommendationHeader";
import FertilizerRecommendationView from "../_components/FertilizerRecommendationView";

export const instant = false;
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("fertilizerRecommendations");
  return (
    <>
      <FertilizerRecommendationHeader mode="view" />
      <Suspense
        fallback={<SuspenseFallback variant="page" title={t("loading")} />}
      >
        <FertilizerRecommendationView id={id} />
      </Suspense>
    </>
  );
}
