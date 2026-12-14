"use client";

import { useState } from "react";
import {
  Controller,
  useWatch,
  type UseFormRegisterReturn,
  type UseFormReturn,
} from "react-hook-form";
import { useTranslations } from "next-intl";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import type {
  SoilTestRegionScope,
  SoilTestStandardFormValues,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";
import StandardCard from "./StandardCard";

const errorClass = "mt-1 text-xs text-error-600 dark:text-error-400";

function ScopeCard({
  value,
  checked,
  title,
  help,
  input,
}: {
  value: SoilTestRegionScope;
  checked: boolean;
  title: string;
  help: string;
  input: UseFormRegisterReturn<"region_scope">;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${checked ? "border-brand-500 bg-brand-50 dark:bg-brand-950" : "border-gray-200 dark:border-gray-700"}`}
    >
      <input
        {...input}
        type="radio"
        value={value}
        className="accent-brand-600 mt-1 size-4 shrink-0"
      />
      <span>
        <span className="block text-sm font-semibold text-gray-800 dark:text-gray-200">
          {title}
        </span>
        <span className="text-xs text-gray-500 dark:text-gray-400">{help}</span>
      </span>
    </label>
  );
}

export default function StandardRegionScope({
  form,
  options,
  conflictCode,
  busy,
}: {
  form: UseFormReturn<SoilTestStandardFormValues>;
  options: SoilTestStandardOptions;
  /** Preview: an active standard that already covers this scope. */
  conflictCode: string | null;
  busy: boolean;
}) {
  const t = useTranslations("soilTestStandards");
  const [search, setSearch] = useState("");
  const {
    register,
    control,
    getValues,
    setValue,
    clearErrors,
    formState: { errors },
  } = form;
  const scope = useWatch({ control, name: "region_scope" });
  const scopeInput = register("region_scope", {
    required: t("validation.required"),
    onChange: (event) => {
      if (event.target.value !== "all") return;
      setValue("region_ids", [], { shouldDirty: true });
      clearErrors("region_ids");
    },
  });
  const states = options.states.filter((state) =>
    state.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <StandardCard number={2} title={t("region.title")} help={t("region.help")}>
      <fieldset disabled={busy}>
        <legend className="mb-3 text-sm font-medium text-gray-800 dark:text-gray-200">
          {t("region.scope")} *
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <ScopeCard
            value="all"
            checked={scope === "all"}
            title={t("allIndia")}
            help={t("region.allHelp")}
            input={scopeInput}
          />
          <ScopeCard
            value="specific"
            checked={scope === "specific"}
            title={t("region.specific")}
            help={t("region.specificHelp")}
            input={scopeInput}
          />
        </div>
        <p role="alert" className={errorClass}>
          {errors.region_scope?.message}
        </p>
      </fieldset>
      {scope === "specific" && (
        <Controller
          name="region_ids"
          control={control}
          rules={{
            validate: (ids) =>
              getValues("region_scope") === "all" ||
              ids.length > 0 ||
              t("validation.states"),
          }}
          render={({ field }) => (
            <div ref={field.ref} tabIndex={-1} className="space-y-3">
              <div>
                <Label htmlFor="standard-state-search">
                  {t("region.states")} *
                </Label>
                <Input
                  id="standard-state-search"
                  type="search"
                  value={search}
                  disabled={busy}
                  placeholder={t("region.searchStates")}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("region.selected", { count: field.value.length })}
              </p>
              <div
                role="group"
                aria-label={t("region.states")}
                data-error={errors.region_ids ? true : undefined}
                aria-describedby="standard-states-error"
                className="custom-scrollbar grid max-h-60 gap-1 overflow-y-auto rounded-lg border border-gray-200 p-2 sm:grid-cols-2 lg:grid-cols-3 dark:border-gray-700"
              >
                {states.map((state) => (
                  <label
                    key={state.id}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5"
                  >
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={field.value.includes(state.id)}
                      onChange={(event) =>
                        field.onChange(
                          event.target.checked
                            ? [...field.value, state.id]
                            : field.value.filter((id) => id !== state.id),
                        )
                      }
                      className="text-brand-500 focus:ring-brand-500 rounded"
                    />
                    {state.name}
                  </label>
                ))}
                {!states.length && (
                  <p className="p-2 text-sm text-gray-500 dark:text-gray-400">
                    {t("region.noStates")}
                  </p>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("region.hint")}
              </p>
              <p id="standard-states-error" role="alert" className={errorClass}>
                {errors.region_ids?.message}
              </p>
            </div>
          )}
        />
      )}
      {conflictCode && (
        <p
          role="status"
          className="bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300 rounded-lg p-3 text-sm"
        >
          {t("region.conflict", { code: conflictCode })}
        </p>
      )}
    </StandardCard>
  );
}
