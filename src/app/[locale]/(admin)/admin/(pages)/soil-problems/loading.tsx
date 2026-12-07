import { getTranslations } from "next-intl/server";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
export default async function Loading() {
  const t = await getTranslations("soilProblems");
  return <SuspenseFallback variant="table" rows={8} title={t("loading")} />;
}
