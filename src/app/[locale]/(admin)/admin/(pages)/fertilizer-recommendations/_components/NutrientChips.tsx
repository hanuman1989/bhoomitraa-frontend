import { useTranslations } from "next-intl";
import { CheckLineIcon, PlusIcon } from "@/icons";
import type { RecommendationNutrientOption } from "@/types/admin/fertilizerRecommendation";

/** The API's groups in order, with one row of chips each. */
export function nutrientGroups(nutrients: RecommendationNutrientOption[]) {
  const groups = new Map<string, string>();
  for (const nutrient of nutrients)
    if (!groups.has(nutrient.group))
      groups.set(nutrient.group, nutrient.group_label);
  return [...groups].map(([group, label]) => ({
    group,
    label,
    nutrients: nutrients.filter((nutrient) => nutrient.group === group),
  }));
}

/** A filled chip jumps to its card; a dashed chip adds the nutrient. */
export default function NutrientChips({
  nutrients,
  added,
  busy,
  onAdd,
  onGo,
}: {
  nutrients: RecommendationNutrientOption[];
  added: string[];
  busy: boolean;
  onAdd: (code: string) => void;
  onGo: (code: string) => void;
}) {
  const t = useTranslations("fertilizerRecommendations.form");
  return (
    <div className="space-y-2.5">
      {nutrientGroups(nutrients).map(({ group, label, nutrients: items }) => (
        <div
          key={group}
          role="group"
          aria-label={label}
          className="flex flex-wrap items-center gap-2"
        >
          <span className="w-full text-xs font-semibold text-gray-600 sm:w-36 dark:text-gray-400">
            {label}
          </span>
          {items.map((nutrient) =>
            added.includes(nutrient.code) ? (
              <button
                key={nutrient.code}
                type="button"
                onClick={() => onGo(nutrient.code)}
                aria-label={t("chipGo", { name: nutrient.label })}
                className="bg-brand-500 border-brand-500 inline-flex min-h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium text-white"
              >
                <CheckLineIcon aria-hidden="true" className="size-3.5" />
                {nutrient.code}
              </button>
            ) : (
              <button
                key={nutrient.code}
                type="button"
                disabled={busy}
                onClick={() => onAdd(nutrient.code)}
                aria-label={t("chipAdd", { name: nutrient.label })}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-dashed border-gray-400 bg-white px-3 text-xs text-gray-700 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-300"
              >
                <PlusIcon aria-hidden="true" className="size-3.5" />
                {nutrient.code}
              </button>
            ),
          )}
        </div>
      ))}
    </div>
  );
}
