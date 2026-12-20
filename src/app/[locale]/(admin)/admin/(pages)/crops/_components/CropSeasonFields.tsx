"use client";

import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import SeasonIcon from "@/components/admin/common/SeasonIcon";
import { CalenderIcon } from "@/icons";
import type { CropFormValues, CropSeason } from "@/types/admin/crop";

export default function CropSeasonFields({
  form,
  seasons,
  loadFailed,
  busy,
  validate,
  onRetry,
}: {
  form: UseFormReturn<CropFormValues>;
  /** Active options merged with the crop's mapped seasons, in Season Master order. */
  seasons: CropSeason[];
  loadFailed: boolean;
  busy: boolean;
  validate: (selected: number[]) => true | string;
  onRetry: () => void;
}) {
  const t = useTranslations("crops");
  const active = useWatch({ control: form.control, name: "is_active" });
  const error = form.formState.errors.season_ids?.message;
  return (
    <Controller
      name="season_ids"
      control={form.control}
      rules={{ validate }}
      render={({ field }) => (
        <fieldset
          aria-describedby="crop-seasons-help crop-seasons-error"
          aria-invalid={!!error}
          className="min-w-0"
        >
          <legend className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">
            {t("fields.applicableSeasons")}
            {active && (
              <>
                {" "}
                <span aria-hidden="true" className="text-error-600">
                  *
                </span>
              </>
            )}
          </legend>
          {seasons.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {seasons.map((season) => {
                const checked = field.value.includes(season.id);
                const name = season.name ?? season.slug;
                return (
                  <label
                    key={season.id}
                    className={`focus-within:ring-brand-500/30 flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm focus-within:ring-2 ${
                      checked
                        ? "border-brand-300 bg-brand-50 dark:border-brand-800 dark:bg-brand-950"
                        : "border-gray-200 dark:border-gray-700"
                    } ${season.is_active ? "text-gray-800 dark:text-gray-200" : "text-gray-500 dark:text-gray-400"} ${busy ? "cursor-not-allowed opacity-60" : ""}`}
                  >
                    <input
                      ref={season === seasons[0] ? field.ref : undefined}
                      type="checkbox"
                      checked={checked}
                      disabled={busy}
                      onBlur={field.onBlur}
                      onChange={(event) =>
                        field.onChange(
                          event.target.checked
                            ? [...field.value, season.id]
                            : field.value.filter((id) => id !== season.id),
                        )
                      }
                      className="accent-brand-600 size-4 shrink-0"
                    />
                    {season.icon ? (
                      <SeasonIcon icon={season.icon} size={18} />
                    ) : (
                      <CalenderIcon
                        aria-hidden="true"
                        className="size-4.5 shrink-0 text-gray-500 dark:text-gray-400"
                      />
                    )}
                    <span>{name}</span>
                    {!season.is_active && (
                      <span className="text-theme-xs rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        {t("inactive")}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}
          {loadFailed ? (
            <div
              role="alert"
              className="text-error-600 dark:text-error-400 mt-2 flex flex-wrap items-center gap-2 text-sm"
            >
              <span>{t("form.seasonsLoadFailed")}</span>
              <button
                type="button"
                disabled={busy}
                onClick={onRetry}
                className="focus-visible:outline-brand-500 font-semibold underline focus-visible:outline-2 disabled:opacity-50"
              >
                {t("form.retry")}
              </button>
            </div>
          ) : (
            seasons.length === 0 && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t("form.noSeasons")}
              </p>
            )
          )}
          <p
            id="crop-seasons-help"
            className="mt-2 text-xs text-gray-500 dark:text-gray-400"
          >
            {t("form.seasonsHelp")}
          </p>
          <p
            id="crop-seasons-error"
            role="alert"
            className="text-error-600 dark:text-error-400 mt-1 text-xs whitespace-pre-line"
          >
            {error}
          </p>
        </fieldset>
      )}
    />
  );
}
