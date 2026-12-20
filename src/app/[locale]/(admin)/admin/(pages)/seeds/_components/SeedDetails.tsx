import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { languages, getLanguage } from "@/i18n/languages";
import CalculatorReadinessChip from "@/components/admin/common/CalculatorReadinessChip";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ImagePreview from "@/components/common/ImagePreview";
import type { Seed } from "@/types/admin/seed";
export default function SeedDetails({ seed }: { seed: Seed }) {
  const t = useTranslations("seeds"),
    empty = t("notAvailable"),
    cell = "text-gray-600 dark:text-gray-400";
  return (
    <div className="space-y-5">
      <ComponentCard
        title={t("calculator.title")}
        desc={t("calculator.description")}
      >
        <CalculatorReadinessChip readiness={seed} showIssues />
      </ComponentCard>
      <ComponentCard title={t("form.basic")}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className={cell}>{t("fields.crop_id")}</dt>
            <dd>{seed.crop_name ?? empty}</dd>
          </div>
          <div>
            <dt className={cell}>{t("fields.crop_variety_id")}</dt>
            <dd>{seed.crop_variety_name ?? t("form.anyVariety")}</dd>
          </div>
          <div>
            <dt className={cell}>{t("fields.material_type")}</dt>
            <dd>{seed.material_type_label}</dd>
          </div>
          <div>
            <dt className={cell}>{t("fields.producer_name")}</dt>
            <dd>{seed.producer_name ?? empty}</dd>
          </div>
          <div>
            <dt className={cell}>{t("fields.brand_name")}</dt>
            <dd>{seed.brand_name ?? empty}</dd>
          </div>
          <div>
            <dt className={cell}>{t("fields.treatment_status")}</dt>
            <dd>{seed.treatment_status_label ?? empty}</dd>
          </div>
          <div>
            <dt className={cell}>{t("fields.default_unit_code")}</dt>
            <dd>{seed.default_unit_label}</dd>
          </div>
          <div>
            <dt className={cell}>{t("fields.sort_order")}</dt>
            <dd>{seed.sort_order}</dd>
          </div>
        </dl>
      </ComponentCard>
      <ComponentCard title={t("form.properties")}>
        <dl className="grid gap-4 sm:grid-cols-2">
          {seed.quantity_basis === "weight" && (
            <div>
              <dt className={cell}>{t("fields.thousand_unit_weight_g")}</dt>
              <dd>{seed.thousand_unit_weight_g ?? empty}</dd>
            </div>
          )}
          {seed.viability_label && (
            <div>
              <dt className={cell}>{seed.viability_label}</dt>
              <dd>{seed.germination_reference_pct ?? empty}</dd>
            </div>
          )}
        </dl>
      </ComponentCard>
      <ComponentCard title={t("translations.title")}>
        {languages.map(({ id }) => {
          const language = getLanguage(id),
            entry = seed.translations[id];
          return (
            <div
              key={id}
              lang={id}
              dir={language?.dir ?? "ltr"}
              className="space-y-2 rounded-xl border border-gray-200 p-4 dark:border-gray-700"
            >
              <h3 className="font-semibold">{language?.name ?? id}</h3>
              <p>{entry?.name ?? empty}</p>
              <p className="whitespace-pre-wrap text-gray-600 dark:text-gray-400">
                {entry?.description ?? empty}
              </p>
            </div>
          );
        })}
      </ComponentCard>
      <ComponentCard title={t("media.title")}>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {seed.images.map((image) => (
            <div
              key={image.id}
              className="relative aspect-4/3 overflow-hidden rounded-xl"
            >
              <ImagePreview
                src={image.image_url}
                alt={seed.name ?? ""}
                fill
                className="object-cover"
                sizes="25vw"
              />
            </div>
          ))}
        </div>
        {!seed.images.length && <p>{t("media.empty")}</p>}
      </ComponentCard>
      <ComponentCard title={t("form.publication")}>
        <p>{t(seed.is_active ? "active" : "inactive")}</p>
      </ComponentCard>
      <Link
        href={`/admin/seeds/${seed.id}/edit`}
        className="bg-brand-500 inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-semibold text-white"
      >
        {t("actions.edit")}
      </Link>
    </div>
  );
}
