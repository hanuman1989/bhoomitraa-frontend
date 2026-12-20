"use client";

import { useState } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { useTranslations } from "next-intl";
import { CloseLineIcon } from "@/icons";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import type { RecommendationNutrientOption } from "@/types/admin/fertilizerRecommendation";
import { nutrientGroups } from "./NutrientChips";

/** Search and pick several nutrients; added ones stay listed but disabled. */
export default function AddNutrientDialog({
  nutrients,
  added,
  onAdd,
  onClose,
}: {
  nutrients: RecommendationNutrientOption[];
  added: string[];
  onAdd: (codes: string[]) => void;
  onClose: () => void;
}) {
  const t = useTranslations("fertilizerRecommendations.addDialog");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const query = search.trim().toLowerCase();
  const groups = nutrientGroups(
    nutrients.filter(
      (nutrient) =>
        !query ||
        nutrient.code.toLowerCase().includes(query) ||
        nutrient.label.toLowerCase().includes(query),
    ),
  );

  return (
    <Dialog open onClose={onClose} className="relative z-99999">
      <DialogBackdrop className="fixed inset-0 bg-gray-950/50 backdrop-blur-sm" />
      <div className="fixed inset-0 overflow-y-auto p-3">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="shadow-theme-xl flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col rounded-2xl bg-white dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3 dark:border-gray-800">
              <DialogTitle className="text-lg font-semibold text-gray-900 dark:text-white">
                {t("title")}
              </DialogTitle>
              <button
                type="button"
                onClick={onClose}
                aria-label={t("close")}
                className="flex size-11 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
              >
                <CloseLineIcon aria-hidden="true" className="size-5" />
              </button>
            </div>
            <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div>
                <Label htmlFor="add-nutrient-search">{t("search")}</Label>
                <Input
                  id="add-nutrient-search"
                  type="search"
                  value={search}
                  autoFocus
                  placeholder={t("searchPlaceholder")}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              {groups.map(({ group, label, nutrients: items }) => (
                <section key={group} aria-label={label}>
                  <h3 className="mb-1.5 text-xs font-semibold text-gray-600 dark:text-gray-400">
                    {label}
                  </h3>
                  <div className="space-y-1.5">
                    {items.map((nutrient) => {
                      const done = added.includes(nutrient.code);
                      const checked = done || picked.includes(nutrient.code);
                      return (
                        <label
                          key={nutrient.code}
                          className={`flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm ${done ? "border-gray-200 bg-gray-50 text-gray-500 dark:border-gray-800 dark:bg-gray-800/40 dark:text-gray-400" : checked ? "border-brand-500 bg-brand-50 dark:bg-brand-500/15 cursor-pointer" : "cursor-pointer border-gray-200 dark:border-gray-700"}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={done}
                            onChange={(event) =>
                              setPicked((codes) =>
                                event.target.checked
                                  ? [...codes, nutrient.code]
                                  : codes.filter(
                                      (code) => code !== nutrient.code,
                                    ),
                              )
                            }
                            className="text-brand-500 focus:ring-brand-500 rounded"
                          />
                          <span className="flex-1">
                            <span
                              className={`block ${done ? "" : "font-semibold text-gray-900 dark:text-white"}`}
                            >
                              {nutrient.label}
                            </span>
                            {!done && (
                              <span className="block text-xs text-gray-500 dark:text-gray-400">
                                {nutrient.soil_test.available
                                  ? t("levels", {
                                      count: nutrient.soil_test.levels.length,
                                    })
                                  : nutrient.soil_test.reason}
                              </span>
                            )}
                          </span>
                          {done && (
                            <span className="text-xs font-semibold">
                              {t("added")}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </section>
              ))}
              {!groups.length && (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t("noMatch")}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-3 dark:border-gray-800">
              <span
                aria-live="polite"
                className="text-sm text-gray-600 dark:text-gray-400"
              >
                {t("selected", { count: picked.length })}
              </span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 rounded-lg border border-gray-300 px-4 text-sm text-gray-700 dark:border-gray-700 dark:text-gray-200"
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  disabled={!picked.length}
                  onClick={() => onAdd(picked)}
                  className="bg-brand-500 hover:bg-brand-600 h-10 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {t("add", { count: picked.length })}
                </button>
              </div>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
