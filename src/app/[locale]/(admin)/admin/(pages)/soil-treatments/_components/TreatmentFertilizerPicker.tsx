"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { searchTreatmentFertilizers } from "@/actions/admin/soilTreatments";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import ImagePreview from "@/components/common/ImagePreview";
import type { PaginatedResponse } from "@/types/api";
import type { TreatmentFertilizer } from "@/types/admin/soilTreatment";

export default function TreatmentFertilizerPicker({
  value,
  disabled,
  onChange,
}: {
  value: TreatmentFertilizer[];
  disabled: boolean;
  onChange: (value: TreatmentFertilizer[]) => void;
}) {
  const t = useTranslations("soilTreatments");
  const [search, setSearch] = useState({ text: "", page: 1, attempt: 0 });
  const key = JSON.stringify(search);
  const [result, setResult] = useState<{
    key: string;
    page?: PaginatedResponse<TreatmentFertilizer>;
    error?: string;
  }>({ key: "" });
  const current = result.key === key ? result : undefined;
  useEffect(() => {
    if (disabled || result.key === key) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const response = await searchTreatmentFertilizers(
          search.text,
          search.page,
        );
        if (active)
          setResult(
            response.success && response.data
              ? { key, page: response.data }
              : { key, error: response.message || t("feedback.loadFailed") },
          );
      } catch {
        if (active) setResult({ key, error: t("feedback.loadFailed") });
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [disabled, key, result.key, search.text, search.page, t]);
  function toggle(fertilizer: TreatmentFertilizer) {
    if (disabled) return;
    onChange(
      value.some((item) => item.id === fertilizer.id)
        ? value.filter((item) => item.id !== fertilizer.id)
        : [...value, fertilizer],
    );
  }
  return (
    <div className="space-y-4">
      <Label htmlFor="treatment-fertilizer-search" className="sr-only">
        {t("relations.searchFertilizers")}
      </Label>
      <Input
        id="treatment-fertilizer-search"
        type="search"
        maxLength={255}
        placeholder={t("relations.searchFertilizers")}
        disabled={disabled}
        value={search.text}
        onChange={(event) =>
          setSearch({ text: event.target.value, page: 1, attempt: 0 })
        }
      />
      <div>
        <h4 className="mb-2 text-sm font-medium text-gray-900 dark:text-gray-200">
          {t("relations.selectedFertilizers", { count: value.length })}
        </h4>
        <ul className="space-y-2">
          {value.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-2 text-sm dark:border-gray-700"
            >
              <div className="min-w-0 break-words text-gray-700 dark:text-gray-300">
                {item.name ?? item.name_en ?? String(item.id)}
                {!item.is_eligible && (
                  <p className="text-warning-600 dark:text-warning-400 text-xs">
                    {t("relations.savedIneligible")}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => toggle(item)}
                className="text-error-600 dark:text-error-400 shrink-0 px-2 py-1 underline disabled:opacity-50"
                aria-label={t("relations.removeFertilizer", {
                  name: item.name ?? item.name_en ?? String(item.id),
                })}
              >
                {t("remove")}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {!current && (
        <p role="status" className="text-sm text-gray-500">
          {t("loading")}
        </p>
      )}
      {current?.error && (
        <div
          role="alert"
          className="text-error-600 dark:text-error-400 text-sm"
        >
          <p>{current.error}</p>
          <button
            type="button"
            onClick={() =>
              setSearch({ ...search, attempt: search.attempt + 1 })
            }
            className="min-h-9 underline"
          >
            {t("retry")}
          </button>
        </div>
      )}
      {current?.page && (
        <>
          <div className="custom-scrollbar max-h-80 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700">
            {current.page.data.map((item) => (
              <label
                key={item.id}
                className="flex items-center gap-3 border-b border-gray-100 p-3 text-sm last:border-0 dark:border-gray-800"
              >
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={value.some((selected) => selected.id === item.id)}
                  onChange={() => toggle(item)}
                  className="text-brand-500 focus:ring-brand-500 rounded"
                />
                <ImagePreview
                  src={item.image_url ?? ""}
                  alt=""
                  width={44}
                  height={36}
                  className="h-9 w-11 rounded object-cover"
                />
                <span className="break-words text-gray-700 dark:text-gray-200">
                  {item.name ?? item.name_en ?? String(item.id)}
                </span>
              </label>
            ))}
            {!current.page.data.length && (
              <p className="p-4 text-sm text-gray-500">
                {t("relations.noResults")}
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 text-sm text-gray-600 dark:text-gray-400">
            <button
              type="button"
              disabled={disabled || search.page <= 1}
              onClick={() => setSearch({ ...search, page: search.page - 1 })}
              className="min-h-9 underline disabled:opacity-40"
            >
              {t("previous")}
            </button>
            <span>
              {t("pageOf", {
                page: current.page.pagination.current_page,
                total: current.page.pagination.last_page,
              })}
            </span>
            <button
              type="button"
              disabled={
                disabled || search.page >= current.page.pagination.last_page
              }
              onClick={() => setSearch({ ...search, page: search.page + 1 })}
              className="min-h-9 underline disabled:opacity-40"
            >
              {t("next")}
            </button>
          </div>
        </>
      )}
      <p className="bg-brand-25 dark:bg-brand-500/10 rounded-lg p-3 text-sm text-gray-600 dark:text-gray-300">
        {t("relations.fertilizerHelp")}
      </p>
    </div>
  );
}
