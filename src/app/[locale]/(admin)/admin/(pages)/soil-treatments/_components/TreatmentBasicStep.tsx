"use client";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import FilterSelect from "@/components/admin/common/FilterSelect";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import Switch from "@/components/admin/form/switch/Switch";
import type { ActionResult } from "@/types/api";
import type {
  SoilTreatment,
  SoilTreatmentConfiguration,
  TreatmentBasicInput,
} from "@/types/admin/soilTreatment";

type BasicValues = Omit<
  TreatmentBasicInput,
  "application_days" | "sort_order"
> & { application_days: string; sort_order: string };
const errorClass = "mt-1 text-xs text-error-600 dark:text-error-400";

export default function TreatmentBasicStep({
  treatment,
  configuration,
  busy,
  onDirty,
  onSave,
}: {
  treatment: SoilTreatment | null;
  configuration: SoilTreatmentConfiguration;
  busy: boolean;
  onDirty: (value: boolean) => void;
  onSave: (values: TreatmentBasicInput) => Promise<ActionResult<SoilTreatment>>;
}) {
  const t = useTranslations("soilTreatments");
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isDirty },
  } = useForm<BasicValues>({
    defaultValues: {
      slug: treatment?.slug ?? "",
      treatment_type: treatment?.treatment_type ?? "",
      application_timing: treatment?.application_timing ?? "condition_based",
      application_days: treatment?.application_days?.toString() ?? "",
      sort_order: String(treatment?.sort_order ?? 0),
      requires_soil_test: treatment?.requires_soil_test ?? false,
      requires_expert_review: treatment?.requires_expert_review ?? false,
      verification_status: treatment?.verification_status ?? "pending",
      requested_is_active: treatment?.requested_is_active ?? false,
    },
    mode: "onTouched",
  });
  const timing = useWatch({ control, name: "application_timing" });
  const verification = useWatch({ control, name: "verification_status" });
  const requiresDays =
    configuration.application_timings.find((option) => option.value === timing)
      ?.requires_days ?? false;
  useEffect(() => onDirty(isDirty), [isDirty, onDirty]);
  async function submit(values: BasicValues) {
    if (busy) return;
    const result = await onSave({
      ...values,
      application_days: requiresDays ? Number(values.application_days) : null,
      sort_order: Number(values.sort_order),
    });
    for (const [field, messages] of Object.entries(result.errors ?? {})) {
      if (Object.hasOwn(values, field) && messages[0])
        setError(field as keyof BasicValues, {
          type: "server",
          message: messages[0],
        });
    }
  }
  return (
    <form
      id="treatment-step-1"
      noValidate
      onSubmit={(event) => void handleSubmit(submit)(event)}
      aria-busy={busy}
    >
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <legend className="sr-only">{t("wizard.step1")}</legend>
        <ComponentCard title={t("basic.title")} desc={t("basic.description")}>
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <Label htmlFor="treatment-slug">{t("fields.slug")} *</Label>
              <Input
                id="treatment-slug"
                readOnly={!!treatment}
                maxLength={150}
                placeholder={t("basic.slugPlaceholder")}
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
                aria-required="true"
                aria-invalid={!!errors.slug}
                aria-describedby="treatment-slug-error treatment-slug-help"
              />
              <p id="treatment-slug-error" role="alert" className={errorClass}>
                {errors.slug?.message}
              </p>
              {treatment && (
                <p
                  id="treatment-slug-help"
                  className="mt-1 text-xs text-gray-500 dark:text-gray-400"
                >
                  {t("basic.slugFixed")}
                </p>
              )}
            </div>
            <div>
              <FilterSelect
                id="treatment-type"
                label={`${t("fields.treatment_type")} *`}
                {...register("treatment_type", {
                  required: t("validation.required"),
                  validate: (value) =>
                    configuration.treatment_types.some(
                      (option) => option.value === value,
                    ) || t("validation.selection"),
                })}
                aria-required="true"
                aria-invalid={!!errors.treatment_type}
                aria-describedby="treatment-type-error"
              >
                <option value="">{t("select")}</option>
                {configuration.treatment_types.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </FilterSelect>
              <p id="treatment-type-error" role="alert" className={errorClass}>
                {errors.treatment_type?.message}
              </p>
            </div>
            <div>
              <FilterSelect
                id="treatment-timing"
                label={`${t("fields.application_timing")} *`}
                {...register("application_timing", {
                  required: t("validation.required"),
                  validate: (value) =>
                    configuration.application_timings.some(
                      (option) => option.value === value,
                    ) || t("validation.selection"),
                })}
                aria-required="true"
                aria-invalid={!!errors.application_timing}
                aria-describedby="treatment-timing-error"
              >
                {configuration.application_timings.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </FilterSelect>
              <p
                id="treatment-timing-error"
                role="alert"
                className={errorClass}
              >
                {errors.application_timing?.message}
              </p>
            </div>
            {requiresDays && (
              <div>
                <Label htmlFor="treatment-days">
                  {t("fields.application_days")} *
                </Label>
                <Input
                  id="treatment-days"
                  type="number"
                  min={1}
                  max={65535}
                  step={1}
                  {...register("application_days", {
                    validate: (value) =>
                      !requiresDays ||
                      (/^\d+$/.test(value) &&
                        Number(value) >= 1 &&
                        Number(value) <= 65535) ||
                      t("validation.days"),
                  })}
                  error={!!errors.application_days}
                  aria-required="true"
                  aria-invalid={!!errors.application_days}
                  aria-describedby="treatment-days-error"
                />
                <p
                  id="treatment-days-error"
                  role="alert"
                  className={errorClass}
                >
                  {errors.application_days?.message}
                </p>
              </div>
            )}
            <div>
              <Label htmlFor="treatment-sort">{t("fields.sort_order")} *</Label>
              <Input
                id="treatment-sort"
                type="number"
                min={0}
                max={65535}
                step={1}
                {...register("sort_order", {
                  validate: (value) =>
                    (/^\d+$/.test(value) && Number(value) <= 65535) ||
                    t("validation.sort"),
                })}
                error={!!errors.sort_order}
                aria-required="true"
                aria-invalid={!!errors.sort_order}
                aria-describedby="treatment-sort-error"
              />
              <p id="treatment-sort-error" role="alert" className={errorClass}>
                {errors.sort_order?.message}
              </p>
            </div>
          </div>
        </ComponentCard>
        <ComponentCard
          title={t("basic.requirementsTitle")}
          desc={t("basic.requirementsHelp")}
        >
          <div className="grid gap-5 md:grid-cols-2">
            <Controller
              control={control}
              name="requires_soil_test"
              render={({ field }) => (
                <Switch
                  checked={field.value}
                  onChange={field.onChange}
                  disabled={busy}
                  label={t("fields.requires_soil_test")}
                />
              )}
            />
            <Controller
              control={control}
              name="requires_expert_review"
              render={({ field }) => (
                <Switch
                  checked={field.value}
                  onChange={field.onChange}
                  disabled={busy}
                  label={t("fields.requires_expert_review")}
                />
              )}
            />
          </div>
        </ComponentCard>
        <ComponentCard
          title={t("basic.publicationTitle")}
          desc={t("basic.publicationHelp")}
        >
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <FilterSelect
                id="treatment-verification"
                label={t("fields.verification_status")}
                {...register("verification_status")}
                disabled={!configuration.can_verify || busy}
                onChange={(event: React.ChangeEvent<HTMLSelectElement>) => {
                  setValue(
                    "verification_status",
                    event.target.value as BasicValues["verification_status"],
                    { shouldDirty: true },
                  );
                  if (event.target.value !== "verified")
                    setValue("requested_is_active", false, {
                      shouldDirty: true,
                    });
                }}
                aria-invalid={!!errors.verification_status}
                aria-describedby="treatment-verification-error"
              >
                {configuration.verification_statuses.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    disabled={
                      option.value === "verified" &&
                      verification !== "verified" &&
                      !treatment?.can_finalize
                    }
                  >
                    {option.label}
                  </option>
                ))}
              </FilterSelect>
              <p
                id="treatment-verification-error"
                role="alert"
                className={errorClass}
              >
                {errors.verification_status?.message}
              </p>
              {!configuration.can_verify && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {t("basic.reviewerOnly")}
                </p>
              )}
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("fields.requested_is_active")}
              </p>
              <Controller
                control={control}
                name="requested_is_active"
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={busy || verification !== "verified"}
                    label={t(field.value ? "active" : "inactive")}
                  />
                )}
              />
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                {t("basic.activationHelp")}
              </p>
              <p role="alert" className={errorClass}>
                {errors.requested_is_active?.message}
              </p>
            </div>
          </div>
        </ComponentCard>
      </fieldset>
    </form>
  );
}
