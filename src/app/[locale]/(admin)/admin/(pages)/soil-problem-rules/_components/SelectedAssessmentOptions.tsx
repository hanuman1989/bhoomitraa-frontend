"use client";

import { useTranslations } from "next-intl";
import ImagePreview from "@/components/common/ImagePreview";
import Badge from "@/components/admin/ui/badge/Badge";
import { CloseLineIcon, PlusIcon } from "@/icons";
import type { BuilderCategory } from "@/types/admin/soilProblemRule";

export default function SelectedAssessmentOptions({
  categories,
  selected,
  onRemove,
  onClear,
  onCreate,
}: {
  categories: BuilderCategory[];
  selected: number[];
  onRemove: (id: number) => void;
  onClear: () => void;
  onCreate: () => void;
}) {
  const t = useTranslations("soilProblemRules.build");
  const groups = categories
    .map((category) => ({
      category,
      options: category.options.filter((option) =>
        selected.includes(option.id),
      ),
    }))
    .filter((group) => group.options.length > 0);

  return (
    <aside className="space-y-4 xl:sticky xl:top-24 xl:w-80 xl:shrink-0">
      <div className="shadow-theme-xs rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-gray-900 dark:text-white">
            {t("selectedTitle")}
          </h2>
          <Badge color="primary">{selected.length}</Badge>
        </div>
        {groups.length ? (
          groups.map(({ category, options }) => (
            <div key={category.key} className="mt-4">
              <h3 className="text-theme-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
                {category.label}
              </h3>
              <ul className="mt-2 space-y-2">
                {options.map((option) => {
                  const name = option.name ?? option.key;
                  return (
                    <li
                      key={option.id}
                      className="flex items-center gap-3 rounded-lg border border-gray-200 p-2 dark:border-gray-800"
                    >
                      <ImagePreview
                        src={option.image_url ?? ""}
                        alt=""
                        width={40}
                        height={40}
                        className="size-10 shrink-0 rounded-lg object-cover"
                      />
                      <span className="min-w-0 flex-1 text-sm">
                        <span
                          lang="en"
                          className="block font-medium text-gray-900 dark:text-white"
                        >
                          {name}
                        </span>
                        {option.name_hi && (
                          <span
                            lang="hi"
                            className="block text-xs text-gray-500 dark:text-gray-400"
                          >
                            {option.name_hi}
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        aria-label={t("remove", { name })}
                        onClick={() => onRemove(option.id)}
                        className="focus-visible:outline-brand-500 flex size-10 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:outline-2 dark:text-gray-400 dark:hover:bg-gray-800"
                      >
                        <CloseLineIcon aria-hidden="true" className="size-5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        ) : (
          <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
            {t("nothingSelected")}
          </p>
        )}
        <button
          type="button"
          disabled={!selected.length}
          onClick={onCreate}
          className="bg-brand-500 hover:bg-brand-600 focus-visible:outline-brand-500 disabled:bg-brand-300 mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed"
        >
          <PlusIcon aria-hidden="true" className="size-5" />
          {t("createRule")}
        </button>
        <button
          type="button"
          disabled={!selected.length}
          onClick={onClear}
          className="mt-2 h-10 w-full rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          {t("clearSelection")}
        </button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 text-sm dark:border-gray-800 dark:bg-gray-900">
        <h2 className="font-semibold text-gray-900 dark:text-white">
          {t("howTitle")}
        </h2>
        <ol className="mt-2 list-decimal space-y-1 ps-5 text-gray-600 dark:text-gray-400">
          <li>{t("howTick")}</li>
          <li>{t("howGroups")}</li>
          <li>{t("howSave")}</li>
          <li>{t("howVerify")}</li>
        </ol>
      </div>
      <p className="border-warning-200 bg-warning-50 text-warning-700 dark:border-warning-800 dark:bg-warning-500/10 dark:text-warning-400 rounded-xl border p-4 text-sm">
        {t("dimmedNote")}
      </p>
    </aside>
  );
}
