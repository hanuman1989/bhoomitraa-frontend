"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  useFieldArray,
  useForm,
  useWatch,
  type FieldPath,
} from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import {
  CameraIcon,
  CalenderIcon,
  CheckLineIcon,
  CloudUploadIcon,
  CloseLineIcon,
  FileIcon,
} from "@/icons";
import type { ActionResult } from "@/types/api";
import type { FarmCropPhoto } from "@/types/account/farmCropPhoto";
import type { TimelineActivity } from "@/types/account/cropTimeline";
import CropDateInput from "../../../crops/_components/CropDateInput";
import {
  CropField,
  CropNotice,
  cropButton,
  cropControl,
  cropPrimary,
  formatCropDate,
} from "../../../crops/_components/CropUi";
import TimelineDialogShell from "../TimelineDialogShell";
import { localToday } from "./AddExpenseDialog";

const MAX_PHOTOS = 5;
const MAX_SIZE = 5 * 1024 * 1024;
const NOTES_MAX = 1000;
const ACCEPT = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
type PhotoDraft = {
  image: File;
  preview_url: string;
  custom_details: boolean;
  photo_date: string;
  notes: string;
};
type PhotoForm = {
  common_photo_date: string;
  common_notes: string;
  photos: PhotoDraft[];
};
function defaults(): PhotoForm {
  return { common_photo_date: localToday(), common_notes: "", photos: [] };
}

