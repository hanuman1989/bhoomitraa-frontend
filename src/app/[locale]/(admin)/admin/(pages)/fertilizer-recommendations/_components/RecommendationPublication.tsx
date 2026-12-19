import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import Switch from "@/components/admin/form/switch/Switch";

/** Read-only: verify and activate happen from the list. */
export default function RecommendationPublication({
  verified,
  active,
  willReset,
}: {
  verified: boolean;
  active: boolean;
  /** A scientific change on a verified or active recommendation. */
  willReset: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations.publication");
  return (
    <ComponentCard
      title={t("title")}
      className="shadow-theme-xs rounded-xl [&_h3]:text-lg [&_h3]:font-semibold"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Switch label={t("verified")} checked={verified} disabled />
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {t("verifiedHelp")}
          </p>
        </div>
        <div>
          <Switch label={t("active")} checked={active} disabled />
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {t("activeHelp")}
          </p>
        </div>
      </div>
      <p
        role="status"
        className={
          willReset
            ? "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-300 rounded-lg p-3 text-sm font-medium"
            : "text-xs text-gray-500 dark:text-gray-400"
        }
      >
        {t(willReset ? "willReset" : "resetNote")}
      </p>
    </ComponentCard>
  );
}
