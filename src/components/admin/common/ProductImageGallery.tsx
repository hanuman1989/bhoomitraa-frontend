"use client";
import { useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import ImagePreview from "@/components/common/ImagePreview";
import Tooltip from "@/components/common/Tooltip";
import {
  CloudUploadIcon,
  CloseLineIcon,
  ChevronLeftIcon,
  ArrowRightIcon,
} from "@/icons";
import type { ProductGalleryItem } from "@/types/admin/product";

export default function ProductImageGallery({
  value,
  onChange,
  onError,
  disabled = false,
  error,
  namespace = "seeds",
  name,
}: {
  value: ProductGalleryItem[];
  onChange: (value: ProductGalleryItem[]) => void;
  onError: (message: string) => void;
  disabled?: boolean;
  error?: string;
  namespace?: "seeds" | "fertilizers" | "soilTreatments";
  name?: string | null;
}) {
  const t = useTranslations(namespace),
    urls = useRef(new Set<string>()),
    dragging = useRef<string | null>(null);
  const [removing, setRemoving] = useState<ProductGalleryItem | null>(null);
  useEffect(() => {
    const owned = urls.current;
    return () => {
      owned.forEach((url) => URL.revokeObjectURL(url));
      owned.clear();
    };
  }, []);
  function move(token: string, to: number) {
    if (disabled) return;
    const from = value.findIndex((item) => item.token === token);
    if (from < 0 || to < 0 || to >= value.length) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }
  function remove(item: ProductGalleryItem) {
    if (disabled) return;
    if ("file" in item) {
      URL.revokeObjectURL(item.preview);
      urls.current.delete(item.preview);
    }
    onChange(value.filter((entry) => entry.token !== item.token));
    setRemoving(null);
  }
  const drop = useDropzone({
    disabled,
    multiple: true,
    maxFiles: 8,
    maxSize: 5 * 1024 * 1024,
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"],
    },
    onDrop: (accepted, rejected) => {
      if (disabled) return;
      if (
        rejected.length ||
        accepted.some(
          (file) =>
            !file.size ||
            !/\.(jpe?g|png|webp)$/i.test(file.name) ||
            !/^image\/(jpeg|png|webp)$/.test(file.type),
        )
      ) {
        onError(t("feedback.invalidImage"));
        return;
      }
      if (value.length + accepted.length > 8) {
        onError(t("feedback.imageCount"));
        return;
      }
      const added: ProductGalleryItem[] = accepted.map((file) => {
        const preview = URL.createObjectURL(file);
        urls.current.add(preview);
        return { token: `new:${crypto.randomUUID()}`, file, preview };
      });
      onChange([...value, ...added]);
    },
  });
  return (
    <ComponentCard title={t("media.title")} desc={t("media.description")}>
      <div
        {...drop.getRootProps()}
        className="border-brand-200 bg-brand-25 dark:border-brand-800 flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-center text-gray-700 dark:bg-gray-800 dark:text-gray-200"
        aria-disabled={disabled}
      >
        <input {...drop.getInputProps()} aria-label={t("media.title")} />
        <CloudUploadIcon aria-hidden="true" className="text-brand-500 size-8" />
        <p className="text-sm font-medium">
          {t(drop.isDragActive ? "media.drop" : "media.browse")}
        </p>
        <p className="text-xs">{t("media.limits")}</p>
      </div>
      {error && (
        <p role="alert" className="text-error-600 dark:text-error-400 text-sm">
          {error}
        </p>
      )}
      <ol
        aria-label={t("media.gallery")}
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
      >
        {value.map((item, index) => (
          <li
            key={item.token}
            draggable={!disabled}
            onDragStart={(event) => {
              dragging.current = item.token;
              event.dataTransfer.setData("text/plain", item.token);
            }}
            onDragEnd={() => {
              dragging.current = null;
            }}
            onDragOver={(event) => {
              if (dragging.current && !disabled) event.preventDefault();
            }}
            onDrop={(event) => {
              if (disabled || !dragging.current) return;
              event.preventDefault();
              event.stopPropagation();
              move(dragging.current, index);
              dragging.current = null;
            }}
            className="min-w-0 rounded-xl border border-gray-200 p-1 dark:border-gray-700"
          >
            <div className="relative aspect-4/3 overflow-hidden rounded-lg">
              <ImagePreview
                src={"image" in item ? item.image.image_url : item.preview}
                alt={
                  "image" in item
                    ? (item.image.alt_text ??
                      name ??
                      t("media.imageAlt", { number: index + 1 }))
                    : item.file.name
                }
                fill
                sizes="(min-width:1024px) 200px, 50vw"
                className="object-cover"
              />
              <Tooltip
                content={t("media.remove", { number: index + 1 })}
                className="absolute end-1 top-1"
                side="start"
              >
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={t("media.remove", { number: index + 1 })}
                  onClick={() =>
                    "image" in item ? setRemoving(item) : remove(item)
                  }
                  className="flex size-9 items-center justify-center rounded-full bg-white text-gray-700 disabled:opacity-50 dark:bg-gray-900 dark:text-gray-200"
                >
                  <CloseLineIcon aria-hidden="true" className="size-4" />
                </button>
              </Tooltip>
              {index === 0 && (
                <span className="bg-brand-500 absolute start-2 bottom-2 rounded-full px-2 py-1 text-xs text-white">
                  {t("media.primary")}
                </span>
              )}
            </div>
            <div className="flex justify-between">
              <button
                type="button"
                disabled={disabled || index === 0}
                onClick={() => move(item.token, index - 1)}
                aria-label={t("media.earlier", { number: index + 1 })}
                className="text-brand-500 flex size-11 items-center justify-center disabled:opacity-30"
              >
                <ChevronLeftIcon
                  aria-hidden="true"
                  className="size-4 rtl:rotate-180"
                />
              </button>
              <button
                type="button"
                disabled={disabled || index === value.length - 1}
                onClick={() => move(item.token, index + 1)}
                aria-label={t("media.later", { number: index + 1 })}
                className="text-brand-500 flex size-11 items-center justify-center disabled:opacity-30"
              >
                <ArrowRightIcon
                  aria-hidden="true"
                  className="size-4 rtl:rotate-180"
                />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        {t("media.stagedRemoval")}
      </p>
      {removing && (
        <ProductConfirmDialog
          title={t("confirm.imageTitle")}
          description={t("confirm.image")}
          confirmLabel={t("confirm.remove")}
          destructive
          busy={disabled}
          onClose={() => {
            if (!disabled) setRemoving(null);
          }}
          onConfirm={() => remove(removing)}
        />
      )}
    </ComponentCard>
  );
}
