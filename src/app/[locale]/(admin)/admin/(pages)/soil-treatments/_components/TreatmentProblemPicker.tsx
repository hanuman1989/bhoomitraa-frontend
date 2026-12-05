"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { searchTreatmentProblems } from "@/actions/admin/soilTreatments";
import ImagePreview from "@/components/common/ImagePreview";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import type {
  SoilProblemsResponse,
  SoilProblemListItem,
} from "@/types/admin/soilProblem";
import type { TreatmentProblemReference } from "@/types/admin/soilTreatment";

export default function TreatmentProblemPicker({
  value,
  excluded,
  disabled,
  onChange,
}: {
  value: TreatmentProblemReference | null;
  excluded: number[];
  disabled: boolean;
  onChange: (value: TreatmentProblemReference) => void;
}) {
  const t = useTranslations("soilTreatments");
  const [search, setSearch] = useState({ text: "", page: 1, attempt: 0 });
  const key = JSON.stringify(search);
  const [result, setResult] = useState<{
    key: string;
    page?: SoilProblemsResponse;
    error?: string;
  }>({ key: "" });
  const current = result.key === key ? result : undefined;
  useEffect(() => {
    if (disabled || result.key === key) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const response = await searchTreatmentProblems(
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
  }, [disabled, result.key, key, search.text, search.page, t]);
  function select(problem: SoilProblemListItem) {
    onChange({
      id: problem.id,
      name: problem.name,
      name_en: problem.name_en,
      name_hi: problem.name_hi,
      image_url: problem.image_url,
      problem_type: problem.problem_type,
      verification_status: problem.verification_status,
      is_active: problem.is_active,
      is_eligible:
        problem.is_active && problem.verification_status === "verified",
    });
  }
  return (
    <div className="space-y-3">
      <Label htmlFor="treatment-problem-search">
        {t("relations.searchProblems")}
      </Label>
      <Input
        id="treatment-problem-search"
        type="search"
        maxLength={255}
        disabled={disabled}
        value={search.text}
        onChange={(event) =>
          setSearch({ text: event.target.value, page: 1, attempt: 0 })
        }
      />
      {value && (
        <p className="text-brand-700 dark:text-brand-300 text-sm">
          {t("relations.selectedProblem", {
            name: value.name ?? value.name_en ?? String(value.id),
          })}
          {!value.is_eligible && (
            <span className="text-warning-600 dark:text-warning-400 ms-2">
              {t("relations.ineligible")}
            </span>
          )}
        </p>
      )}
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
          <div className="custom-scrollbar max-h-60 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700">
            {current.page.data.map((problem) => (
              <label
                key={problem.id}
                className="flex items-center gap-3 border-b border-gray-100 p-3 text-sm last:border-0 dark:border-gray-800"
              >
                <input
                  type="radio"
                  name="mapping-problem"
                  disabled={disabled || excluded.includes(problem.id)}
                  checked={value?.id === problem.id}
                  onChange={() => select(problem)}
                  className="text-brand-500 focus:ring-brand-500"
                />
                <ImagePreview
                  src={problem.image_url ?? ""}
                  alt=""
                  width={40}
                  height={32}
                  className="h-8 w-10 rounded object-cover"
                />
                <span className="min-w-0 break-words text-gray-900 dark:text-gray-200">
                  {problem.name ?? problem.name_en ?? problem.slug}
                  {(!problem.is_active ||
                    problem.verification_status !== "verified") && (
                    <span className="ms-2 text-xs text-gray-500">
                      {t("relations.ineligible")}
                    </span>
                  )}
                  {excluded.includes(problem.id) && (
                    <span className="ms-2 text-xs text-gray-500">
                      {t("relations.alreadyMapped")}
                    </span>
                  )}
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
    </div>
  );
}
