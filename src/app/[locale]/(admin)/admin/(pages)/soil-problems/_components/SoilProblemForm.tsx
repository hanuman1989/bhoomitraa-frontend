"use client";

import { useRef, useState } from "react";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import { languages } from "@/i18n/languages";
import { useModal } from "@/hooks/useModal";
import { saveSoilProblem } from "@/actions/admin/soilProblems";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ImageUpload from "@/components/admin/common/ImageUpload";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import FilterSelect from "@/components/admin/common/FilterSelect";
import Switch from "@/components/admin/form/switch/Switch";
import Button from "@/components/admin/ui/button/Button";
import { CheckLineIcon, InfoIcon } from "@/icons";
import type {
  SoilProblem,
  SoilProblemConfiguration,
  SoilProblemFormValues,
} from "@/types/admin/soilProblem";
import SoilProblemTranslationFields from "./SoilProblemTranslationFields";

export default function SoilProblemForm({
  problem,
  configuration,
}: {
  problem: SoilProblem | null;
  configuration: SoilProblemConfiguration;
}) {
  const t = useTranslations("soilProblems"),
    router = useRouter(),
    saving = useRef(false);
  const removeImage = useModal(),
    leave = useModal();
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState(""),
    [removalPending, setRemovalPending] = useState(false),
    [imageVersion, setImageVersion] = useState(0);
  const languageMismatch =
    languages.some(
      ({ id }) =>
        !configuration.languages.some((option) => option.value === id),
    ) ||
    configuration.languages.some(
      (option) =>
        option.required && !languages.some(({ id }) => id === option.value),
    );
  const defaults: SoilProblemFormValues = {
    slug: problem?.slug ?? "",
    problem_type: problem?.problem_type ?? "",
    default_priority: problem?.default_priority ?? "medium",
    sort_order: String(problem?.sort_order ?? 0),
    is_active: problem?.is_active ?? false,
    verification_status: problem?.verification_status ?? "pending",
    image: [],
    translations: Object.fromEntries(
      languages.map(({ id }) => [
        id,
        {
          name: problem?.translations[id]?.name ?? "",
          short_description: problem?.translations[id]?.short_description ?? "",
          description: problem?.translations[id]?.description ?? "",
          possible_causes: problem?.translations[id]?.possible_causes ?? "",
          crop_impact: problem?.translations[id]?.crop_impact ?? "",
          identification_signs:
            problem?.translations[id]?.identification_signs ?? "",
          confirmation_guidance:
            problem?.translations[id]?.confirmation_guidance ?? "",
        },
      ]),
    ),
  };
  const form = useForm<SoilProblemFormValues>({
    defaultValues: defaults,
    mode: "onTouched",
  });
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors, isDirty },
  } = form;
  const selectedFile = useWatch({ control, name: "image" })?.[0] ?? null;
  const verification = useWatch({ control, name: "verification_status" });
  function fieldError(
    name:
      | "slug"
      | "problem_type"
      | "default_priority"
      | "sort_order"
      | "verification_status"
      | "is_active",
  ) {
    return errors[name]?.message ? (
      <p
        id={`soil-problem-${name}-error`}
        role="alert"
        className="text-error-600 dark:text-error-400 mt-1 text-xs"
      >
        {errors[name]?.message}
      </p>
    ) : null;
  }
  function validateImage(files: File[]) {
    const image = files[0];
    return (
      (files.length <= configuration.image.max_files &&
        (!image ||
          (image.size > 0 &&
            image.size <= configuration.image.max_kb * 1024 &&
            /^image\/(jpeg|png|webp)$/.test(image.type) &&
            /\.(jpe?g|png|webp)$/i.test(image.name) &&
            configuration.image.extensions.includes(
              image.name.split(".").pop()?.toLowerCase() ?? "",
            )))) ||
      t("validation.image", { size: configuration.image.max_kb / 1024 })
    );
  }
  function chooseImage(files: File[]) {
    if (saving.current) return false;
    const validation = validateImage(files);
    if (validation !== true) {
      setError("image", { type: "validate", message: validation });
      return false;
    }
    setValue("image", files, { shouldDirty: true, shouldValidate: true });
    clearErrors("image");
    if (files[0]) setRemovalPending(false);
    return true;
  }
  async function submit(values: SoilProblemFormValues) {
    if (saving.current || languageMismatch || !values.problem_type) return;
    saving.current = true;
    setBusy(true);
    setFailure("");
    clearErrors();
    try {
      const uploads = new FormData();
      if (values.image[0]) uploads.set("image", values.image[0]);
      const result = await saveSoilProblem(
        problem?.id ?? null,
        {
          slug: values.slug,
          problem_type: values.problem_type,
          default_priority: values.default_priority,
          sort_order: Number(values.sort_order),
          is_active: values.is_active,
          ...(configuration.can_verify && {
            verification_status: values.verification_status,
          }),
          ...(removalPending &&
            values.image.length === 0 && { remove_image: true }),
          translations: Object.fromEntries(
            languages.map(({ id }) => [
              id,
              {
                name: values.translations[id].name,
                short_description:
                  values.translations[id].short_description || null,
                description: values.translations[id].description,
                possible_causes:
                  values.translations[id].possible_causes || null,
                crop_impact: values.translations[id].crop_impact || null,
                identification_signs:
                  values.translations[id].identification_signs || null,
                confirmation_guidance:
                  values.translations[id].confirmation_guidance || null,
              },
            ]),
          ),
        },
        uploads,
      );
      if (!result.success || !result.data) {
        let first: FieldPath<SoilProblemFormValues> | undefined;
        for (const [key, messages] of Object.entries(result.errors ?? {})) {
          const translationField = languages.some(({ id }) =>
            Object.keys(values.translations[id]).some(
              (field) => key === `translations.${id}.${field}`,
            ),
          );
          const field = key === "remove_image" ? "image" : key;
          if (
            !messages[0] ||
            (!translationField &&
              ![
                "slug",
                "problem_type",
                "default_priority",
                "sort_order",
                "verification_status",
                "is_active",
                "image",
              ].includes(field))
          )
            continue;
          const name = field as FieldPath<SoilProblemFormValues>;
          setError(name, { type: "server", message: messages[0] });
          first ??= name;
        }
        if (first) {
          const field = first;
          requestAnimationFrame(() => form.setFocus(field));
        }
        const message = result.message || t("feedback.saveFailed");
        setFailure(message);
        toast.error(message);
        return;
      }
      reset(
        problem
          ? {
              ...values,
              image: [],
              is_active: result.data.is_active,
              verification_status: result.data.verification_status,
            }
          : defaults,
      );
      setRemovalPending(false);
      setImageVersion((version) => version + 1);
      toast.success(result.message || t("feedback.saved"));
      router.push("/admin/soil-problems");
    } catch {
      setFailure(t("feedback.saveFailed"));
      toast.error(t("feedback.saveFailed"));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <form
        onSubmit={(event) => void handleSubmit(submit)(event)}
        noValidate
        aria-busy={busy}
        className="space-y-6"
      >
        {failure && (
          <p
            role="alert"
            className="border-error-200 bg-error-50 text-error-700 dark:border-error-800 dark:bg-error-950 dark:text-error-300 rounded-xl border p-4 text-sm"
          >
            {failure}
          </p>
        )}
        {languageMismatch && (
          <p role="alert" className="text-error-600 dark:text-error-400">
            {t("feedback.languageMismatch")}
          </p>
        )}
        <fieldset
          disabled={busy || languageMismatch}
          className="grid min-w-0 items-start gap-5 xl:grid-cols-3"
        >
          <legend className="sr-only">
            {t(problem ? "form.editTitle" : "form.createTitle")}
          </legend>
          <div className="min-w-0 xl:col-span-2">
            <ComponentCard
              title={t("form.basic")}
              className="shadow-theme-xs rounded-xl [&>div:first-child>h3]:text-xl [&>div:first-child>h3]:font-semibold"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="soil-problem-slug">
                    {t("fields.slug")} *
                  </Label>
                  <Input
                    id="soil-problem-slug"
                    readOnly={!!problem}
                    placeholder={t("placeholders.slug")}
                    aria-describedby={
                      errors.slug
                        ? "soil-problem-slug-error"
                        : problem
                          ? "soil-problem-slug-help"
                          : undefined
                    }
                    aria-invalid={!!errors.slug}
                    aria-required
                    {...register("slug", {
                      required: t("validation.required"),
                      maxLength: {
                        value: 150,
                        message: t("validation.max", { count: 150 }),
                      },
                      pattern: {
                        value: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                        message: t("validation.slug"),
                      },
                    })}
                    error={!!errors.slug}
                  />
                  {fieldError("slug")}
                  {problem && (
                    <p
                      id="soil-problem-slug-help"
                      className="mt-1 text-xs text-gray-500 dark:text-gray-400"
                    >
                      {t("form.slugLocked")}
                    </p>
                  )}
                </div>
                <div>
                  <FilterSelect
                    id="soil-problem-problem_type"
                    label={`${t("fields.problemType")} *`}
                    aria-required
                    aria-invalid={!!errors.problem_type}
                    aria-describedby={
                      errors.problem_type
                        ? "soil-problem-problem_type-error"
                        : undefined
                    }
                    {...register("problem_type", {
                      required: t("validation.required"),
                    })}
                  >
                    <option value="">{t("placeholders.problemType")}</option>
                    {configuration.problem_types.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </FilterSelect>
                  {fieldError("problem_type")}
                </div>
                <div>
                  <FilterSelect
                    id="soil-problem-default_priority"
                    label={`${t("fields.priority")} *`}
                    aria-required
                    aria-invalid={!!errors.default_priority}
                    aria-describedby={
                      errors.default_priority
                        ? "soil-problem-default_priority-error"
                        : undefined
                    }
                    {...register("default_priority", {
                      required: t("validation.required"),
                    })}
                  >
                    {configuration.default_priorities.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </FilterSelect>
                  {fieldError("default_priority")}
                </div>
                <div>
                  <Label htmlFor="soil-problem-sort_order">
                    {t("fields.sortOrder")}
                  </Label>
                  <Input
                    id="soil-problem-sort_order"
                    type="number"
                    min={0}
                    max={65535}
                    step={1}
                    aria-invalid={!!errors.sort_order}
                    aria-describedby={
                      errors.sort_order
                        ? "soil-problem-sort_order-error"
                        : undefined
                    }
                    {...register("sort_order", {
                      validate: (value) =>
                        (/^\d+$/.test(value) && Number(value) <= 65535) ||
                        t("validation.sortOrder"),
                    })}
                    error={!!errors.sort_order}
                  />
                  {fieldError("sort_order")}
                </div>
              </div>
              <SoilProblemTranslationFields
                form={form}
                configuration={configuration}
              />
            </ComponentCard>
          </div>
          <aside className="min-w-0 space-y-5">
            <ComponentCard
              title={t("image.title")}
              desc={t("image.help")}
              className="shadow-theme-xs rounded-xl"
            >
              <ImageUpload
                key={imageVersion}
                id="soil-problem-image"
                label={t("image.title")}
                existingImageUrl={problem?.image_url}
                selectedFile={selectedFile}
                inputProps={register("image", { validate: validateImage })}
                error={errors.image?.message}
                disabled={busy}
                maxSizeMB={configuration.image.max_kb / 1024}
                onChange={chooseImage}
                removalPending={removalPending}
                onRemoveExisting={() => {
                  if (!saving.current) removeImage.openModal();
                }}
                onUndoRemove={() => {
                  if (!saving.current) setRemovalPending(false);
                }}
              />
            </ComponentCard>
            <ComponentCard
              title={t("publication.title")}
              className="shadow-theme-xs rounded-xl"
            >
              <Controller
                name="is_active"
                control={control}
                render={({ field }) => (
                  <div>
                    <Switch
                      checked={field.value}
                      disabled={busy || verification !== "verified"}
                      onChange={field.onChange}
                      label={t("publication.active")}
                    />
                    {fieldError("is_active")}
                  </div>
                )}
              />
              <div>
                <FilterSelect
                  id="soil-problem-verification_status"
                  label={`${t("publication.verification")} *`}
                  disabled={!configuration.can_verify || busy}
                  aria-describedby={`soil-problem-verification-help${errors.verification_status ? " soil-problem-verification_status-error" : ""}`}
                  aria-invalid={!!errors.verification_status}
                  {...register("verification_status", {
                    onChange: (event) => {
                      if (event.target.value !== "verified")
                        setValue("is_active", false, { shouldDirty: true });
                    },
                  })}
                >
                  {configuration.verification_statuses.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </FilterSelect>
                {fieldError("verification_status")}
                <p
                  id="soil-problem-verification-help"
                  className="mt-2 text-xs leading-5 text-gray-500 dark:text-gray-400"
                >
                  {t("verificationRequired")}
                  {!configuration.can_verify &&
                    ` ${t("publication.reviewerOnly")}`}
                </p>
              </div>
              {problem && problem.verification_status !== "pending" && (
                <p className="border-warning-200 bg-warning-50 text-warning-700 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-300 rounded-lg border p-3 text-sm">
                  {t("publication.materialEdit")}
                </p>
              )}
            </ComponentCard>
            <ComponentCard
              title={t("guidelines.title")}
              className="border-brand-100 bg-brand-25/50 dark:border-brand-900 dark:bg-brand-950/30"
            >
              <div className="flex gap-3">
                <InfoIcon
                  aria-hidden="true"
                  className="text-brand-600 dark:text-brand-300 size-5 shrink-0"
                />
                <ul className="list-disc space-y-3 ps-4 text-sm leading-5 text-gray-700 dark:text-gray-300">
                  <li>{t("guidelines.slug")}</li>
                  <li>{t("guidelines.type")}</li>
                  <li>{t("guidelines.languages")}</li>
                  <li>{t("guidelines.science")}</li>
                  <li>{t("guidelines.image")}</li>
                  <li>{t("guidelines.verification")}</li>
                </ul>
              </div>
            </ComponentCard>
          </aside>
        </fieldset>
        <div className="shadow-theme-xs flex flex-wrap justify-end gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (saving.current) return;
              if (isDirty || removalPending) leave.openModal();
              else router.push("/admin/soil-problems");
            }}
            className="focus-visible:outline-brand-500 h-9 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            {t("cancel")}
          </button>
          <Button
            disabled={busy || languageMismatch}
            startIcon={<CheckLineIcon aria-hidden="true" className="size-5" />}
          >
            {t(busy ? "saving" : problem ? "update" : "save")}
          </Button>
        </div>
      </form>
      {removeImage.isOpen && (
        <ProductConfirmDialog
          title={t("image.removeTitle")}
          description={t("image.removeConfirm")}
          confirmLabel={t("image.remove")}
          destructive
          busy={busy}
          onClose={removeImage.closeModal}
          onConfirm={() => {
            if (saving.current) return;
            setRemovalPending(true);
            removeImage.closeModal();
          }}
        />
      )}
      {leave.isOpen && (
        <ProductConfirmDialog
          title={t("leave.title")}
          description={t("leave.description")}
          confirmLabel={t("leave.confirm")}
          busy={busy}
          onClose={leave.closeModal}
          onConfirm={() => {
            if (!saving.current) router.push("/admin/soil-problems");
          }}
        />
      )}
    </>
  );
}
