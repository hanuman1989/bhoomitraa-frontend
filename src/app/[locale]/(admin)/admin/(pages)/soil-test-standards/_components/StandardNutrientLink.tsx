"use client";

import { useState } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import type {
  SoilTestParameterOption,
  SoilTestStandardFormValues,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";
import StandardCard from "./StandardCard";
import { statusName } from "./standardForm";

const note = "rounded-lg p-3 text-sm";
const warning = `${note} bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300`;
const info = `${note} bg-brand-25 text-gray-600 dark:bg-brand-500/10 dark:text-gray-300`;

/** The Fertilizer Recommendation columns a linked nutrient gets. */
function ColumnsPreview({
  code,
  parameter,
  options,
}: {
  code: string;
  parameter: SoilTestParameterOption;
  options: SoilTestStandardOptions;
}) {
  const t = useTranslations("soilTestStandards.nutrients"),
    locale = useLocale();
  const cell =
    "border border-gray-200 px-2 py-1.5 text-start whitespace-nowrap dark:border-gray-700";
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
        {t("columnsFor", { code })}
      </p>
      <div className="custom-scrollbar overflow-x-auto">
        <table className="text-xs text-gray-600 dark:text-gray-300">
          <thead className="bg-gray-50 dark:bg-gray-800/40">
            <tr>
              <th scope="col" className={`${cell} font-medium`}>
                {t("general")}
              </th>
              {parameter.statuses.map((status) => (
                <th key={status} scope="col" className={`${cell} font-medium`}>
                  {statusName(status, options.statuses, locale)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {["general", ...parameter.statuses].map((status) => (
                <td key={status} className={cell}>
                  {t("quantity")}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function StandardNutrientLink({
  form,
  options,
  busy,
}: {
  form: UseFormReturn<SoilTestStandardFormValues>;
  options: SoilTestStandardOptions;
  busy: boolean;
}) {
  const t = useTranslations("soilTestStandards.nutrients");
  const [search, setSearch] = useState("");
  const { control, formState } = form;
  const [parameterCode, linked] = useWatch({
    control,
    name: ["parameter_code", "nutrient_codes"],
  });
  const parameter = options.parameters.find(
    (item) => item.code === parameterCode,
  );
  const own = parameter?.nutrient_code ?? null;
  const locked = busy || !own;
  const query = search.trim().toLowerCase();
  const nutrients = [...options.nutrients]
    .sort((a, b) => Number(b.code === own) - Number(a.code === own))
    .filter(
      (nutrient) =>
        !query ||
        nutrient.code.toLowerCase().includes(query) ||
        nutrient.label.toLowerCase().includes(query),
    );
  const mismatched = linked.filter((code) => code !== own);

  return (
    <StandardCard number={4} title={t("title")} help={t("help")}>
      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <section className="min-w-0 space-y-4">
          {!parameter && <p className={info}>{t("chooseParameter")}</p>}
          {parameter && !own && (
            <p className={info}>
              {t("soilCondition", { parameter: parameter.label })}
            </p>
          )}
          {parameter && own && (
            <>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {t("explain")}
              </p>
              {linked.map((code) => (
                <ColumnsPreview
                  key={code}
                  code={code}
                  parameter={parameter}
                  options={options}
                />
              ))}
              {!linked.length && <p className={warning}>{t("noneLinked")}</p>}
              {mismatched.map((code) => (
                <p key={code} className={warning}>
                  {t("mismatch", { code, expected: own })}
                </p>
              ))}
            </>
          )}
          {formState.errors.nutrient_codes?.message && (
            <p
              role="alert"
              data-error
              className="text-error-600 dark:text-error-400 text-sm"
            >
              {formState.errors.nutrient_codes.message}
            </p>
          )}
        </section>
        <section
          aria-labelledby="standard-nutrients-heading"
          className="flex min-w-0 flex-col gap-3 self-start overflow-hidden rounded-xl border border-gray-200 p-4 dark:border-gray-700"
        >
          <h3
            id="standard-nutrients-heading"
            className="text-lg font-semibold text-gray-900 dark:text-white"
          >
            {t("panel")}
          </h3>
          <Label htmlFor="standard-nutrient-search" className="sr-only">
            {t("search")}
          </Label>
          <Input
            id="standard-nutrient-search"
            type="search"
            value={search}
            disabled={locked}
            placeholder={t("search")}
            onChange={(event) => setSearch(event.target.value)}
          />
          <h4 className="text-sm font-medium text-gray-900 dark:text-gray-200">
            {t("selected", { count: linked.length })}
          </h4>
          <Controller
            name="nutrient_codes"
            control={control}
            render={({ field }) => (
              <div
                ref={field.ref}
                tabIndex={-1}
                role="group"
                aria-label={t("panel")}
                className="custom-scrollbar max-h-80 overflow-y-auto overscroll-contain rounded-lg border border-gray-200 dark:border-gray-700"
              >
                {nutrients.map((nutrient) => (
                  <label
                    key={nutrient.code}
                    className={`flex items-center gap-3 border-b border-gray-100 p-3 text-sm last:border-0 dark:border-gray-800 ${locked ? "opacity-50" : "cursor-pointer"}`}
                  >
                    <input
                      type="checkbox"
                      disabled={locked}
                      checked={field.value.includes(nutrient.code)}
                      onChange={(event) =>
                        field.onChange(
                          event.target.checked
                            ? [...field.value, nutrient.code]
                            : field.value.filter(
                                (code) => code !== nutrient.code,
                              ),
                        )
                      }
                      className="text-brand-500 focus:ring-brand-500 rounded"
                    />
                    <span className="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                      {nutrient.code}
                    </span>
                    <span className="text-gray-700 dark:text-gray-200">
                      {nutrient.label}
                      {nutrient.code === own && (
                        <span className="text-success-600 dark:text-success-400 block text-xs">
                          {t("matches")}
                        </span>
                      )}
                    </span>
                  </label>
                ))}
                {!nutrients.length && (
                  <p className="p-4 text-sm text-gray-500 dark:text-gray-400">
                    {t("noResults")}
                  </p>
                )}
              </div>
            )}
          />
          <p className={info}>{t("note")}</p>
        </section>
      </div>
    </StandardCard>
  );
}
