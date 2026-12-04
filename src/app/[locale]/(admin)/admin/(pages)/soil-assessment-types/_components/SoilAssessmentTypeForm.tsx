"use client";
import { useRef, useState } from "react";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import { languages, getLanguage } from "@/i18n/languages";
import { soilAssessmentCategories } from "@/types/soilAssessment";
import type {
  SoilAssessmentType,
  SoilAssessmentTypeFormValues,
} from "@/types/admin/soilAssessmentType";
import { saveSoilAssessmentType } from "@/actions/admin/soilAssessmentTypes";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ImageUpload from "@/components/admin/common/ImageUpload";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import Switch from "@/components/admin/form/switch/Switch";
const control =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-brand-500 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100";
export default function SoilAssessmentTypeForm({
  initial,
}: {
  initial: SoilAssessmentType | null;
}) {
  const t = useTranslations("soilAssessmentTypes"),
    router = useRouter(),
    saving = useRef(false);
  const [record, setRecord] = useState(initial),
    [failure, setFailure] = useState(""),
    [leaving, setLeaving] = useState(false);
  const requiredLocales = ["en", "hi"];
  const locales = languages.map(({ id }) => id);
  const unavailableLanguage = requiredLocales.some(
    (locale) => !locales.includes(locale),
  );
  const form = useForm<SoilAssessmentTypeFormValues>({
    defaultValues: {
      assessment_type: initial?.assessment_type ?? "soil_texture",
      slug: initial?.slug ?? "",
      sort_order: String(initial?.sort_order ?? 0),
      status: initial?.status ?? true,
      translations: Object.fromEntries(
        locales.map((locale) => [
          locale,
          {
            title: initial?.translations[locale]?.title ?? "",
            short_description:
              initial?.translations[locale]?.short_description ?? "",
            description: initial?.translations[locale]?.description ?? "",
          },
        ]),
      ),
      image: [],
    },
  });
  const {
    register,
    control: formControl,
    handleSubmit,
    setError,
    setValue,
    clearErrors,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = form;
  const image = useWatch({ control: formControl, name: "image" })?.[0] ?? null;
  const reserved =
    record !== null && ["other", "unknown", "no_problem"].includes(record.slug);
  const fieldError = (
    name: "assessment_type" | "slug" | "sort_order" | "status" | "image",
  ) =>
    errors[name]?.message && (
      <p
        role="alert"
        className="text-error-600 dark:text-error-400 mt-1 text-xs"
      >
        {errors[name]?.message}
      </p>
    );
  function validImage(files: File[]) {
    return (
      (files.length <= 1 &&
        files.every(
          (file) =>
            file.size > 0 &&
            file.size <= 5 * 1024 * 1024 &&
            /^image\/(jpeg|png|webp)$/.test(file.type) &&
            /\.(jpe?g|png|webp)$/i.test(file.name),
        )) ||
      t("invalidImage")
    );
  }
  async function submit(values: SoilAssessmentTypeFormValues) {
    if (saving.current || unavailableLanguage) return;
    saving.current = true;
    setFailure("");
    clearErrors();
    try {
      const translations = Object.fromEntries(
        locales
          .filter(
            (locale) =>
              requiredLocales.includes(locale) ||
              record?.translations[locale] ||
              Object.values(values.translations[locale]).some((value) =>
                value.trim(),
              ),
          )
          .map((locale) => [
            locale,
            {
              title: values.translations[locale].title.trim(),
              short_description:
                values.translations[locale].short_description.trim() || null,
              description:
                values.translations[locale].description.trim() || null,
            },
          ]),
      );
      const uploads = new FormData();
      if (values.image[0]) uploads.set("image", values.image[0]);
      const result = await saveSoilAssessmentType(
        record?.id ?? null,
        {
          assessment_type: reserved
            ? record!.assessment_type
            : values.assessment_type,
          slug: reserved ? record!.slug : values.slug.trim(),
          sort_order: Number(values.sort_order),
          status: reserved ? record!.status : values.status,
          translations,
        },
        uploads,
      );
      if (result.data) setRecord(result.data);
      if (!result.success || !result.data) {
        const message = result.message || t("failed");
        setFailure(message);
        for (const [key, messages] of Object.entries(result.errors ?? {}))
          setError(key as FieldPath<SoilAssessmentTypeFormValues>, {
            type: "server",
            message: messages[0],
          });
        toast.error(message);
        return;
      }
      reset({ ...values, image: [] });
      toast.success(result.message || t("saved"));
      router.push(`/admin/soil-assessment-types/${result.data.id}`);
    } catch {
      setFailure(t("failed"));
      toast.error(t("failed"));
    } finally {
      saving.current = false;
    }
  }
  return (
    <form
      onSubmit={(event) => handleSubmit(submit)(event)}
      className="space-y-5"
      noValidate
    >
      {failure && (
        <p
          role="alert"
          className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-xl p-4"
        >
          {failure}
        </p>
      )}
      {unavailableLanguage && <p role="alert">{t("requiredLanguages")}</p>}
      <fieldset
        disabled={isSubmitting || unavailableLanguage}
        className="space-y-5"
      >
        <ComponentCard title={t("basic")}>
          {reserved && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("reservedHelp")}
            </p>
          )}
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <Label htmlFor="soil-master-category">
                {t("fields.assessment_type")} *
              </Label>
              <select
                id="soil-master-category"
                className={control}
                {...register("assessment_type")}
                disabled={reserved || isSubmitting}
              >
                {soilAssessmentCategories.map((category) => (
                  <option key={category} value={category}>
                    {t(`categories.${category}`)}
                  </option>
                ))}
              </select>
              {fieldError("assessment_type")}
            </div>
            <div>
              <Label htmlFor="soil-master-slug">{t("fields.slug")} *</Label>
              <Input
                id="soil-master-slug"
                readOnly={reserved}
                {...register("slug", {
                  required: t("required"),
                  maxLength: { value: 100, message: t("max", { count: 100 }) },
                  pattern: {
                    value: /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/,
                    message: t("slugInvalid"),
                  },
                })}
                error={!!errors.slug}
              />
              {fieldError("slug")}
            </div>
            <div>
              <Label htmlFor="soil-master-order">
                {t("fields.sort_order")}
              </Label>
              <Input
                id="soil-master-order"
                type="number"
                min={0}
                max={4294967295}
                step={1}
                {...register("sort_order", {
                  validate: (value) =>
                    (/^\d+$/.test(value) && Number(value) <= 4294967295) ||
                    t("sortInvalid"),
                })}
                error={!!errors.sort_order}
              />
              {fieldError("sort_order")}
            </div>
            <Controller
              name="status"
              control={formControl}
              render={({ field }) => (
                <div>
                  <Label>{t("fields.status")}</Label>
                  <Switch
                    label={t(field.value ? "active" : "inactive")}
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={reserved || isSubmitting}
                  />
                  {fieldError("status")}
                </div>
              )}
            />
          </div>
        </ComponentCard>
        <ComponentCard title={t("fields.image")}>
          <ImageUpload
            id="soil-master-image"
            label={t("fields.image")}
            existingImageUrl={record?.image_url}
            selectedFile={image}
            disabled={isSubmitting}
            maxSizeMB={5}
            error={errors.image?.message}
            inputProps={register("image", { validate: validImage })}
            onChange={(files) => {
              const valid = validImage(files);
              if (valid !== true) {
                setError("image", { type: "validate", message: valid });
                return false;
              }
              clearErrors("image");
              setValue("image", files, {
                shouldDirty: true,
                shouldValidate: true,
              });
              return true;
            }}
          />
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t("imageHelp")}
          </p>
        </ComponentCard>
        {locales.map((locale) => {
          const language = getLanguage(locale),
            content = errors.translations?.[locale];
          return (
            <ComponentCard key={locale} title={language.name}>
              <div lang={locale} dir={language.dir} className="space-y-4">
                <div>
                  <Label htmlFor={`soil-${locale}-title`}>
                    {t("fields.title")}{" "}
                    {requiredLocales.includes(locale) ? "*" : ""}
                  </Label>
                  <Input
                    id={`soil-${locale}-title`}
                    {...register(`translations.${locale}.title`, {
                      required: requiredLocales.includes(locale)
                        ? t("required")
                        : false,
                      maxLength: {
                        value: 150,
                        message: t("max", { count: 150 }),
                      },
                    })}
                    error={!!content?.title}
                  />
                  {content?.title?.message && (
                    <p role="alert" className="text-error-600 text-xs">
                      {content.title.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor={`soil-${locale}-short`}>
                    {t("fields.short_description")}
                  </Label>
                  <textarea
                    id={`soil-${locale}-short`}
                    rows={2}
                    className={control}
                    {...register(`translations.${locale}.short_description`, {
                      maxLength: {
                        value: 16000,
                        message: t("max", { count: 16000 }),
                      },
                    })}
                  />
                  {content?.short_description?.message && (
                    <p role="alert" className="text-error-600 text-xs">
                      {content.short_description.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor={`soil-${locale}-description`}>
                    {t("fields.description")}
                  </Label>
                  <textarea
                    id={`soil-${locale}-description`}
                    rows={4}
                    className={control}
                    {...register(`translations.${locale}.description`, {
                      maxLength: {
                        value: 16000,
                        message: t("max", { count: 16000 }),
                      },
                    })}
                  />
                  {content?.description?.message && (
                    <p role="alert" className="text-error-600 text-xs">
                      {content.description.message}
                    </p>
                  )}
                </div>
              </div>
            </ComponentCard>
          );
        })}
      </fieldset>
      <div className="flex justify-end gap-3">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() =>
            isDirty
              ? setLeaving(true)
              : router.push("/admin/soil-assessment-types")
          }
          className="min-h-11 rounded-lg border border-gray-300 px-5 text-sm dark:border-gray-700"
        >
          {t("cancel")}
        </button>
        <button
          type="submit"
          disabled={isSubmitting || unavailableLanguage}
          className="bg-brand-500 min-h-11 rounded-lg px-5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {t(isSubmitting ? "saving" : "save")}
        </button>
      </div>
      {leaving && (
        <ProductConfirmDialog
          title={t("leaveTitle")}
          description={t("leaveDescription")}
          confirmLabel={t("leave")}
          onClose={() => setLeaving(false)}
          onConfirm={() => router.push("/admin/soil-assessment-types")}
        />
      )}
    </form>
  );
}
