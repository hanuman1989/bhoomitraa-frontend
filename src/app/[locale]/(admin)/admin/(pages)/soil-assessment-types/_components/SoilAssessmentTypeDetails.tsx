import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { languages, getLanguage } from "@/i18n/languages";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ImagePreview from "@/components/common/ImagePreview";
import type { SoilAssessmentType } from "@/types/admin/soilAssessmentType";
export default function SoilAssessmentTypeDetails({
  option,
}: {
  option: SoilAssessmentType;
}) {
  const t = useTranslations("soilAssessmentTypes");
  return (
    <div className="space-y-5">
      <ComponentCard title={t("basic")}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt>{t("fields.assessment_type")}</dt>
            <dd>{t(`categories.${option.assessment_type}`)}</dd>
          </div>
          <div>
            <dt>{t("fields.slug")}</dt>
            <dd>{option.slug}</dd>
          </div>
          <div>
            <dt>{t("fields.sort_order")}</dt>
            <dd>{option.sort_order}</dd>
          </div>
          <div>
            <dt>{t("fields.status")}</dt>
            <dd>{t(option.status ? "active" : "inactive")}</dd>
          </div>
        </dl>
        {option.image_url && (
          <ImagePreview
            src={option.image_url}
            alt={option.title ?? ""}
            width={400}
            height={260}
            className="max-h-60 w-full rounded-xl object-contain"
          />
        )}
      </ComponentCard>
      {languages.map(({ id }) => {
        const entry = option.translations[id],
          language = getLanguage(id);
        return (
          <ComponentCard key={id} title={language.name}>
            <dl lang={id} dir={language.dir} className="space-y-4">
              <div>
                <dt>{t("fields.title")}</dt>
                <dd>{entry?.title ?? t("unavailable")}</dd>
              </div>
              <div>
                <dt>{t("fields.short_description")}</dt>
                <dd className="break-words whitespace-pre-wrap">
                  {entry?.short_description || t("unavailable")}
                </dd>
              </div>
              <div>
                <dt>{t("fields.description")}</dt>
                <dd className="break-words whitespace-pre-wrap">
                  {entry?.description || t("unavailable")}
                </dd>
              </div>
            </dl>
          </ComponentCard>
        );
      })}
      <Link
        href={`/admin/soil-assessment-types/${option.id}/edit`}
        className="bg-brand-500 inline-flex min-h-11 items-center rounded-lg px-5 text-sm text-white"
      >
        {t("edit")}
      </Link>
    </div>
  );
}
