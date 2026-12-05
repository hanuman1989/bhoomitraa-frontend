"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Input from "@/components/admin/form/input/InputField";
import Badge from "@/components/admin/ui/badge/Badge";
import { ChevronDownIcon, SearchIcon } from "@/icons";
import { cn } from "@/utils";
import type {
  BuilderCategory,
  BuilderOption,
} from "@/types/admin/soilProblemRule";
import AssessmentOptionCard from "./AssessmentOptionCard";

const matches = (option: BuilderOption, search: string) =>
  !search ||
  !!option.name?.toLowerCase().includes(search.toLowerCase()) ||
  !!option.name_hi?.includes(search);

export default function AssessmentCategories({
  categories,
  selected,
  onToggle,
}: {
  categories: BuilderCategory[];
  selected: number[];
  onToggle: (id: number) => void;
}) {
  const t = useTranslations("soilProblemRules.build");
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const text = search.trim();
  const visible = categories
    .map((category) => ({
      ...category,
      options: category.options.filter((option) => matches(option, text)),
    }))
    .filter((category) => category.options.length > 0);

  return (
    <section
      aria-label={t("optionsLabel")}
      className="min-w-0 flex-1 space-y-4"
    >
      <div className="shadow-theme-xs flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">
        <div className="relative min-w-0 flex-1 basis-60">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-2 z-1 size-5 text-gray-500"
          />
          <Input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="ps-10"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setCollapsed([]);
            setSearch("");
          }}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          {t("expandAll")}
        </button>
        <button
          type="button"
          onClick={() =>
            setCollapsed(categories.map((category) => category.key))
          }
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          {t("collapseAll")}
        </button>
      </div>

      {visible.map((category) => {
        // While searching, every category with a match stays open.
        const open = !!text || !collapsed.includes(category.key);
        const count = category.options.filter((option) =>
          selected.includes(option.id),
        ).length;
        const panelId = `rule-category-${category.key}`;
        return (
          <div
            key={category.key}
            className="shadow-theme-xs rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
          >
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() =>
                setCollapsed((current) =>
                  open
                    ? [...current, category.key]
                    : current.filter((key) => key !== category.key),
                )
              }
              className="focus-visible:outline-brand-500 flex min-h-14 w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-start focus-visible:outline-2"
            >
              <span className="text-base font-semibold text-gray-900 dark:text-white">
                {category.label}
              </span>
              <span
                lang="hi"
                className="text-sm text-gray-500 dark:text-gray-400"
              >
                {category.label_hi}
              </span>
              <Badge size="sm" color="light">
                {t(
                  category.selection_mode === "multiple"
                    ? "multiple"
                    : "single",
                )}
              </Badge>
              <span className="ms-auto flex items-center gap-3">
                {count > 0 && (
                  <Badge size="sm" color="primary">
                    {t("selectedCount", { count })}
                  </Badge>
                )}
                <ChevronDownIcon
                  aria-hidden="true"
                  className={cn(
                    "size-5 text-gray-500 transition",
                    open && "rotate-180",
                  )}
                />
              </span>
            </button>
            {open && (
              <div
                id={panelId}
                className="xsm:grid-cols-3 grid grid-cols-2 gap-3 px-4 pb-4 sm:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6"
              >
                {category.options.map((option) => (
                  <AssessmentOptionCard
                    key={option.id}
                    option={option}
                    selected={selected.includes(option.id)}
                    onToggle={onToggle}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}

      {!visible.length && (
        <p className="rounded-xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400">
          {t("noMatch", { search: text })}
        </p>
      )}
    </section>
  );
}
