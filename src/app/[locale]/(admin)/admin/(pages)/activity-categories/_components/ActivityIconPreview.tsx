import { useTranslations } from "next-intl";
import {
  activityCategoryIcons,
  isActivityCategoryIcon,
} from "@/icons/activityCategoryIcons";

export default function ActivityIconPreview({
  value,
  attached = false,
}: {
  value: string | null;
  /** Fills the height of a form field, flush with its start edge. */
  attached?: boolean;
}) {
  const t = useTranslations("activityCategories");
  const Icon =
    value && isActivityCategoryIcon(value)
      ? activityCategoryIcons[value]
      : null;
  return (
    <span
      aria-hidden="true"
      className={`text-brand-500 dark:text-brand-400 inline-flex shrink-0 items-center justify-center border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900 ${attached ? "h-full w-9 rounded-s-lg border-e" : "size-9 rounded-lg border"}`}
    >
      {Icon ? (
        <Icon className="size-6" />
      ) : (
        <span className="text-gray-400">{t("notAvailable")}</span>
      )}
    </span>
  );
}
