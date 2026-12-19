"use client";

import type { ReactNode } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import type {
  FertilizerRecommendationFormValues,
  NamedRecord,
} from "@/types/admin/fertilizerRecommendation";

const FIELDS = {
  variety: ["variety_scope", "crop_variety_ids"],
  season: ["season_scope", "season_ids"],
  region: ["region_scope", "region_ids"],
} as const;
const errorClass = "mt-1 text-xs text-error-600 dark:text-error-400";

/** "All" or "Specific", with one tick per item when specific. */
export default function ScopePicker({
  form,
  kind,
  items,
  busy,
  notice,
  hint,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  kind: keyof typeof FIELDS;
  items: NamedRecord[];
  busy: boolean;
  /** Shown instead of the ticks, e.g. "Choose a crop first". */
  notice?: ReactNode;
  hint?: string;
}) {
  const t = useTranslations("fertilizerRecommendations.form");
  const [scopeName, idsName] = FIELDS[kind];
  const { register, control, getValues, formState } = form;
  const scope = useWatch({ control, name: scopeName });
  const error = formState.errors[idsName]?.message;
  const errorId = `recommendation-${kind}-error`;

  return (
    <fieldset
      disabled={busy}
      className="min-w-0 space-y-3 rounded-xl border border-gray-200 p-4 dark:border-gray-700"
    >
      <legend className="px-1 text-sm font-semibold text-gray-800 dark:text-gray-200">
        {t(`${kind}.title`)}
      </legend>
      <div className="grid grid-cols-2 gap-2">
        {(["all", "specific"] as const).map((value) => (
          <label
            key={value}
            className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-semibold ${scope === value ? "border-brand-500 bg-brand-50 dark:bg-brand-500/15 text-gray-900 dark:text-white" : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300"}`}
          >
            <input
              {...register(scopeName)}
              type="radio"
              value={value}
              className="accent-brand-600 size-4 shrink-0"
            />
            {t(`${kind}.${value}`)}
          </label>
        ))}
      </div>
      {scope === "specific" && (
        <Controller
          name={idsName}
          control={control}
          rules={{
            validate: (ids) =>
              getValues(scopeName) === "all" ||
              ids.length > 0 ||
              t(`${kind}.required`),
          }}
          render={({ field }) =>
            notice ? (
              <div ref={field.ref} tabIndex={-1}>
                {notice}
              </div>
            ) : (
              <div
                ref={field.ref}
                tabIndex={-1}
                role="group"
                aria-label={t(`${kind}.title`)}
                aria-describedby={errorId}
                data-error={error ? true : undefined}
                className="flex flex-wrap gap-2"
              >
                {items.map((item) => {
                  const checked = field.value.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm ${checked ? "border-brand-500 bg-brand-50 dark:bg-brand-500/15" : "border-gray-300 dark:border-gray-700"} text-gray-700 dark:text-gray-200`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={busy}
                        onChange={(event) =>
                          field.onChange(
                            event.target.checked
                              ? [...field.value, item.id]
                              : field.value.filter((id) => id !== item.id),
                          )
                        }
                        className="text-brand-500 focus:ring-brand-500 rounded"
                      />
                      {item.name ?? `#${item.id}`}
                    </label>
                  );
                })}
                {!items.length && (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {t(`${kind}.none`)}
                  </p>
                )}
              </div>
            )
          }
        />
      )}
      <p id={errorId} role="alert" className={errorClass}>
        {error}
      </p>
      {hint && (
        <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>
      )}
    </fieldset>
  );
}
