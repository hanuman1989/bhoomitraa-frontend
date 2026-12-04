"use client";
import type { ChangeEvent, ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  CameraIcon,
  ChevronDownIcon,
  CloseLineIcon,
  FileIcon,
  InfoIcon,
  UploadIcon,
} from "@/icons";
import {
  CropNotice,
  cropControl,
  cropPrimary,
} from "../../../crops/_components/CropUi";
import type { SoilTestOcrSettings } from "@/types/account/cropTimeline";
import {
  canBeRead,
  fileSize,
  type UploadItem,
  type UploadLimits,
} from "./soilTestFiles";

export interface UploadDetails {
  testDate: string;
  laboratory: string;
}

/** A big button that opens a file picker: the input is inside, so the whole button is the label. */
function PickerButton({
  icon,
  label,
  otherLabel,
  accept,
  camera,
  disabled,
  onFiles,
}: {
  icon: ReactNode;
  label: string;
  otherLabel: string;
  accept: string;
  camera?: boolean;
  disabled: boolean;
  onFiles: (files: File[]) => void;
}) {
  function choose(event: ChangeEvent<HTMLInputElement>) {
    onFiles(Array.from(event.target.files ?? []));
    // The same file can be chosen again after it was removed.
    event.target.value = "";
  }
  return (
    <label
      className={`${cropPrimary} focus-within:outline-success-600 min-h-14 w-full cursor-pointer focus-within:outline-2 ${disabled ? "pointer-events-none opacity-40" : ""}`}
    >
      <input
        type="file"
        accept={accept}
        // Opens the rear camera on phones; other devices show the normal picker.
        // One file per report, so neither picker allows several.
        capture={camera ? "environment" : undefined}
        disabled={disabled}
        onChange={choose}
        className="sr-only"
      />
      {icon}
      <span>
        {label} / {otherLabel}
      </span>
    </label>
  );
}

/**
 * Upload Soil Test Report: Camera or Select File chooses the report's one
 * file (a photo or a PDF); choosing again replaces it. The file shows its
 * preview, size and state.
 * The test date and lab name are optional and folded away; attaching to an
 * existing report has no details. While reading is on (`ocr`), the info notice
 * says the values will be read, and a note says early when these files will
 * not be read; saving is never blocked for it.
 */
