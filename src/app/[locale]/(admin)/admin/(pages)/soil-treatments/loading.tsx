import { getTranslations } from "next-intl/server";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
export default async function Loading() {
  const t = await getTranslations("soilTreatments");
  return <SuspenseFallback variant="table" rows={8} title={t("loading")} />;
}
