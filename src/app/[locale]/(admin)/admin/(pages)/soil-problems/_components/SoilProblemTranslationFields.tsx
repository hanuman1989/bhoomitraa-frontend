"use client";

import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import { getLanguage, languages } from "@/i18n/languages";
import Input from "@/components/admin/form/input/InputField";
import TextArea from "@/components/admin/form/input/TextArea";
import Label from "@/components/admin/form/Label";
import type {
  SoilProblemConfiguration,
  SoilProblemFormValues,
  SoilProblemTranslation,
} from "@/types/admin/soilProblem";

export default function SoilProblemTranslationFields({
  form,
  configuration,
}: {
  form: UseFormReturn<SoilProblemFormValues>;
  configuration: SoilProblemConfiguration;
}) {
  const t = useTranslations("soilProblems"),
    {
      register,
      control,
      formState: { errors },
    } = form;
  const row = "grid gap-2 sm:grid-cols-3 sm:items-start";
  function rules(max: number, required = false) {
    return {
      maxLength: { value: max, message: t("validation.max", { count: max }) },
      validate: {
        required: (value: string) =>
          !required || !!value.trim() || t("validation.required"),
        plainText: (value: string) =>
          !/<\s*\/?\s*[a-z][^>]*>/iu.test(value) || t("validation.plainText"),
      },
    };
  }
  return (
    <div className="space-y-4 border-t border-gray-200 pt-5 dark:border-gray-700">
      <div>
        <h2 className="text-xl font-semibold text-gray-950 dark:text-white">
          {t("form.translations")}
        </h2>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {t("form.translationsHelp")}
        </p>
      </div>
      {languages.map(({ id }) => {
        const language = getLanguage(id),
          required = configuration.languages.some(
            (option) => option.value === id && option.required,
          );
        const content = errors.translations?.[id];
        const inputId = (field: keyof SoilProblemTranslation) =>
          `soil-problem-${id}-${field}`;
        const error = (field: keyof SoilProblemTranslation) =>
          content?.[field]?.message ? (
            <p
              id={`${inputId(field)}-error`}
              role="alert"
              className="text-error-600 dark:text-error-400 mt-1 text-xs"
            >
              {content[field]?.message}
            </p>
          ) : null;
        const attributes = (field: keyof SoilProblemTranslation) => ({
          id: inputId(field),
          lang: id,
          dir: language.dir,
          "aria-invalid": !!content?.[field],
          "aria-describedby": content?.[field]
            ? `${inputId(field)}-error`
            : undefined,
        });
        return (
          <section
            key={id}
            lang={id}
            dir={language.dir}
            aria-labelledby={`soil-problem-language-${id}`}
            className="rounded-xl border border-gray-200 p-4 dark:border-gray-700"
          >
            <div className="grid gap-4 lg:grid-cols-4">
              <h3
                id={`soil-problem-language-${id}`}
                className="flex items-start gap-2 text-sm font-semibold text-gray-950 dark:text-white"
              >
                <span className="bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300 rounded-lg px-2 py-1 uppercase">
                  {id}
                </span>
                <span className="pt-1">{language.name}</span>
              </h3>
              <div className="space-y-3 lg:col-span-3">
                <div className={row}>
                  <Label htmlFor={inputId("name")}>
                    {t("fields.name")}
                    {required && " *"}
                  </Label>
                  <div className="sm:col-span-2">
                    <Input
                      {...attributes("name")}
                      placeholder={t("placeholders.name", {
                        language: language.name,
                      })}
                      {...register(
                        `translations.${id}.name`,
                        rules(255, required),
                      )}
                      error={!!content?.name}
                      aria-required={required}
                    />
                    {error("name")}
                  </div>
                </div>
                <div className={row}>
                  <Label htmlFor={inputId("short_description")}>
                    {t("fields.shortDescription")}
                  </Label>
                  <div className="sm:col-span-2">
                    <Input
                      {...attributes("short_description")}
                      placeholder={t("placeholders.shortDescription", {
                        language: language.name,
                      })}
                      {...register(
                        `translations.${id}.short_description`,
                        rules(500),
                      )}
                      error={!!content?.short_description}
                    />
                    {error("short_description")}
                  </div>
                </div>
                <div className={row}>
                  <Label htmlFor={inputId("description")}>
                    {t("fields.description")}
                    {required && " *"}
                  </Label>
                  <div className="sm:col-span-2">
                    <Controller
                      name={`translations.${id}.description`}
                      control={control}
                      rules={rules(16000, required)}
                      render={({ field }) => (
                        <TextArea
                          {...field}
                          {...attributes("description")}
                          rows={3}
                          aria-required={required}
                          placeholder={t("placeholders.description", {
                            language: language.name,
                          })}
                          error={!!content?.description}
                          className="text-gray-800 dark:text-gray-100"
                        />
                      )}
                    />
                    {error("description")}
                  </div>
                </div>
                <div className={row}>
                  <Label htmlFor={inputId("possible_causes")}>
                    {t("fields.possibleCauses")}
                  </Label>
                  <div className="sm:col-span-2">
                    <Controller
                      name={`translations.${id}.possible_causes`}
                      control={control}
                      rules={rules(16000)}
                      render={({ field }) => (
                        <TextArea
                          {...field}
                          {...attributes("possible_causes")}
                          rows={2}
                          placeholder={t("placeholders.possibleCauses", {
                            language: language.name,
                          })}
                          error={!!content?.possible_causes}
                          className="text-gray-800 dark:text-gray-100"
                        />
                      )}
                    />
                    {error("possible_causes")}
                  </div>
                </div>
                <div className={row}>
                  <Label htmlFor={inputId("crop_impact")}>
                    {t("fields.cropImpact")}
                  </Label>
                  <div className="sm:col-span-2">
                    <Controller
                      name={`translations.${id}.crop_impact`}
                      control={control}
                      rules={rules(16000)}
                      render={({ field }) => (
                        <TextArea
                          {...field}
                          {...attributes("crop_impact")}
                          rows={2}
                          placeholder={t("placeholders.cropImpact", {
                            language: language.name,
                          })}
                          error={!!content?.crop_impact}
                          className="text-gray-800 dark:text-gray-100"
                        />
                      )}
                    />
                    {error("crop_impact")}
                  </div>
                </div>
                <div className={row}>
                  <Label htmlFor={inputId("identification_signs")}>
                    {t("fields.identificationSigns")}
                  </Label>
                  <div className="sm:col-span-2">
                    <Controller
                      name={`translations.${id}.identification_signs`}
                      control={control}
                      rules={rules(16000)}
                      render={({ field }) => (
                        <TextArea
                          {...field}
                          {...attributes("identification_signs")}
                          rows={2}
                          placeholder={t("placeholders.identificationSigns", {
                            language: language.name,
                          })}
                          error={!!content?.identification_signs}
                          className="text-gray-800 dark:text-gray-100"
                        />
                      )}
                    />
                    {error("identification_signs")}
                  </div>
                </div>
                <div className={row}>
                  <Label htmlFor={inputId("confirmation_guidance")}>
                    {t("fields.confirmationGuidance")}
                  </Label>
                  <div className="sm:col-span-2">
                    <Controller
                      name={`translations.${id}.confirmation_guidance`}
                      control={control}
                      rules={rules(16000)}
                      render={({ field }) => (
                        <TextArea
                          {...field}
                          {...attributes("confirmation_guidance")}
                          rows={2}
                          placeholder={t("placeholders.confirmationGuidance", {
                            language: language.name,
                          })}
                          error={!!content?.confirmation_guidance}
                          className="text-gray-800 dark:text-gray-100"
                        />
                      )}
                    />
                    {error("confirmation_guidance")}
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
