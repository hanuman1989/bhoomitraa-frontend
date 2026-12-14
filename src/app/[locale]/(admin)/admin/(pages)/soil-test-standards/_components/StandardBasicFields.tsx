"use client";

import { useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import FilterSelect from "@/components/admin/common/FilterSelect";
import type {
  SoilTestStandardFormValues,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";
import StandardCard from "./StandardCard";
import { parameterChanges } from "./standardForm";

const errorClass = "mt-1 text-xs text-error-600 dark:text-error-400";

export default function StandardBasicFields({
  form,
  options,
  savedCode,
  busy,
}: {
  form: UseFormReturn<SoilTestStandardFormValues>;
  options: SoilTestStandardOptions;
  /** The saved code on edit; null on create. */
  savedCode: string | null;
  busy: boolean;
}) {
  const t = useTranslations("soilTestStandards");
  const {
    register,
    control,
    getValues,
    setValue,
    clearErrors,
    formState: { errors },
  } = form;
  const parameterCode = useWatch({ control, name: "parameter_code" });
  const parameter = options.parameters.find(
    (item) => item.code === parameterCode,
  );
  const editing = savedCode !== null;
  const required = { required: t("validation.required") };

  function changeParameter(code: string) {
    const changes = parameterChanges(
      getValues(),
      options.parameters.find((item) => item.code === code),
    );
    const dirty = { shouldDirty: true };
    setValue("unit_code", changes.unit_code, dirty);
    setValue("reporting_basis", changes.reporting_basis, dirty);
    setValue("test_method", changes.test_method, dirty);
    setValue("ranges", changes.ranges, dirty);
    setValue("nutrient_codes", changes.nutrient_codes, dirty);
    clearErrors();
  }

  return (
    <StandardCard number={1} title={t("basic.title")} help={t("basic.help")}>
      <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2">
        <legend className="sr-only">{t("basic.title")}</legend>
        <div>
          <FilterSelect
            {...register("parameter_code", {
              ...required,
              onChange: (event) => changeParameter(event.target.value),
            })}
            id="standard-parameter"
            label={`${t("basic.parameter")} *`}
            disabled={editing || busy}
            aria-invalid={!!errors.parameter_code}
            aria-describedby="standard-parameter-error standard-parameter-help"
          >
            <option value="">{t("basic.selectParameter")}</option>
            {options.parameters.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </FilterSelect>
          {editing && (
            <p
              id="standard-parameter-help"
              className="mt-1 text-xs text-gray-500 dark:text-gray-400"
            >
              {t("basic.parameterLocked")}
            </p>
          )}
          <p id="standard-parameter-error" role="alert" className={errorClass}>
            {errors.parameter_code?.message}
          </p>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">
            {t("basic.code")}
          </p>
          <p
            className={`flex h-9 items-center rounded-lg border border-dashed border-gray-300 bg-gray-50 px-3 text-sm dark:border-gray-700 dark:bg-gray-800/40 ${editing ? "font-mono text-gray-900 dark:text-white" : "text-gray-500 dark:text-gray-400"}`}
          >
            {savedCode ?? t("basic.codeGenerated")}
          </p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {t("basic.codeHelp")}
          </p>
        </div>
      </fieldset>
      <fieldset
        disabled={busy || !parameter}
        className="grid items-start gap-4 md:grid-cols-3"
      >
        <legend className="sr-only">{t("basic.measurement")}</legend>
        <div>
          <FilterSelect
            {...register("unit_code", required)}
            id="standard-unit"
            label={`${t("basic.unit")} *`}
            aria-invalid={!!errors.unit_code}
            aria-describedby="standard-unit-error"
          >
            <option value="">
              {t(parameter ? "basic.select" : "basic.selectFirst")}
            </option>
            {parameter?.units.map((unit) => (
              <option key={unit.code} value={unit.code}>
                {unit.label}
              </option>
            ))}
          </FilterSelect>
          <p id="standard-unit-error" role="alert" className={errorClass}>
            {errors.unit_code?.message}
          </p>
        </div>
        <div>
          <FilterSelect
            {...register("reporting_basis", required)}
            id="standard-basis"
            label={`${t("basic.basis")} *`}
            aria-invalid={!!errors.reporting_basis}
            aria-describedby="standard-basis-error"
          >
            <option value="">
              {t(parameter ? "basic.select" : "basic.selectFirst")}
            </option>
            {parameter?.bases.map((basis) => (
              <option key={basis.code} value={basis.code}>
                {basis.label}
              </option>
            ))}
          </FilterSelect>
          <p id="standard-basis-error" role="alert" className={errorClass}>
            {errors.reporting_basis?.message}
          </p>
        </div>
        <div>
          <FilterSelect
            {...register("test_method")}
            id="standard-method"
            label={t("basic.method")}
            aria-invalid={!!errors.test_method}
            aria-describedby="standard-method-help standard-method-error"
          >
            <option value="">{t("noMethod")}</option>
            {parameter?.methods.map((code) => (
              <option key={code} value={code}>
                {options.methods.find((method) => method.code === code)
                  ?.label ?? code}
              </option>
            ))}
          </FilterSelect>
          <p
            id="standard-method-help"
            className="mt-1 text-xs text-gray-500 dark:text-gray-400"
          >
            {t("basic.methodHelp")}
          </p>
          <p id="standard-method-error" role="alert" className={errorClass}>
            {errors.test_method?.message}
          </p>
        </div>
      </fieldset>
    </StandardCard>
  );
}
