import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

export const instant = false;
export default async function EditSoilTreatmentPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  redirect({ href: `/admin/soil-treatments/${id}/step/1`, locale });
}
