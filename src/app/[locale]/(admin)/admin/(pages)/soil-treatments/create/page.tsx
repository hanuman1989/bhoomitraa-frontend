import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import SoilTreatmentEditor from "../_components/SoilTreatmentEditor";

export const instant = false;
export default async function CreateSoilTreatmentPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("soilTreatments");
  return (
    <Suspense
      fallback={<SuspenseFallback variant="page" title={t("loading")} />}
    >
      <SoilTreatmentEditor />
    </Suspense>
  );
}
