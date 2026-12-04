import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
export default async function NotFound() {
  const t = await getTranslations("soilAssessmentTypes");
  return (
    <div className="space-y-4 p-5">
      <p>{t("notFound")}</p>
      <Link
        href="/admin/soil-assessment-types"
        className="text-brand-600 underline"
      >
        {t("back")}
      </Link>
    </div>
  );
}
