import { useTranslations } from "next-intl";
import Switch from "@/components/admin/form/switch/Switch";
import StandardCard from "./StandardCard";

/** Read-only: verify and activate happen from the standards list. */
export default function StandardPublication({
  verified,
  active,
}: {
  verified: boolean;
  active: boolean;
}) {
  const t = useTranslations("soilTestStandards");
  return (
    <StandardCard number={6} title={t("publication.title")}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Switch label={t("verified")} checked={verified} disabled />
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {t("publication.verifiedHelp")}
          </p>
        </div>
        <div>
          <Switch label={t("active")} checked={active} disabled />
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {t("publication.activeHelp")}
          </p>
        </div>
      </div>
      <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">
        {t("publication.help")} {t("publication.reset")}
      </p>
    </StandardCard>
  );
}
