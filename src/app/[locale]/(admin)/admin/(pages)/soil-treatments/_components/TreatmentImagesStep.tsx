"use client";

import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import ProductImageGallery from "@/components/admin/common/ProductImageGallery";
import type { ProductGalleryItem } from "@/types/admin/product";
import type { ActionResult } from "@/types/api";
import type {
  SoilTreatment,
  SoilTreatmentConfiguration,
  TreatmentImageInput,
} from "@/types/admin/soilTreatment";

export default function TreatmentImagesStep({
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
    values: TreatmentImageInput,
    uploads: FormData,
  ) => Promise<ActionResult<SoilTreatment>>;
}) {
  const t = useTranslations("soilTreatments");
  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<{ gallery: ProductGalleryItem[] }>({
    defaultValues: {
      gallery: treatment.images.map((image) => ({
        token: `id:${image.id}`,
        image: { ...image, alt_text: null },
      })),
    },
  });
  const gallery = useWatch({ control, name: "gallery" });
  const baseline = useRef(treatment.images.map((image) => `id:${image.id}`));
  useEffect(() => onDirty(isDirty), [isDirty, onDirty]);
  function change(items: ProductGalleryItem[]) {
    if (busy) return;
    for (const item of items)
      if (!baseline.current.includes(item.token))
        baseline.current.push(item.token);
    setValue("gallery", items, { shouldDirty: true });
    clearErrors("gallery");
  }
  async function submit({ gallery: items }: { gallery: ProductGalleryItem[] }) {
    if (busy) return;
    if (items.length > configuration.images.max_files) {
      setError("gallery", { message: t("feedback.imageCount") });
      return;
    }
    const uploads = new FormData();
    const retained = items.flatMap((item) =>
      "image" in item ? [item.image.id] : [],
    );
    for (const item of items)
      if ("file" in item)
        uploads.append(`images[${item.token.slice(4)}]`, item.file);
    const result = await onSave(
      {
        retain_image_ids: retained,
        remove_image_ids: treatment.images
          .filter((image) => !retained.includes(image.id))
          .map((image) => image.id),
        image_order: items.map((item) => item.token),
      },
      uploads,
    );
    if (!result.success && result.errors)
      setError("gallery", {
        type: "server",
        message: Object.values(result.errors).flat().join(" "),
      });
  }
  return (
    <form
      id="treatment-step-2"
      noValidate
      onSubmit={(event) => void handleSubmit(submit)(event)}
      aria-busy={busy}
    >
      <div className="grid items-start gap-5 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <ProductImageGallery
            namespace="soilTreatments"
            value={gallery}
            onChange={change}
            onError={(message) => setError("gallery", { message })}
            disabled={busy}
            error={errors.gallery?.message}
            name={treatment.name}
          />
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {t("media.count", { count: gallery.length })}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                change(
                  [...gallery].sort(
                    (a, b) =>
                      baseline.current.indexOf(a.token) -
                      baseline.current.indexOf(b.token),
                  ),
                )
              }
              className="text-brand-600 dark:text-brand-300 h-10 rounded-lg border border-gray-300 px-4 text-sm font-medium disabled:opacity-50 dark:border-gray-700"
            >
              {t("media.reset")}
            </button>
          </div>
        </div>
        <aside className="bg-brand-25 dark:bg-brand-500/5 border-brand-100 dark:border-brand-800 rounded-xl border p-5">
          <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
            {t("media.guidelines")}
          </h2>
          <ul className="list-disc space-y-3 ps-5 text-sm text-gray-600 dark:text-gray-300">
            <li>{t("media.primaryHelp")}</li>
            <li>{t("media.reorderHelp")}</li>
            <li>{t("media.stagedRemoval")}</li>
            <li>
              {t("media.configLimits", {
                count: configuration.images.max_files,
                size: configuration.images.max_kb / 1024,
              })}
            </li>
          </ul>
        </aside>
      </div>
    </form>
  );
}