export default function AddPhotoDialog({
  activity,
  onClose,
  onSave,
  busy = false,
}: {
  activity: TimelineActivity;
  onClose: () => void;
  onSave: (data: FormData) => Promise<ActionResult<FarmCropPhoto[]>>;
  busy?: boolean;
}) {
  const t = useTranslations("farmerCropTimeline.photoDialog");
  const shared = useTranslations("farmerCropTimeline.expenseDialog");
  const locale = useLocale();
  const [dragOver, setDragOver] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectionError, setSelectionError] = useState("");
  const [editorId, setEditorId] = useState<string | null>(null);
  const [dateExpanded, setDateExpanded] = useState(false);
  const urls = useRef(new Set<string>());
  const selectionPending = useRef(false);
  const pending = useRef(false);
  const mounted = useRef(true);
  const {
    control,
    register,
    getValues,
    setValue,
    setError,
    clearErrors,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isValid },
  } = useForm<PhotoForm>({ defaultValues: defaults(), mode: "onChange" });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "photos",
    rules: {
      validate: (items) =>
        (items.length >= 1 && items.length <= MAX_PHOTOS) || t("required"),
    },
  });
  const [photos, commonDate, commonNotes] = useWatch({
    control,
    name: ["photos", "common_photo_date", "common_notes"],
  });
  const submitting = busy || isSubmitting;
  const locked = submitting || selecting;
  const onlyRootError =
    errors.root &&
    !errors.photos &&
    !errors.common_photo_date &&
    !errors.common_notes;
  const saveDisabled = locked || !fields.length || (!isValid && !onlyRootError);

  useEffect(() => {
    mounted.current = true;
    const ownedUrls = urls.current;
    return () => {
      mounted.current = false;
      for (const url of ownedUrls) URL.revokeObjectURL(url);
      ownedUrls.clear();
    };
  }, []);

  function validateDate(value: string) {
    if (!value) return t("dateRequired");
    return value <= localToday() || t("futureDate");
  }

  async function selectFiles(incoming: File[]) {
    if (locked || selectionPending.current || pending.current) return;
    selectionPending.current = true;
    setSelecting(true);
    setSelectionError("");
    const accepted: PhotoDraft[] = [];
    let rejection = "";
    try {
      for (const file of incoming) {
        if (getValues("photos").length + accepted.length >= MAX_PHOTOS) {
          rejection = shared("attachmentLimit", { max: MAX_PHOTOS });
          break;
        }
        const extension = file.name.split(".").pop()?.toLowerCase();
        if (
          !["jpg", "jpeg", "png", "webp"].includes(extension ?? "") ||
          (file.type &&
            !["image/jpeg", "image/png", "image/webp"].includes(file.type))
        ) {
          rejection = t("fileType");
          continue;
        }
        if (file.size > MAX_SIZE) {
          rejection = shared("attachmentSize", { max: 5 });
          continue;
        }
        const url = URL.createObjectURL(file);
        urls.current.add(url);
        try {
          const image = new window.Image();
          image.src = url;
          await image.decode();
        } catch {
          URL.revokeObjectURL(url);
          urls.current.delete(url);
          rejection = t("invalidImage");
          continue;
        }
        if (!mounted.current) return;
        accepted.push({
          image: file,
          preview_url: url,
          custom_details: false,
          photo_date: "",
          notes: "",
        });
      }
      if (!mounted.current) return;
      if (accepted.length) {
        clearErrors("photos");
        append(accepted, { shouldFocus: false });
      }
      setSelectionError(rejection);
    } finally {
      selectionPending.current = false;
      if (mounted.current) setSelecting(false);
    }
  }

  function editDetails(index: number) {
    if (locked) return;
    if (!getValues(`photos.${index}.custom_details`)) {
      setValue(`photos.${index}.photo_date`, getValues("common_photo_date"), {
        shouldValidate: true,
      });
      setValue(`photos.${index}.notes`, getValues("common_notes"), {
        shouldValidate: true,
      });
      setValue(`photos.${index}.custom_details`, true, {
        shouldValidate: true,
      });
    }
    setEditorId(fields[index].id);
  }

  function mapErrors(result: ActionResult<FarmCropPhoto[]>) {
    let mapped = false;
    let firstEditor: number | undefined;
    for (const [key, messages] of Object.entries(result.errors ?? {})) {
      const match = /^photos\.(\d+)\.(image|photo_date|notes)$/.exec(key);
      const message = messages.join(" ") || result.message;
      if (match && fields[Number(match[1])]) {
        const index = Number(match[1]);
        if (match[2] !== "image") {
          if (!getValues(`photos.${index}.custom_details`)) {
            setValue(
              `photos.${index}.photo_date`,
              getValues("common_photo_date"),
            );
            setValue(`photos.${index}.notes`, getValues("common_notes"));
            setValue(`photos.${index}.custom_details`, true);
          }
          firstEditor ??= index;
        }
        setError(key as FieldPath<PhotoForm>, { type: "server", message });
      } else setError("root", { type: "server", message });
      mapped = true;
    }
    if (firstEditor !== undefined) setEditorId(fields[firstEditor].id);
    if (!mapped)
      setError("root", {
        type: "server",
        message: result.message || t("saveFailed"),
      });
  }

  async function submit(values: PhotoForm) {
    if (pending.current || selectionPending.current || busy) return;
    pending.current = true;
    clearErrors("root");
    const data = new FormData();
    values.photos.forEach((photo, index) => {
      const date = photo.custom_details
        ? photo.photo_date
        : values.common_photo_date;
      const notes = photo.custom_details ? photo.notes : values.common_notes;
      data.append(`photos[${index}][image]`, photo.image, photo.image.name);
      data.append(`photos[${index}][photo_date]`, date);
      data.append(`photos[${index}][notes]`, notes);
    });
    try {
      const result = await onSave(data);
      if (result.success) {
        for (const url of urls.current) URL.revokeObjectURL(url);
        urls.current.clear();
        reset(defaults());
        onClose();
      } else mapErrors(result);
    } finally {
      pending.current = false;
    }
  }

  return (
    <TimelineDialogShell
      title={t("title")}
      subtitle={activity.title ?? undefined}
      icon={
        <CameraIcon
          aria-hidden="true"
          className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 size-9 rounded-lg p-2"
        />
      }
      busy={locked}
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="timeline-photo-form"
          disabled={saveDisabled}
          aria-busy={submitting}
          className={`${cropPrimary} w-full`}
        >
          {submitting ? (
            <span
              role="status"
              aria-label={t("uploading")}
              className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
          ) : (
            <CheckLineIcon aria-hidden="true" className="size-4" />
          )}
          {submitting ? t("uploading") : t("save", { count: fields.length })}
        </button>
      }
    >
      <form
        id="timeline-photo-form"
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          void handleSubmit(submit, (invalid) => {
            if (invalid.common_photo_date) setDateExpanded(true);
            const index = fields.findIndex((_, index) =>
              Boolean(
                invalid.photos?.[index]?.photo_date ||
                invalid.photos?.[index]?.notes,
              ),
            );
            if (index !== undefined && index >= 0 && fields[index])
              setEditorId(fields[index].id);
          })(event);
        }}
      >
        {errors.root?.message && (
          <CropNotice error>{errors.root.message}</CropNotice>
        )}
        <section
          onDragOver={(event) => {
            event.preventDefault();
            if (!locked)
              setDragOver(
                event.dataTransfer.items.length > 0 &&
                  Array.from(event.dataTransfer.items).every(
                    (item) =>
                      item.kind === "file" &&
                      ["image/jpeg", "image/png", "image/webp"].includes(
                        item.type,
                      ),
                  ),
              );
          }}
          onDragLeave={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            )
              setDragOver(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            void selectFiles(Array.from(event.dataTransfer.files));
          }}
          className={`rounded-xl border-2 border-dashed p-4 text-center ${dragOver ? "border-success-600 bg-success-100 dark:bg-success-900" : "border-success-200 bg-success-50 dark:border-success-800 dark:bg-success-950"}`}
        >
          <CloudUploadIcon
            aria-hidden="true"
            className="text-success-700 dark:text-success-300 mx-auto size-9"
          />
          <h3 className="mt-2 text-base font-bold">{t("uploadTitle")}</h3>
          <p className="text-theme-sm mt-1 text-gray-500 dark:text-gray-400">
            {t("dropHelp")}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label
              className={`${cropButton} relative cursor-pointer has-focus-visible:outline-2 ${locked || fields.length >= MAX_PHOTOS ? "opacity-40" : ""}`}
            >
              <CameraIcon aria-hidden="true" className="size-4" />
              {shared("takePhoto")}
              <input
                type="file"
                capture="environment"
                accept={ACCEPT}
                disabled={locked || fields.length >= MAX_PHOTOS}
                aria-label={shared("takePhoto")}
                className="sr-only"
                onChange={(event) => {
                  const files = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = "";
                  void selectFiles(files);
                }}
              />
            </label>
            <label
              className={`${cropButton} relative cursor-pointer has-focus-visible:outline-2 ${locked || fields.length >= MAX_PHOTOS ? "opacity-40" : ""}`}
            >
              <FileIcon aria-hidden="true" className="size-4" />
              {t("choosePhotos")}
              <input
                type="file"
                multiple
                accept={ACCEPT}
                disabled={locked || fields.length >= MAX_PHOTOS}
                aria-label={t("choosePhotos")}
                className="sr-only"
                onChange={(event) => {
                  const files = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = "";
                  void selectFiles(files);
                }}
              />
            </label>
          </div>
          <p className="text-theme-xs mt-3 text-gray-500 dark:text-gray-400">
            {t("limits")}
          </p>
          {selecting && (
            <p role="status" className="mt-2 text-sm">
              {t("checking")}
            </p>
          )}
        </section>
        {(selectionError || errors.photos?.root?.message) && (
          <CropNotice error>
            {selectionError || errors.photos?.root?.message}
          </CropNotice>
        )}
        {fields.length > 0 && (
          <section>
            <h3 className="mb-3 text-sm font-semibold">
              {t("selected", { count: fields.length })}
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {fields.map((field, index) => {
                const photo = photos?.[index] ?? field;
                const photoErrors = errors.photos?.[index];
                return (
                  <div key={field.id} className="min-w-0 space-y-2">
                    <div className="relative aspect-square overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-800">
                      <Image
                        src={field.preview_url}
                        alt={t("photoAlt", { number: index + 1 })}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                      <button
                        type="button"
                        aria-label={t("remove", { number: index + 1 })}
                        disabled={locked}
                        onClick={() => {
                          if (pending.current || selectionPending.current)
                            return;
                          URL.revokeObjectURL(field.preview_url);
                          urls.current.delete(field.preview_url);
                          if (editorId === field.id) setEditorId(null);
                          remove(index);
                          setSelectionError("");
                        }}
                        className="focus-visible:outline-success-600 absolute end-1 top-1 flex size-8 items-center justify-center rounded-full bg-gray-950/70 text-white focus-visible:outline-2 disabled:opacity-40"
                      >
                        <CloseLineIcon aria-hidden="true" className="size-4" />
                      </button>
                    </div>
                    {photo.custom_details && (
                      <p className="text-theme-xs text-success-700 dark:text-success-300">
                        {t("customDetails")}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => editDetails(index)}
                      className={`${cropButton} w-full px-2 text-xs`}
                    >
                      {t("editDetails")}
                    </button>
                    {photoErrors?.image?.message && (
                      <p
                        role="alert"
                        className="text-error-600 dark:text-error-400 text-xs"
                      >
                        {photoErrors.image.message}
                      </p>
                    )}
                    {(photoErrors?.photo_date || photoErrors?.notes) &&
                      editorId !== field.id && (
                        <p
                          role="alert"
                          className="text-error-600 dark:text-error-400 text-xs"
                        >
                          {photoErrors.photo_date?.message ||
                            photoErrors.notes?.message}
                        </p>
                      )}
                  </div>
                );
              })}
            </div>
            {fields.map((field, index) => (
              <section
                key={field.id}
                hidden={editorId !== field.id}
                className="mt-3 space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700"
              >
                <h4 className="text-sm font-semibold">
                  {t("customTitle", { number: index + 1 })}
                </h4>
                <CropField
                  id={`photo-date-${field.id}`}
                  label={t("customDate")}
                  required
                  error={errors.photos?.[index]?.photo_date?.message}
                >
                  <CropDateInput
                    id={`photo-date-${field.id}`}
                    disabled={locked}
                    max={localToday()}
                    aria-invalid={Boolean(errors.photos?.[index]?.photo_date)}
                    aria-describedby={
                      errors.photos?.[index]?.photo_date
                        ? `photo-date-${field.id}-error`
                        : undefined
                    }
                    {...register(`photos.${index}.photo_date`, {
                      validate: (value) =>
                        !getValues(`photos.${index}.custom_details`) ||
                        validateDate(value),
                    })}
                  />
                </CropField>
                <CropField
                  id={`photo-notes-${field.id}`}
                  label={t("customNotes")}
                  error={errors.photos?.[index]?.notes?.message}
                >
                  <textarea
                    id={`photo-notes-${field.id}`}
                    disabled={locked}
                    rows={3}
                    maxLength={NOTES_MAX}
                    aria-invalid={Boolean(errors.photos?.[index]?.notes)}
                    aria-describedby={
                      errors.photos?.[index]?.notes
                        ? `photo-notes-${field.id}-error`
                        : undefined
                    }
                    {...register(`photos.${index}.notes`, {
                      maxLength: {
                        value: NOTES_MAX,
                        message: shared("notesMaximum", { max: NOTES_MAX }),
                      },
                    })}
                    className={`${cropControl} !h-auto resize-y py-2.5`}
                  />
                </CropField>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={locked}
                    className={cropButton}
                    onClick={() => {
                      setValue(`photos.${index}.custom_details`, false);
                      setValue(`photos.${index}.photo_date`, "", {
                        shouldValidate: true,
                      });
                      setValue(`photos.${index}.notes`, "", {
                        shouldValidate: true,
                      });
                      setEditorId(null);
                    }}
                  >
                    {t("useCommon")}
                  </button>
                  <button
                    type="button"
                    disabled={locked}
                    className={cropButton}
                    onClick={() => setEditorId(null)}
                  >
                    {shared("hideDate")}
                  </button>
                </div>
              </section>
            ))}
          </section>
        )}
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-bold">{t("commonDetails")}</h3>
            <p className="text-theme-sm mt-1 text-gray-500 dark:text-gray-400">
              {t("commonHelp")}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
            <button
              type="button"
              disabled={locked}
              aria-expanded={dateExpanded}
              aria-controls="common-photo-date-details"
              onClick={() => setDateExpanded((expanded) => !expanded)}
              className="focus-visible:outline-success-600 flex min-h-11 w-full items-center gap-3 text-start focus-visible:outline-2"
            >
              <CalenderIcon
                aria-hidden="true"
                className="text-success-700 dark:text-success-300 size-5 shrink-0"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{t("date")}</span>
                <span className="text-theme-sm text-gray-600 dark:text-gray-300">
                  {commonDate === localToday() ? `${shared("today")} · ` : ""}
                  {formatCropDate(commonDate ?? "", locale)}
                </span>
              </span>
              <span className="text-success-700 dark:text-success-300 text-sm font-semibold">
                {shared(dateExpanded ? "hideDate" : "changeDate")}
              </span>
            </button>
            <div
              id="common-photo-date-details"
              hidden={!dateExpanded}
              className="mt-3"
            >
              <CropField
                id="common-photo-date"
                label={t("date")}
                required
                error={errors.common_photo_date?.message}
              >
                <CropDateInput
                  id="common-photo-date"
                  max={localToday()}
                  disabled={locked}
                  aria-invalid={Boolean(errors.common_photo_date)}
                  aria-describedby={
                    errors.common_photo_date
                      ? "common-photo-date-error"
                      : undefined
                  }
                  {...register("common_photo_date", { validate: validateDate })}
                />
              </CropField>
            </div>
          </div>
          <CropField
            id="common-photo-notes"
            label={t("commonNotes")}
            error={errors.common_notes?.message}
          >
            <textarea
              id="common-photo-notes"
              rows={3}
              disabled={locked}
              maxLength={NOTES_MAX}
              placeholder={t("notesPlaceholder")}
              aria-invalid={Boolean(errors.common_notes)}
              aria-describedby={`common-photo-notes-count${errors.common_notes ? " common-photo-notes-error" : ""}`}
              {...register("common_notes", {
                maxLength: {
                  value: NOTES_MAX,
                  message: shared("notesMaximum", { max: NOTES_MAX }),
                },
              })}
              className={`${cropControl} !h-auto resize-y py-2.5`}
            />
            <p
              id="common-photo-notes-count"
              className="text-theme-xs mt-1 text-end text-gray-500 dark:text-gray-400"
            >
              {shared("notesCount", {
                count: commonNotes?.length ?? 0,
                max: NOTES_MAX,
              })}
            </p>
          </CropField>
        </section>
        <section className="border-success-200 bg-success-50 dark:border-success-800 dark:bg-success-950 rounded-xl border p-3">
          <div className="flex items-center justify-between gap-3 text-sm font-semibold">
            <span>{t("total")}</span>
            <strong className="text-success-700 dark:text-success-300 text-lg">
              {fields.length}
            </strong>
          </div>
          <p className="text-theme-xs mt-1 text-gray-500 dark:text-gray-400">
            {t("summaryHelp")}
          </p>
        </section>
      </form>
    </TimelineDialogShell>
  );
}
