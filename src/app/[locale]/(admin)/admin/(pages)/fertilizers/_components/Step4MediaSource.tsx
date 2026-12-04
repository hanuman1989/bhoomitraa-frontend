"use client";
import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ProductImageGallery from "@/components/admin/common/ProductImageGallery";
import FilterSelect from "@/components/admin/common/FilterSelect";
import Switch from "@/components/admin/form/switch/Switch";
import TimelineRelationSelect from "@/app/[locale]/(admin)/admin/(pages)/crop-stage-timelines/_components/TimelineRelationSelect";
import {
  fertilizerVerificationStatuses,
  type Fertilizer,
  type FertilizerMediaPayload,
  type FertilizerMediaValues,
} from "@/types/admin/fertilizer";
import type { ActionResult } from "@/types/api";
import type {
  TimelineChoices,
  TimelineSelections,
} from "@/types/admin/cropStageTimeline";
export default function Step4MediaSource({
  fertilizer,
  choices,
  selections,
  canReview,
  busy,
  onDirty,
  onSave,
}: {
  fertilizer: Fertilizer;
  choices: TimelineChoices;
  selections: TimelineSelections;
  canReview: boolean;
  busy: boolean;
  onDirty: (dirty: boolean) => void;
  onSave: (
    values: FertilizerMediaPayload,
    uploads: FormData,
  ) => Promise<ActionResult<Fertilizer>>;
}) {
  const t = useTranslations("fertilizers");
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<FertilizerMediaValues>({
    defaultValues: {
      source_id: fertilizer.source_id ? String(fertilizer.source_id) : "",
      verification_status: fertilizer.verification_status,
      is_active: fertilizer.requested_is_active,
      gallery: fertilizer.images.map((image) => ({
        token: `id:${image.id}`,
        image,
      })),
    },
  });
  const gallery = useWatch({ control, name: "gallery" }),
    verification = useWatch({ control, name: "verification_status" });
  useEffect(() => onDirty(isDirty), [isDirty, onDirty]);
  async function submit(values: FertilizerMediaValues) {
    const uploads = new FormData();
    for (const item of values.gallery)
      if ("file" in item)
        uploads.append(`images[${item.token.slice(4)}]`, item.file);
    const retain = values.gallery.flatMap((item) =>
      "image" in item ? [item.image.id] : [],
    );
    const result = await onSave(
      {
        source_id: values.source_id ? Number(values.source_id) : null,
        verification_status: values.verification_status,
        is_active: values.is_active,
        retain_image_ids: retain,
        remove_image_ids: fertilizer.images
          .filter((image) => !retain.includes(image.id))
          .map((image) => image.id),
        image_order: values.gallery.map((item) => item.token),
      },
      uploads,
    );
    for (const [key, messages] of Object.entries(result.errors ?? {})) {
      if (["source_id", "verification_status", "is_active"].includes(key))
        setError(key as "source_id" | "verification_status" | "is_active", {
          type: "server",
          message: messages[0],
        });
      else setError("gallery", { type: "server", message: messages[0] });
    }
  }
  return (
    <form
      id="fertilizer-step-4"
      onSubmit={handleSubmit(submit)}
      className="space-y-5"
    >
      <fieldset disabled={busy} className="space-y-5">
        <ProductImageGallery
          namespace="fertilizers"
          name={fertilizer.name}
          value={gallery}
          disabled={busy}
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
        <ComponentCard title={t("media.verificationTitle")}>
          <div className="grid gap-5 md:grid-cols-2">
            <Controller
              name="source_id"
              control={control}
              render={({ field }) => (
                <TimelineRelationSelect
                  kind="source"
                  id="fertilizer-source"
                  label={t("fields.source_id")}
                  value={field.value}
                  onChange={field.onChange}
                  initialPage={
                    verification === fertilizer.verification_status
                      ? choices.source
                      : undefined
                  }
                  initialSelection={selections.source}
                  eligible={verification === "verified"}
                  disabled={busy}
                  error={errors.source_id?.message}
                />
              )}
            />
            <FilterSelect
              {...register("verification_status", {
                validate: (value) =>
                  canReview ||
                  value === "pending" ||
                  t("feedback.reviewRequired"),
              })}
              id="fertilizer-verification"
              label={t("fields.verification_status")}
            >
              {fertilizerVerificationStatuses.map((value) => (
                <option
                  key={value}
                  value={value}
                  disabled={!canReview && value !== "pending"}
                >
                  {t(`verification.${value}`)}
                </option>
              ))}
            </FilterSelect>
          </div>
          {errors.verification_status?.message && (
            <p role="alert" className="text-error-600 text-sm">
              {errors.verification_status.message}
            </p>
          )}
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t(canReview ? "media.sourceHelp" : "media.permissionHelp")}
          </p>
        </ComponentCard>
        <ComponentCard title={t("media.publication")}>
          <Controller
            name="is_active"
            control={control}
            rules={{
              validate: (value) =>
                canReview || !value || t("feedback.reviewRequired"),
            }}
            render={({ field }) => (
              <Switch
                label={t("fields.is_active")}
                defaultChecked={field.value}
                onChange={field.onChange}
                disabled={busy || !canReview}
              />
            )}
          />
          {errors.is_active?.message && (
            <p role="alert" className="text-error-600 text-sm">
              {errors.is_active.message}
            </p>
          )}
        </ComponentCard>
      </fieldset>
    </form>
  );
}
