"use client";
import { useTranslations } from "next-intl";
import { SearchIcon } from "@/icons";
import type { FieldLayoutOption } from "@/types/account/cropTimeline";
import FieldLayoutSchematic from "./FieldLayoutSchematic";
import { isContinuous } from "./fieldLayoutForm";

/**
 * Every layout in API order as radio rows, filtered by the search over both
 * titles. Layouts the farmer cannot pick are greyed out with the API's reason.
 */
export default function FieldLayoutMoreList({
  layouts,
  query,
  choice,
  onQuery,
  onChoose,
}: {
  layouts: FieldLayoutOption[];
  query: string;
  choice: number | null;
  onQuery: (query: string) => void;
  onChoose: (layoutId: number) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const tc = useTranslations("farmerCrops");
  const words = query.trim().toLocaleLowerCase();
  const shown = layouts.filter(
    (layout) =>
      !words ||
      [layout.title, layout.title_alt].some((title) =>
        title?.toLocaleLowerCase().includes(words),
      ),
  );
  return (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">{t("search")}</span>
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute start-3 top-3 size-5 text-gray-400"
        />
        <input
          type="search"
          value={query}
          placeholder={t("search")}
          onChange={(event) => onQuery(event.target.value)}
          className="shadow-theme-xs focus:border-success-500 focus:ring-success-500/15 h-11 w-full rounded-lg border border-gray-300 bg-white ps-10 pe-3 text-sm text-gray-900 outline-none focus:ring-3 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
        />
      </label>
      {shown.length === 0 ? (
        <p
          role="status"
          className="py-6 text-center text-sm text-gray-500 dark:text-gray-400"
        >
          {t("noMatch")}
        </p>
      ) : (
        <fieldset>
          <legend className="sr-only">{t("moreLayouts")}</legend>
          <ul className="-mx-2 divide-y divide-gray-100 dark:divide-gray-800">
            {shown.map((layout) => (
              <li key={layout.id}>
                <label
                  className={`flex min-h-16 items-center gap-3 rounded-xl px-2 py-2 ${
                    layout.is_available
                      ? "cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
                      : "cursor-not-allowed opacity-60"
                  }`}
                >
                  <span className="bg-warning-25 flex aspect-4/3 w-20 shrink-0 items-center rounded-lg p-1 dark:bg-gray-800">
                    <FieldLayoutSchematic
                      group={layout.preview_group}
                      continuous={isContinuous(layout)}
                      compact
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold wrap-break-word text-gray-900 dark:text-white">
                      {layout.title ?? tc("unavailable")}
                    </span>
                    {(layout.title_alt ?? layout.description) && (
                      <span className="line-clamp-2 block text-sm text-gray-600 dark:text-gray-300">
                        {layout.title_alt ?? layout.description}
                      </span>
                    )}
                    {layout.environment_label && (
                      <span className="bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-950 dark:text-blue-light-300 mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold">
                        {layout.environment_label}
                      </span>
                    )}
                    {!layout.is_available && (
                      <span className="text-warning-700 dark:text-warning-300 block text-xs font-semibold">
                        {layout.unavailable_label}
                      </span>
                    )}
                  </span>
                  <input
                    type="radio"
                    name="field-layout-more"
                    value={layout.id}
                    checked={choice === layout.id}
                    disabled={!layout.is_available}
                    onChange={() => onChoose(layout.id)}
                    className="accent-success-600 size-5 shrink-0"
                  />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </div>
  );
}
