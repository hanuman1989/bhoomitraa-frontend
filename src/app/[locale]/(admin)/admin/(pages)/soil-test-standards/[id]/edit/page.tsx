import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import SoilTestStandardHeader from "../../_components/SoilTestStandardHeader";
import SoilTestStandardEditor from "../../_components/SoilTestStandardEditor";

export const instant = false;
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("soilTestStandards");
  return (
    <>
      <SoilTestStandardHeader mode="edit" />
      <Suspense
        fallback={<SuspenseFallback variant="page" title={t("loading")} />}
      >
        <SoilTestStandardEditor id={id} />
      </Suspense>
    </>
  );
}
