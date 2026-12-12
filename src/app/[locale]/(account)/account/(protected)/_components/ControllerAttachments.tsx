"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import {
  Controller,
  type Control,
  type FieldPathByValue,
  type FieldValues,
  type UseFormClearErrors,
} from "react-hook-form";
import { useLocale } from "next-intl";
import { CameraIcon, FileIcon } from "@/icons";
import { cropButton } from "../crops/_components/CropUi";

export interface ControllerAttachmentsLabels {
  title: string;
  optional: string;
  help: string;
  guidance: string;
  takePhoto: string;
  chooseFile: string;
  count: (count: number, max: number) => string;
  limit: (max: number) => string;
  remove: (name: string) => string;
  fileSize: (size: string) => string;
}

interface ControllerAttachmentsProps<TFieldValues extends FieldValues> {
  id: string;
  control: Control<TFieldValues>;
  clearErrors: UseFormClearErrors<TFieldValues>;
  name: FieldPathByValue<TFieldValues, File[]>;
  maxFiles: number;
  photoAccept: string;
  fileAccept: string;
  disabled?: boolean;
  labels: ControllerAttachmentsLabels;
  validateFile: (file: File) => true | string;
}

export default function ControllerAttachments<
  TFieldValues extends FieldValues,
>({
  id,
  control,
  clearErrors,
  name,
  maxFiles,
  photoAccept,
  fileAccept,
  disabled = false,
  labels,
  validateFile,
}: ControllerAttachmentsProps<TFieldValues>) {
  const locale = useLocale();
  const [previewUrls, setPreviewUrls] = useState<Map<File, string>>(
    () => new Map(),
  );
  const [selectionError, setSelectionError] = useState("");
  const previewUrlsRef = useRef(new Map<File, string>());

  useEffect(() => {
    const objectUrls = previewUrlsRef.current;
    return () => {
      for (const url of objectUrls.values()) URL.revokeObjectURL(url);
      objectUrls.clear();
    };
  }, []);

  function chooseFiles(
    event: ChangeEvent<HTMLInputElement>,
    currentFiles: File[],
    onChange: (files: File[]) => void,
  ) {
    const incoming = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!incoming.length) return;

    clearErrors(name);
    setSelectionError("");
    const nextFiles = [...currentFiles];
    const acceptedFiles: File[] = [];
    let rejection = "";
    for (const file of incoming) {
      if (nextFiles.length >= maxFiles) {
        rejection = labels.limit(maxFiles);
        break;
      }
      const fileError = validateFile(file);
      if (fileError !== true) {
        rejection = fileError;
        continue;
      }
      nextFiles.push(file);
      acceptedFiles.push(file);
    }

    for (const file of acceptedFiles) {
      if (file.type.startsWith("image/"))
        previewUrlsRef.current.set(file, URL.createObjectURL(file));
    }
    if (acceptedFiles.some((file) => file.type.startsWith("image/")))
      setPreviewUrls(new Map(previewUrlsRef.current));

    onChange(nextFiles);
    if (rejection) setSelectionError(rejection);
  }

  function removeFile(
    index: number,
    currentFiles: File[],
    onChange: (files: File[]) => void,
  ) {
    const file = currentFiles[index];
    const previewUrl = file && previewUrlsRef.current.get(file);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrlsRef.current.delete(file);
      setPreviewUrls(new Map(previewUrlsRef.current));
    }
    clearErrors(name);
    setSelectionError("");
    onChange(currentFiles.filter((_, currentIndex) => currentIndex !== index));
  }

  return (
    <Controller<TFieldValues, FieldPathByValue<TFieldValues, File[]>>
      name={name}
      control={control}
      rules={{
        validate: (files) => {
          const selectedFiles = files ?? [];
          if (selectedFiles.length > maxFiles) return labels.limit(maxFiles);
          for (const file of selectedFiles) {
            const fileError = validateFile(file);
            if (fileError !== true) return fileError;
          }
          return true;
        },
      }}
      render={({ field, fieldState }) => {
        const files = (field.value ?? []) as File[];
        const pickerDisabled = disabled || files.length >= maxFiles;
        const error = fieldState.error?.message || selectionError;
        const describedBy = error ? `${id}-error` : undefined;

        return (
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                {labels.title}
                <span className="text-theme-xs ms-2 font-normal text-gray-500 dark:text-gray-400">
                  {labels.optional}
                </span>
              </h3>
              <p className="text-theme-xs mt-1 text-gray-500 dark:text-gray-400">
                {labels.help}
              </p>
              <p className="text-theme-xs mt-1 text-gray-500 dark:text-gray-400">
                {labels.guidance}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label
                htmlFor={`${id}-camera`}
                aria-disabled={pickerDisabled}
                className={`${cropButton} min-h-14 cursor-pointer ${
                  pickerDisabled ? "pointer-events-none opacity-40" : ""
                }`}
              >
                <CameraIcon aria-hidden="true" className="size-5" />
                {labels.takePhoto}
                <input
                  id={`${id}-camera`}
                  type="file"
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  onChange={(event) =>
                    chooseFiles(event, files, field.onChange)
                  }
                  aria-describedby={describedBy}
                  aria-invalid={Boolean(error)}
                  accept={photoAccept}
                  capture="environment"
                  disabled={pickerDisabled}
                  className="sr-only"
                />
              </label>
              <label
                htmlFor={`${id}-file`}
                aria-disabled={pickerDisabled}
                className={`${cropButton} min-h-14 cursor-pointer ${
                  pickerDisabled ? "pointer-events-none opacity-40" : ""
                }`}
              >
                <FileIcon aria-hidden="true" className="size-5" />
                {labels.chooseFile}
                <input
                  id={`${id}-file`}
                  type="file"
                  multiple
                  accept={fileAccept}
                  disabled={pickerDisabled}
                  onBlur={field.onBlur}
                  onChange={(event) =>
                    chooseFiles(event, files, field.onChange)
                  }
                  aria-describedby={describedBy}
                  aria-invalid={Boolean(error)}
                  className="sr-only"
                />
              </label>
            </div>
            <p className="text-theme-xs text-gray-500 dark:text-gray-400">
              {labels.count(files.length, maxFiles)}
            </p>
            {files.length > 0 && (
              <ul className="space-y-2">
                {files.map((file, index) => {
                  const previewUrl = previewUrls.get(file);
                  const size = new Intl.NumberFormat(
                    locale.startsWith("hi") ? "hi-IN" : "en-IN",
                    { maximumFractionDigits: 2 },
                  ).format(file.size / (1024 * 1024));

                  return (
                    <li
                      key={`${file.name}-${file.lastModified}-${index}`}
                      className="flex min-w-0 items-center gap-3 rounded-lg border border-gray-200 p-2 dark:border-gray-700"
                    >
                      {previewUrl ? (
                        <Image
                          src={previewUrl}
                          alt={file.name}
                          width={48}
                          height={48}
                          unoptimized
                          className="size-12 shrink-0 rounded-md object-cover"
                        />
                      ) : (
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-gray-100 dark:bg-gray-800">
                          <FileIcon
                            aria-hidden="true"
                            className="size-6 text-gray-500 dark:text-gray-300"
                          />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-gray-900 dark:text-white">
                          {file.name}
                        </span>
                        <span className="text-theme-xs text-gray-500 dark:text-gray-400">
                          {labels.fileSize(size)}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={disabled}
                        aria-label={labels.remove(file.name)}
                        onClick={() => removeFile(index, files, field.onChange)}
                        className="focus-visible:outline-success-600 flex size-10 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:outline-2 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-gray-800"
                      >
                        <span
                          aria-hidden="true"
                          className="text-xl leading-none"
                        >
                          ×
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {error && (
              <p
                id={`${id}-error`}
                role="alert"
                className="text-error-600 dark:text-error-400 text-sm"
              >
                {error}
              </p>
            )}
          </section>
        );
      }}
    />
  );
}
