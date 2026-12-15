import { useTranslations } from "next-intl";

export interface LevelCoverageItem {
  nutrientCode: string;
  filled: number;
  total: number;
  general: boolean;
}

/** "Zn: 4 of 6 levels + General", one line per nutrient. */
export default function LevelCoverageList({
  items,
}: {
  items: LevelCoverageItem[];
}) {
  const t = useTranslations("fertilizerRecommendations");
  if (!items.length) return null;
  return (
    <ul className="mt-1 space-y-0.5 text-xs font-normal text-gray-600 dark:text-gray-400">
      {items.map((item) => (
        <li key={item.nutrientCode}>
          {item.total > 0
            ? t("coverageCount.levels", {
                nutrient: item.nutrientCode,
                filled: item.filled,
                total: item.total,
                general: item.general ? "yes" : "no",
              })
            : t("coverageCount.noLevels", {
                nutrient: item.nutrientCode,
                general: item.general ? "yes" : "no",
              })}
        </li>
      ))}
    </ul>
  );
}