export default function SoilTestUploadForm({
  items,
  limits,
  ocr,
  attach,
  shared,
  details,
  detailsOpen,
  problem,
  disabled,
  onAdd,
  onRemove,
  onDetails,
  onToggleDetails,
}: {
  items: UploadItem[];
  limits: UploadLimits;
  ocr?: SoilTestOcrSettings;
  attach: boolean;
  shared: boolean;
  details: UploadDetails;
  detailsOpen: boolean;
  problem: string;
  disabled: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onDetails: (details: UploadDetails) => void;
  onToggleDetails: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const accept = [
    ...limits.mime_types,
    ...limits.extensions.map((extension) => `.${extension}`),
  ].join(",");
  const today = new Date().toLocaleDateString("en-CA");
  const autoRead = ocr?.enabled === true && !attach;
  const manualOnly =
    autoRead &&
    items.length > 0 &&
    !canBeRead(
      items.map((item) => item.file),
      ocr,
    );
  return (
    <div className="space-y-4">
      {shared && <CropNotice>{t("sharedNotice")}</CropNotice>}
      <section className="border-success-300 bg-success-25 dark:border-success-700 dark:bg-success-950 space-y-4 rounded-2xl border-2 border-dashed p-5 text-center">
        <span className="bg-success-100 text-success-700 dark:bg-success-900 dark:text-success-300 mx-auto flex size-16 items-center justify-center rounded-2xl">
          <UploadIcon aria-hidden="true" className="size-8" />
        </span>
        <div>
          <h3 className="text-success-800 dark:text-success-200 text-xl font-bold">
            {t("uploadHeading")}
          </h3>
          <p className="text-gray-600 dark:text-gray-300">
            {t("uploadHeadingOther")}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <PickerButton
            icon={<CameraIcon aria-hidden="true" className="size-5" />}
            label={t("camera")}
            otherLabel={t("cameraOther")}
            accept="image/*"
            camera
            disabled={disabled}
            onFiles={onAdd}
          />
          <PickerButton
            icon={<UploadIcon aria-hidden="true" className="size-5" />}
            label={t("selectFile")}
            otherLabel={t("selectFileOther")}
            accept={accept}
            disabled={disabled}
            onFiles={onAdd}
          />
        </div>
      </section>

      {problem && <CropNotice error>{problem}</CropNotice>}
      {manualOnly && <CropNotice>{t("upload.manualOnlyNote")}</CropNotice>}

      {items.length > 0 && (
        <section aria-labelledby="soil-test-pages" className="space-y-2">
          <h3
            id="soil-test-pages"
            className="font-semibold text-gray-950 dark:text-white"
          >
            {t("selectedFiles")}
          </h3>
          <ul className="space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-gray-200 p-2 dark:border-gray-700"
              >
                {item.previewUrl ? (
                  <Image
                    src={item.previewUrl}
                    alt=""
                    width={56}
                    height={56}
                    unoptimized
                    className="size-14 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="text-error-600 dark:text-error-300 flex size-14 shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-800">
                    <FileIcon aria-hidden="true" className="size-7" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-gray-950 dark:text-white">
                    {item.file.name}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {fileSize(item.file.size)} ·{" "}
                    <span
                      role="status"
                      className={
                        item.status === "failed"
                          ? "text-error-700 dark:text-error-300 font-semibold"
                          : item.status === "done"
                            ? "text-success-700 dark:text-success-300 font-semibold"
                            : ""
                      }
                    >
                      {t(`fileStatus.${item.status}`)}
                    </span>
                  </p>
                </div>
                {(item.status === "waiting" || item.status === "failed") && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onRemove(item.id)}
                    aria-label={t("removeFile", { name: item.file.name })}
                    className="flex size-11 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-40 dark:text-gray-400 dark:hover:bg-gray-800"
                  >
                    <CloseLineIcon aria-hidden="true" className="size-5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="flex items-start gap-3 rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800">
        <InfoIcon
          aria-hidden="true"
          className="text-success-700 dark:text-success-300 mt-0.5 size-5 shrink-0"
        />
        <span>
          <span className="block text-gray-950 dark:text-white">
            {t("uploadInfo")}
          </span>
          <span className="block text-gray-600 dark:text-gray-300">
            {t("uploadInfoOther")}
          </span>
          {autoRead && (
            <>
              <span className="mt-2 block text-gray-950 dark:text-white">
                {t("upload.autoReadNotice")}
              </span>
              <span className="block text-gray-600 dark:text-gray-300">
                {t("upload.autoReadNoticeOther")}
              </span>
            </>
          )}
        </span>
      </p>

      {!attach && (
        <section className="rounded-2xl border border-gray-200 dark:border-gray-700">
          <button
            type="button"
            aria-expanded={detailsOpen}
            aria-controls="soil-test-details"
            onClick={onToggleDetails}
            className="focus-visible:outline-success-600 flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-3 text-start font-semibold text-gray-800 focus-visible:outline-2 dark:text-gray-100"
          >
            <span className="flex-1">{t("moreDetails")}</span>
            <ChevronDownIcon
              aria-hidden="true"
              className={`size-5 transition ${detailsOpen ? "rotate-180" : ""}`}
            />
          </button>
          {detailsOpen && (
            <div
              id="soil-test-details"
              className="grid gap-3 border-t border-gray-200 p-4 sm:grid-cols-2 dark:border-gray-700"
            >
              <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-200">
                <span>{t("testDate")}</span>
                <input
                  type="date"
                  max={today}
                  value={details.testDate}
                  disabled={disabled}
                  onChange={(event) =>
                    onDetails({ ...details, testDate: event.target.value })
                  }
                  className={cropControl}
                />
              </label>
              <label className="block space-y-1 text-sm font-medium text-gray-700 dark:text-gray-200">
                <span>{t("laboratory")}</span>
                <input
                  type="text"
                  maxLength={200}
                  value={details.laboratory}
                  disabled={disabled}
                  onChange={(event) =>
                    onDetails({ ...details, laboratory: event.target.value })
                  }
                  className={cropControl}
                />
              </label>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
