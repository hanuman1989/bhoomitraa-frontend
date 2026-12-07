import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import SoilTreatmentEditor from "../_components/SoilTreatmentEditor";

export const instant = false;
export default async function SoilTreatmentDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("soilTreatments");
  return (
    <Suspense
      fallback={<SuspenseFallback variant="page" title={t("loading")} />}
    >
      <SoilTreatmentEditor id={id} step="5" viewOnly />
    </Suspense>
  );
}
