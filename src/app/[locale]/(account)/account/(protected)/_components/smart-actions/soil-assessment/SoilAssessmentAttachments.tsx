"use client";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  CameraIcon,
  ChevronDownIcon,
  CloseLineIcon,
  UploadIcon,
} from "@/icons";
import type {
  SoilAssessmentSmartAction,
  SoilPhoto,
} from "@/types/account/cropTimeline";
import { cropButton, cropControl } from "../../../crops/_components/CropUi";

/** A photo chosen on this device: previewed locally until the upload succeeds. */
interface PendingPhoto {
  key: string;
  file: File;
  url: string;
  failed: boolean;
}

const mimeTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Optional notes and soil photos, collapsed until opened. Each photo is
 * uploaded to the draft on its own (one at a time, so revisions stay in
 * order); a failed upload keeps its preview with Retry and Remove.
 */
export default function SoilAssessmentAttachments({
  notes,
  photos,
  rules,
  notesMaxLength,
  photoUrl,
  readOnly,
  disabled,
  onNotesChange,
  onUpload,
  onRemove,
}: {
  notes: string;
  photos: SoilPhoto[];
  rules: SoilAssessmentSmartAction["photo_rules"];
  notesMaxLength: number;
  photoUrl: (photo: SoilPhoto) => string;
  readOnly: boolean;
  disabled: boolean;
  onNotesChange?: (value: string) => void;
  onUpload?: (file: File) => Promise<boolean>;
  onRemove?: (photo: SoilPhoto) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const tt = useTranslations("farmerCropTimeline");
  const [open, setOpen] = useState(notes !== "" || photos.length > 0);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [problem, setProblem] = useState("");
  // The same list as `pending`, readable right after a change while uploads run one after another.
  const previews = useRef<PendingPhoto[]>([]);
  // Object URLs are released when the section unmounts.
  useEffect(
    () => () =>
      previews.current.forEach((item) => URL.revokeObjectURL(item.url)),
    [],
  );
  function updatePending(change: (list: PendingPhoto[]) => PendingPhoto[]) {
    previews.current = change(previews.current);
    setPending(previews.current);
  }
  if (readOnly && notes === "" && photos.length === 0) return null;
  const accept = rules.extensions
    .map((extension) => mimeTypes[extension])
    .filter(Boolean)
    .join(",");

  async function upload(item: PendingPhoto) {
    updatePending((list) =>
      list.map((entry) =>
        entry.key === item.key ? { ...entry, failed: false } : entry,
      ),
    );
    const saved = (await onUpload?.(item.file)) ?? false;
    if (saved) {
      URL.revokeObjectURL(item.url);
      updatePending((list) => list.filter((entry) => entry.key !== item.key));
    } else
      updatePending((list) =>
        list.map((entry) =>
          entry.key === item.key ? { ...entry, failed: true } : entry,
        ),
      );
  }

  function discard(item: PendingPhoto) {
    URL.revokeObjectURL(item.url);
    updatePending((list) => list.filter((entry) => entry.key !== item.key));
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    setProblem("");
    let count = photos.length + previews.current.length;
    for (const file of files) {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (count >= rules.max_files) {
        setProblem(t("photoLimit", { max: rules.max_files }));
        break;
      }
      if (
        !rules.extensions.includes(extension) ||
        !file.type.startsWith("image/")
      ) {
        setProblem(t("photoType"));
        continue;
      }
      if (file.size > rules.max_size_kb * 1024) {
        setProblem(
          t("photoSize", { max: Math.round(rules.max_size_kb / 1024) }),
        );
        continue;
      }
      count += 1;
      const item: PendingPhoto = {
        key: `${file.name}-${file.lastModified}-${count}`,
        file,
        url: URL.createObjectURL(file),
        failed: false,
      };
      updatePending((list) => [...list, item]);
      await upload(item);
    }
  }

  const full = photos.length + pending.length >= rules.max_files;
  return (
    <section className="rounded-2xl border border-gray-200 dark:border-gray-700">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="soil-attachments"
        onClick={() => setOpen((value) => !value)}
        className="focus-visible:outline-success-600 text-success-800 dark:text-success-200 flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-3 text-start font-semibold focus-visible:outline-2"
      >
        <CameraIcon aria-hidden="true" className="size-5 shrink-0" />
        <span className="flex-1">
          {t(readOnly ? "attachmentsSaved" : "attachments")}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-5 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div id="soil-attachments" className="space-y-4 px-4 pb-4">
          {readOnly ? (
            notes !== "" && (
              <p className="text-sm whitespace-pre-line text-gray-700 dark:text-gray-200">
                {notes}
              </p>
            )
          ) : (
            <label className="block space-y-1">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                {t("notes")}
              </span>
              <textarea
                value={notes}
                maxLength={notesMaxLength}
                rows={3}
                disabled={disabled}
                placeholder={t("notesPlaceholder")}
                onChange={(event) => onNotesChange?.(event.target.value)}
                className={`${cropControl} h-auto py-2`}
              />
            </label>
          )}
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {photos.map((photo) => (
              <li key={photo.id} className="relative">
                <Image
                  src={photoUrl(photo)}
                  alt={t("photoAlt")}
                  width={160}
                  height={160}
                  unoptimized
                  className="aspect-square w-full rounded-xl object-cover"
                />
                {!readOnly && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onRemove?.(photo)}
                    aria-label={t("removePhoto")}
                    className="shadow-theme-xs absolute end-1 top-1 flex size-8 items-center justify-center rounded-full bg-white/90 text-gray-700 dark:bg-gray-900/90 dark:text-gray-200"
                  >
                    <CloseLineIcon aria-hidden="true" className="size-4" />
                  </button>
                )}
              </li>
            ))}
            {pending.map((item) => (
              <li key={item.key} className="space-y-1">
                {/* A local preview of a photo not uploaded yet. */}
                <Image
                  src={item.url}
                  alt={t("photoAlt")}
                  width={160}
                  height={160}
                  unoptimized
                  className={`aspect-square w-full rounded-xl object-cover ${item.failed ? "opacity-50" : "animate-pulse"}`}
                />
                <p
                  role="status"
                  className="text-xs text-gray-600 dark:text-gray-300"
                >
                  {t(item.failed ? "uploadFailed" : "uploading")}
                </p>
                {item.failed && (
                  <div className="flex gap-2 text-xs font-semibold">
                    <button
                      type="button"
                      className="text-success-700 dark:text-success-300 underline"
                      onClick={() => void upload(item)}
                    >
                      {tt("retry")}
                    </button>
                    <button
                      type="button"
                      className="text-gray-600 underline dark:text-gray-300"
                      onClick={() => discard(item)}
                    >
                      {t("remove")}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <label
                  className={`${cropButton} focus-within:outline-success-600 min-h-11 cursor-pointer focus-within:outline-2 ${full || disabled ? "pointer-events-none opacity-40" : ""}`}
                >
                  <input
                    type="file"
                    accept={accept}
                    capture="environment"
                    disabled={full || disabled}
                    onChange={(event) => void choose(event)}
                    className="sr-only"
                  />
                  <CameraIcon aria-hidden="true" className="size-4" />
                  {t("takePhoto")}
                </label>
                <label
                  className={`${cropButton} focus-within:outline-success-600 min-h-11 cursor-pointer focus-within:outline-2 ${full || disabled ? "pointer-events-none opacity-40" : ""}`}
                >
                  <input
                    type="file"
                    accept={accept}
                    multiple
                    disabled={full || disabled}
                    onChange={(event) => void choose(event)}
                    className="sr-only"
                  />
                  <UploadIcon aria-hidden="true" className="size-4" />
                  {t("choosePhotos")}
                </label>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("photoRules", {
                  max: rules.max_files,
                  size: Math.round(rules.max_size_kb / 1024),
                })}
              </p>
              {problem && (
                <p
                  role="alert"
                  className="text-error-600 dark:text-error-400 text-sm"
                >
                  {problem}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
