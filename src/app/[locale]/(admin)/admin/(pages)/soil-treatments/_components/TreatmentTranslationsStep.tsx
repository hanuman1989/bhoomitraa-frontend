"use client";

import { useEffect } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { useTranslations } from "next-intl";
import { getLanguage, languages } from "@/i18n/languages";
import ComponentCard from "@/components/admin/common/ComponentCard";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import type { ActionResult } from "@/types/api";
import type {
  SoilTreatment,
  SoilTreatmentConfiguration,
  SoilTreatmentTranslation,
} from "@/types/admin/soilTreatment";

type TranslationValues = {
  translations: Record<
    string,
    { [K in keyof SoilTreatmentTranslation]: string }
  >;
};
const errorClass = "mt-1 text-xs text-error-600 dark:text-error-400";
const textClass =
  "focus:border-brand-300 focus:ring-brand-500/10 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 focus:ring-3 focus:outline-none disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export default function TreatmentTranslationsStep({
  treatment,
  configuration,
  busy,
  onDirty,
  onSave,
}: {
  treatment: SoilTreatment;
  configuration: SoilTreatmentConfiguration;
  busy: boolean;
  onDirty: (value: boolean) => void;
  onSave: (
    values: Record<string, SoilTreatmentTranslation>,
  ) => Promise<ActionResult<SoilTreatment>>;
}) {
  const t = useTranslations("soilTreatments");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<TranslationValues>({
    defaultValues: {
      translations: Object.fromEntries(
        languages.map(({ id }) => [
          id,
          {
            name: treatment.translations[id]?.name ?? "",
            short_description:
              treatment.translations[id]?.short_description ?? "",
            description: treatment.translations[id]?.description ?? "",
            benefits: treatment.translations[id]?.benefits ?? "",
            application_guidance:
              treatment.translations[id]?.application_guidance ?? "",
            precautions: treatment.translations[id]?.precautions ?? "",
            expected_improvement:
              treatment.translations[id]?.expected_improvement ?? "",
          },
        ]),
      ),
    },
    mode: "onTouched",
  });
  const unsupported = languages.some(
    ({ id }) => !configuration.languages.some((option) => option.value === id),
  );
  useEffect(() => onDirty(isDirty), [isDirty, onDirty]);
  function validateText(value: string, limit: number, required = false) {
    if (required && !value.trim()) return t("validation.required");
    if ([...value].length > limit) return t("validation.max", { count: limit });
    return !/<\s*\/?\s*[a-z][^>]*>/iu.test(value) || t("validation.plainText");
  }
  async function submit(values: TranslationValues) {
    if (busy || unsupported) return;
    const translations: Record<string, SoilTreatmentTranslation> = {};
    for (const { id } of languages) {
      const value = values.translations[id];
      translations[id] = {
        name: value.name,
        short_description: value.short_description || null,
        description: value.description,
        benefits: value.benefits || null,
        application_guidance: value.application_guidance || null,
        precautions: value.precautions || null,
        expected_improvement: value.expected_improvement || null,
      };
    }
    const result = await onSave(translations);
    for (const [field, messages] of Object.entries(result.errors ?? {})) {
      const [, locale, key] = field.split(".");
      if (
        field.startsWith("translations.") &&
        values.translations[locale] &&
        Object.hasOwn(values.translations[locale], key) &&
        messages[0]
      )
        setError(field as FieldPath<TranslationValues>, {
          type: "server",
          message: messages[0],
        });
    }
  }
  return (
    <form
      id="treatment-step-3"
      noValidate
      onSubmit={(event) => void handleSubmit(submit)(event)}
      aria-busy={busy}
    >
      <ComponentCard
        title={t("translations.title")}
        desc={t("translations.description")}
      >
        {unsupported && (
          <p
            role="alert"
            className="text-error-600 dark:text-error-400 text-sm"
          >
            {t("translations.unsupported")}
          </p>
        )}
        <fieldset
          disabled={busy || unsupported}
          className="grid min-w-0 gap-5 xl:grid-cols-2"
        >
          <legend className="sr-only">{t("translations.title")}</legend>
          {languages.map(({ id }) => {
            const language = getLanguage(id),
              fieldErrors = errors.translations?.[id];
            return (
              <section
                key={id}
                lang={id}
                dir={language.dir}
                aria-labelledby={`treatment-language-${id}`}
                className="min-w-0 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
              >
                <header className="bg-brand-50 dark:bg-brand-500/10 flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <h3
                    id={`treatment-language-${id}`}
                    className="flex items-center gap-3 font-semibold text-gray-950 dark:text-white"
                  >
                    <span className="bg-brand-500 rounded-full px-3 py-1 text-xs text-white">
                      {id.toUpperCase()}
                    </span>
                    {language.name}
                  </h3>
                  {configuration.default_locale === id && (
                    <span className="text-brand-700 dark:text-brand-300 text-xs font-medium">
                      {t("translations.default")}
                    </span>
                  )}
                </header>
                <div className="space-y-4 p-5">
                  <div>
                    <Label htmlFor={`treatment-${id}-name`}>
                      {t("fields.name")} *
                    </Label>
                    <Input
                      id={`treatment-${id}-name`}
                      error={!!fieldErrors?.name}
                      {...register(`translations.${id}.name`, {
                        validate: (value) => validateText(value, 255, true),
                      })}
                      placeholder={t("translations.namePlaceholder", {
                        language: language.name,
                      })}
                      aria-required="true"
                      aria-invalid={!!fieldErrors?.name}
                      aria-describedby={`treatment-${id}-name-error`}
                    />
                    <p
                      id={`treatment-${id}-name-error`}
                      role="alert"
                      className={errorClass}
                    >
                      {fieldErrors?.name?.message}
                    </p>
                  </div>
                  <div>
                    <Label htmlFor={`treatment-${id}-short_description`}>
                      {t("fields.short_description")}
                    </Label>
                    <textarea
                      id={`treatment-${id}-short_description`}
                      rows={fieldErrors?.short_description ? 4 : 3}
                      className={textClass}
                      {...register(`translations.${id}.short_description`, {
                        validate: (value) => validateText(value, 500, false),
                      })}
                      placeholder={t(
                        "translations.short_descriptionPlaceholder",
                        { language: language.name },
                      )}
                      aria-required="false"
                      aria-invalid={!!fieldErrors?.short_description}
                      aria-describedby={`treatment-${id}-short_description-error`}
                    />
                    <p
                      id={`treatment-${id}-short_description-error`}
                      role="alert"
                      className={errorClass}
                    >
                      {fieldErrors?.short_description?.message}
                    </p>
                  </div>
                  <div>
                    <Label htmlFor={`treatment-${id}-description`}>
                      {t("fields.description")} *
                    </Label>
                    <textarea
                      id={`treatment-${id}-description`}
                      rows={fieldErrors?.description ? 4 : 3}
                      className={textClass}
                      {...register(`translations.${id}.description`, {
                        validate: (value) => validateText(value, 16000, true),
                      })}
                      placeholder={t("translations.descriptionPlaceholder", {
                        language: language.name,
                      })}
                      aria-required="true"
                      aria-invalid={!!fieldErrors?.description}
                      aria-describedby={`treatment-${id}-description-error`}
                    />
                    <p
                      id={`treatment-${id}-description-error`}
                      role="alert"
                      className={errorClass}
                    >
                      {fieldErrors?.description?.message}
                    </p>
                  </div>
                  <div>
                    <Label htmlFor={`treatment-${id}-benefits`}>
                      {t("fields.benefits")}
                    </Label>
                    <textarea
                      id={`treatment-${id}-benefits`}
                      rows={fieldErrors?.benefits ? 4 : 3}
                      className={textClass}
                      {...register(`translations.${id}.benefits`, {
                        validate: (value) => validateText(value, 16000, false),
                      })}
                      placeholder={t("translations.benefitsPlaceholder", {
                        language: language.name,
                      })}
                      aria-required="false"
                      aria-invalid={!!fieldErrors?.benefits}
                      aria-describedby={`treatment-${id}-benefits-error`}
                    />
                    <p
                      id={`treatment-${id}-benefits-error`}
                      role="alert"
                      className={errorClass}
                    >
                      {fieldErrors?.benefits?.message}
                    </p>
                  </div>
                  <div>
                    <Label htmlFor={`treatment-${id}-application_guidance`}>
                      {t("fields.application_guidance")}
                    </Label>
                    <textarea
                      id={`treatment-${id}-application_guidance`}
                      rows={fieldErrors?.application_guidance ? 4 : 3}
                      className={textClass}
                      {...register(`translations.${id}.application_guidance`, {
                        validate: (value) => validateText(value, 16000, false),
                      })}
                      placeholder={t(
                        "translations.application_guidancePlaceholder",
                        { language: language.name },
                      )}
                      aria-required="false"
                      aria-invalid={!!fieldErrors?.application_guidance}
                      aria-describedby={`treatment-${id}-application_guidance-error`}
                    />
                    <p
                      id={`treatment-${id}-application_guidance-error`}
                      role="alert"
                      className={errorClass}
                    >
                      {fieldErrors?.application_guidance?.message}
                    </p>
                  </div>
                  <div>
                    <Label htmlFor={`treatment-${id}-precautions`}>
                      {t("fields.precautions")}
                    </Label>
                    <textarea
                      id={`treatment-${id}-precautions`}
                      rows={fieldErrors?.precautions ? 4 : 3}
                      className={textClass}
                      {...register(`translations.${id}.precautions`, {
                        validate: (value) => validateText(value, 16000, false),
                      })}
                      placeholder={t("translations.precautionsPlaceholder", {
                        language: language.name,
                      })}
                      aria-required="false"
                      aria-invalid={!!fieldErrors?.precautions}
                      aria-describedby={`treatment-${id}-precautions-error`}
                    />
                    <p
                      id={`treatment-${id}-precautions-error`}
                      role="alert"
                      className={errorClass}
                    >
                      {fieldErrors?.precautions?.message}
                    </p>
                  </div>
                  <div>
                    <Label htmlFor={`treatment-${id}-expected_improvement`}>
                      {t("fields.expected_improvement")}
                    </Label>
                    <textarea
                      id={`treatment-${id}-expected_improvement`}
                      rows={fieldErrors?.expected_improvement ? 4 : 3}
                      className={textClass}
                      {...register(`translations.${id}.expected_improvement`, {
                        validate: (value) => validateText(value, 16000, false),
                      })}
                      placeholder={t(
                        "translations.expected_improvementPlaceholder",
                        { language: language.name },
                      )}
                      aria-required="false"
                      aria-invalid={!!fieldErrors?.expected_improvement}
                      aria-describedby={`treatment-${id}-expected_improvement-error`}
                    />
                    <p
                      id={`treatment-${id}-expected_improvement-error`}
                      role="alert"
                      className={errorClass}
                    >
                      {fieldErrors?.expected_improvement?.message}
                    </p>
                  </div>
                </div>
              </section>
            );
          })}
        </fieldset>
      </ComponentCard>
    </form>
  );
}
