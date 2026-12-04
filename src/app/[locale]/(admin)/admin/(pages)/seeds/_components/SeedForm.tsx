"use client";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, useRouter } from "@/i18n/navigation";
import { languages, getLanguage } from "@/i18n/languages";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ProductImageGallery from "@/components/admin/common/ProductImageGallery";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import Switch from "@/components/admin/form/switch/Switch";
import TimelineRelationSelect from "@/app/[locale]/(admin)/admin/(pages)/crop-stage-timelines/_components/TimelineRelationSelect";
import { saveSeed } from "@/actions/admin/seeds";
import type {
  Seed,
  SeedOptions,
  SeedFormValues,
  SeedInput,
  MaterialType,
} from "@/types/admin/seed";
import type {
  TimelineChoices,
  TimelineSelections,
} from "@/types/admin/cropStageTimeline";
const control =
  "h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-brand-500 aria-invalid:border-error-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100";
export default function SeedForm({
  initialSeed,
  options,
  choices,
  selections,
}: {
  initialSeed: Seed | null;
  options: SeedOptions;
  choices: TimelineChoices;
  selections: TimelineSelections;
}) {
  const t = useTranslations("seeds"),
    router = useRouter(),
    saving = useRef(false);
  const [failure, setFailure] = useState(""),
    [materialNotice, setMaterialNotice] = useState(false),
    [leaving, setLeaving] = useState(false);
  const {
    register,
    control: formControl,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<SeedFormValues>({
    defaultValues: {
      crop_id: initialSeed ? String(initialSeed.crop_id) : "",
      crop_variety_id: initialSeed?.crop_variety_id
        ? String(initialSeed.crop_variety_id)
        : "",
      slug: initialSeed?.slug ?? "",
      producer_name: initialSeed?.producer_name ?? "",
      brand_name: initialSeed?.brand_name ?? "",
      material_type: initialSeed?.material_type ?? "seed",
      treatment_status: initialSeed?.treatment_status ?? "",
      default_unit_code: initialSeed?.default_unit_code ?? "kg",
      thousand_unit_weight_g: initialSeed?.thousand_unit_weight_g ?? "",
      germination_reference_pct: initialSeed?.germination_reference_pct ?? "",
      sort_order: String(initialSeed?.sort_order ?? 0),
      is_active: initialSeed?.is_active ?? false,
      translations: Object.fromEntries(
        languages.map(({ id }) => [
          id,
          {
            name: initialSeed?.translations[id]?.name ?? "",
            description: initialSeed?.translations[id]?.description ?? "",
          },
        ]),
      ),
      gallery:
        initialSeed?.images.map((image) => ({
          token: `id:${image.id}`,
          image,
        })) ?? [],
    },
  });
  const cropId = useWatch({ control: formControl, name: "crop_id" }),
    material = useWatch({ control: formControl, name: "material_type" }),
    unit = useWatch({ control: formControl, name: "default_unit_code" }),
    gallery = useWatch({ control: formControl, name: "gallery" }),
    translations = useWatch({ control: formControl, name: "translations" });
  const selected = options.material_types.find(
    (item) => item.value === material,
  );
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);
  const numeric = (value: string, places: number, max: number) =>
    !value ||
    (Number.isFinite(Number(value)) &&
      Number(value) > 0 &&
      Number(value) <= max &&
      new RegExp(`^\\d+(?:\\.\\d{1,${places}})?$`).test(value)) ||
    t("form.positiveDecimal", { places, max });
  async function submit(values: SeedFormValues) {
    if (saving.current) return;
    saving.current = true;
    setFailure("");
    try {
      const uploads = new FormData(),
        retain = values.gallery.flatMap((item) =>
          "image" in item ? [item.image.id] : [],
        );
      for (const item of values.gallery)
        if ("file" in item)
          uploads.append(`images[${item.token.slice(4)}]`, item.file);
      const input: SeedInput = {
        crop_id: Number(values.crop_id),
        crop_variety_id: values.crop_variety_id
          ? Number(values.crop_variety_id)
          : null,
        slug: values.slug,
        producer_name: values.producer_name || null,
        brand_name: values.brand_name || null,
        material_type: values.material_type,
        treatment_status: (values.treatment_status ||
          null) as Seed["treatment_status"],
        default_unit_code: values.default_unit_code,
        thousand_unit_weight_g: values.thousand_unit_weight_g
          ? Number(values.thousand_unit_weight_g)
          : null,
        germination_reference_pct: values.germination_reference_pct
          ? Number(values.germination_reference_pct)
          : null,
        sort_order: Number(values.sort_order),
        is_active: values.is_active,
        translations: Object.fromEntries(
          languages.flatMap(({ id }) => {
            const entry = values.translations[id];
            return entry &&
              (entry.name || entry.description || initialSeed?.translations[id])
              ? [
                  [
                    id,
                    {
                      name: entry.name,
                      description: entry.description || null,
                    },
                  ],
                ]
              : [];
          }),
        ),
        retain_image_ids: retain,
        remove_image_ids:
          initialSeed?.images
            .filter((image) => !retain.includes(image.id))
            .map((image) => image.id) ?? [],
        image_order: values.gallery.map((item) => item.token),
        alt_texts: {},
      };
      const result = await saveSeed(initialSeed?.id ?? null, input, uploads);
      if (!result.success || !result.data) {
        const message = result.message || t("feedback.failed");
        setFailure(message);
        for (const [key, messages] of Object.entries(result.errors ?? {})) {
          const field =
            /^(images|image_order|retain_image_ids|remove_image_ids|alt_texts)(\.|$)/.test(
              key,
            )
              ? "gallery"
              : key;
          setError(field as FieldPath<SeedFormValues>, {
            type: "server",
            message: messages[0],
          });
        }
        toast.error(message);
        return;
      }
      reset({
        ...values,
        gallery: result.data.images.map((image) => ({
          token: `id:${image.id}`,
          image,
        })),
      });
      toast.success(result.message || t("feedback.saved"));
      router.push(`/admin/seeds/${result.data.id}`);
    } catch {
      setFailure(t("feedback.failed"));
      toast.error(t("feedback.failed"));
    } finally {
      saving.current = false;
    }
  }
  const error = (name: keyof SeedFormValues) => {
    const value = errors[name]?.message;
    return typeof value === "string" ? (
      <p
        id={`seed-${name}-error`}
        role="alert"
        className="text-error-600 dark:text-error-400 mt-1 text-xs"
      >
        {value}
      </p>
    ) : null;
  };
  return (
    <form
      onSubmit={(event) => handleSubmit(submit)(event)}
      className="space-y-5"
      noValidate
    >
      {failure && (
        <p
          role="alert"
          className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-xl p-4 text-sm"
        >
          {failure}
        </p>
      )}
      <fieldset disabled={isSubmitting} className="space-y-5">
        <ComponentCard title={t("form.basic")}>
          <div className="grid gap-5 md:grid-cols-2">
            <Controller
              name="crop_id"
              control={formControl}
              rules={{ required: t("validation.required") }}
              render={({ field }) => (
                <TimelineRelationSelect
                  kind="crop"
                  id="seed-crop"
                  label={t("fields.crop_id")}
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    setValue("crop_variety_id", "", { shouldDirty: true });
                  }}
                  required
                  initialPage={choices.crop}
                  initialSelection={selections.crop}
                  error={errors.crop_id?.message}
                  disabled={isSubmitting}
                />
              )}
            />
            <Controller
              name="crop_variety_id"
              control={formControl}
              render={({ field }) => (
                <TimelineRelationSelect
                  key={cropId}
                  kind="variety"
                  id="seed-variety"
                  label={t("fields.crop_variety_id")}
                  value={field.value}
                  onChange={field.onChange}
                  cropId={cropId ? Number(cropId) : null}
                  initialPage={
                    cropId === String(initialSeed?.crop_id)
                      ? choices.variety
                      : undefined
                  }
                  initialSelection={
                    cropId === String(initialSeed?.crop_id)
                      ? selections.variety
                      : null
                  }
                  emptyLabel={t("form.anyVariety")}
                  error={errors.crop_variety_id?.message}
                  disabled={isSubmitting || !cropId}
                  clearable
                />
              )}
            />
            <div>
              <Label htmlFor="seed-slug">{t("fields.slug")} *</Label>
              <Input
                id="seed-slug"
                {...register("slug", {
                  required: t("validation.required"),
                  maxLength: {
                    value: 220,
                    message: t("validation.max", { count: 220 }),
                  },
                  pattern: {
                    value: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                    message: t("validation.slug"),
                  },
                })}
                error={!!errors.slug}
                aria-describedby="seed-slug-error"
              />
              {error("slug")}
            </div>
            <div>
              <Label htmlFor="seed-producer_name">
                {t("fields.producer_name")}
              </Label>
              <Input
                id="seed-producer_name"
                {...register("producer_name", {
                  maxLength: {
                    value: 200,
                    message: t("validation.max", { count: 200 }),
                  },
                })}
                aria-describedby="seed-producer_name-error"
              />
              {error("producer_name")}
            </div>
            <div>
              <Label htmlFor="seed-brand_name">{t("fields.brand_name")}</Label>
              <Input
                id="seed-brand_name"
                {...register("brand_name", {
                  maxLength: {
                    value: 150,
                    message: t("validation.max", { count: 150 }),
                  },
                })}
                aria-describedby="seed-brand_name-error"
              />
              {error("brand_name")}
            </div>
            <div>
              <Label htmlFor="seed-material_type">
                {t("fields.material_type")} *
              </Label>
              <Controller
                name="material_type"
                control={formControl}
                render={({ field }) => (
                  <select
                    id="seed-material_type"
                    className={control}
                    value={field.value}
                    aria-describedby="seed-material_type-error"
                    onChange={(event) => {
                      const next = options.material_types.find(
                        (item) => item.value === event.target.value,
                      );
                      field.onChange(event.target.value as MaterialType);
                      if (!next) return;
                      let cleared = false;
                      if (next.quantity_basis !== "weight") {
                        setValue("thousand_unit_weight_g", "", {
                          shouldDirty: true,
                        });
                        cleared = true;
                      }
                      if (!next.viability_label) {
                        setValue("germination_reference_pct", "", {
                          shouldDirty: true,
                        });
                        cleared = true;
                      }
                      if (!next.unit_codes.includes(unit))
                        setValue("default_unit_code", next.default_unit_code, {
                          shouldDirty: true,
                        });
                      clearErrors([
                        "thousand_unit_weight_g",
                        "germination_reference_pct",
                        "default_unit_code",
                      ]);
                      setMaterialNotice(cleared);
                    }}
                  >
                    {(["seeds", "plants", "pieces", "other"] as const).map(
                      (group) => (
                        <optgroup key={group} label={t(`form.groups.${group}`)}>
                          {options.material_types
                            .filter(
                              (item) =>
                                (item.value === "seed"
                                  ? "seeds"
                                  : item.establishment_types.includes(
                                        "transplanting",
                                      )
                                    ? "plants"
                                    : item.establishment_types.includes(
                                          "vegetative_planting",
                                        )
                                      ? "pieces"
                                      : "other") === group,
                            )
                            .map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                        </optgroup>
                      ),
                    )}
                  </select>
                )}
              />
              {error("material_type")}
            </div>
            <div>
              <Label htmlFor="seed-treatment_status">
                {t("fields.treatment_status")}
              </Label>
              <select
                id="seed-treatment_status"
                className={control}
                {...register("treatment_status")}
              >
                <option value="">{t("optional")}</option>
                {options.treatment_statuses.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              {error("treatment_status")}
            </div>
            <div>
              <Label htmlFor="seed-default_unit_code">
                {t("fields.default_unit_code")} *
              </Label>
              <select
                id="seed-default_unit_code"
                className={control}
                {...register("default_unit_code", {
                  validate: (value) =>
                    selected?.unit_codes.includes(value) ||
                    t("validation.unit"),
                })}
                aria-describedby="seed-default_unit_code-error"
              >
                {options.quantity_units
                  .filter((item) =>
                    selected?.unit_codes.includes(
                      item.value as Seed["default_unit_code"],
                    ),
                  )
                  .map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
              </select>
              {error("default_unit_code")}
            </div>
            <div>
              <Label htmlFor="seed-sort_order">{t("fields.sort_order")}</Label>
              <Input
                id="seed-sort_order"
                type="number"
                min="0"
                max="4294967295"
                step={1}
                {...register("sort_order", {
                  validate: (value) =>
                    (/^\d+$/.test(value) && Number(value) <= 4294967295) ||
                    t("form.sortInvalid"),
                })}
                aria-describedby="seed-sort_order-error"
              />
              {error("sort_order")}
            </div>
          </div>
          {materialNotice && (
            <p
              role="status"
              className="bg-blue-light-50 text-blue-light-800 dark:bg-blue-light-950 dark:text-blue-light-200 mt-3 rounded-xl p-3 text-sm"
            >
              {t("form.materialCleared")}
            </p>
          )}
        </ComponentCard>
        <ComponentCard title={t("form.properties")}>
          <div className="grid gap-5 md:grid-cols-2">
            {selected?.quantity_basis === "weight" && (
              <div>
                <Label htmlFor="seed-thousand_unit_weight_g">
                  {t("fields.thousand_unit_weight_g")}
                </Label>
                <Input
                  id="seed-thousand_unit_weight_g"
                  type="number"
                  step={0.001}
                  {...register("thousand_unit_weight_g", {
                    validate: (value) => numeric(value, 3, 99999999999.999),
                  })}
                  aria-describedby="seed-weight-help seed-thousand_unit_weight_g-error"
                />
                <p
                  id="seed-weight-help"
                  className="mt-1 text-xs text-gray-500 dark:text-gray-400"
                >
                  {t("form.weightHelp")}
                </p>
                {error("thousand_unit_weight_g")}
              </div>
            )}
            {selected?.viability_label && (
              <div>
                <Label htmlFor="seed-germination_reference_pct">
                  {selected.viability_label}
                </Label>
                <Input
                  id="seed-germination_reference_pct"
                  type="number"
                  step={0.01}
                  max="100"
                  {...register("germination_reference_pct", {
                    validate: (value) => numeric(value, 2, 100),
                  })}
                  aria-describedby="seed-germination_reference_pct-error"
                />
                {error("germination_reference_pct")}
              </div>
            )}
          </div>
        </ComponentCard>
        <ComponentCard
          title={t("translations.title")}
          desc={t("form.translationHelp")}
        >
          <div className="space-y-5">
            {languages.map(({ id }) => {
              const language = getLanguage(id);
              const nameRequired =
                id === options.default_locale ||
                !!initialSeed?.translations[id] ||
                !!translations[id]?.description;
              return (
                <div
                  key={id}
                  lang={id}
                  dir={language?.dir ?? "ltr"}
                  className="space-y-3 rounded-xl border border-gray-200 p-4 dark:border-gray-700"
                >
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                    {language?.name ?? id}
                  </h3>
                  <div>
                    <Label htmlFor={`seed-${id}-name`}>
                      {t("translations.name")}
                      {nameRequired ? " *" : ""}
                    </Label>
                    <Input
                      id={`seed-${id}-name`}
                      lang={id}
                      dir={language?.dir ?? "ltr"}
                      placeholder={t("translations.namePlaceholder", {
                        language: language?.name ?? id,
                      })}
                      {...register(`translations.${id}.name`, {
                        validate: (value) =>
                          !nameRequired ||
                          !!value.trim() ||
                          t("validation.name", {
                            language: language?.name ?? id,
                          }),
                        maxLength: {
                          value: 200,
                          message: t("validation.max", { count: 200 }),
                        },
                      })}
                      aria-invalid={!!errors.translations?.[id]?.name}
                      aria-describedby={`seed-${id}-name-error`}
                    />
                    {errors.translations?.[id]?.name?.message && (
                      <p
                        id={`seed-${id}-name-error`}
                        role="alert"
                        className="text-error-600 text-xs"
                      >
                        {errors.translations[id]?.name?.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor={`seed-${id}-description`}>
                      {t("translations.descriptionLabel")}
                    </Label>
                    <textarea
                      id={`seed-${id}-description`}
                      lang={id}
                      dir={language?.dir ?? "ltr"}
                      className={`${control} min-h-28 py-3`}
                      {...register(`translations.${id}.description`, {
                        maxLength: {
                          value: 16000,
                          message: t("validation.max", { count: 16000 }),
                        },
                      })}
                      aria-describedby={`seed-${id}-description-error`}
                    />
                    {errors.translations?.[id]?.description?.message && (
                      <p
                        id={`seed-${id}-description-error`}
                        role="alert"
                        className="text-error-600 text-xs"
                      >
                        {errors.translations[id]?.description?.message}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ComponentCard>
        <ProductImageGallery
          value={gallery}
          name={initialSeed?.name}
          disabled={isSubmitting}
          error={errors.gallery?.message}
          onError={(message) =>
            setError("gallery", { type: "validate", message })
          }
          onChange={(items) => {
            clearErrors("gallery");
            setValue("gallery", items, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }}
        />
        <ComponentCard title={t("form.publication")}>
          <Controller
            name="is_active"
            control={formControl}
            render={({ field }) => (
              <Switch
                label={t(field.value ? "active" : "inactive")}
                checked={field.value}
                onChange={field.onChange}
                disabled={isSubmitting}
              />
            )}
          />
          {error("is_active")}
        </ComponentCard>
      </fieldset>
      <div className="flex justify-end gap-3">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() =>
            isDirty ? setLeaving(true) : router.push("/admin/seeds")
          }
          className="min-h-11 rounded-lg border border-gray-300 px-5 text-sm dark:border-gray-700"
        >
          {t("cancel")}
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="bg-brand-500 hover:bg-brand-600 min-h-11 rounded-lg px-6 text-sm font-semibold text-white disabled:opacity-50"
        >
          {t(isSubmitting ? "saving" : "form.save")}
        </button>
      </div>
      {leaving && (
        <ProductConfirmDialog
          title={t("confirm.leaveTitle")}
          description={t("confirm.leave")}
          confirmLabel={t("confirm.leaveAction")}
          onClose={() => setLeaving(false)}
          onConfirm={() => router.push("/admin/seeds")}
        />
      )}
      <Link href="/admin/seeds" className="sr-only">
        {t("back")}
      </Link>
    </form>
  );
}
