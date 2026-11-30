"use client";
import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronLeftIcon, DownloadIcon, FileIcon } from "@/icons";
import type { SoilTestFile } from "@/types/account/cropTimeline";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../crops/_components/CropUi";

/**
 * One page of a report at a time, read through the signed-in file route.
 * Photos show here; a PDF opens in a new tab, as phones cannot show one inside
 * the page. Previous and Next move between pages; only the open page loads.
 */
export default function SoilTestReportPreview({
  files,
  index,
  fileUrl,
  onIndex,
}: {
  files: SoilTestFile[];
  index: number;
  fileUrl: (file: SoilTestFile) => string;
  onIndex: (index: number) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const tt = useTranslations("farmerCropTimeline");
  // The id of a page that failed to load, and a counter that reloads it.
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const file = files[index];
  if (!file) return null;
  const url = fileUrl(file);
  return (
    <div className="space-y-4">
      {files.length > 1 && (
        <nav
          aria-label={t("page", { current: index + 1, total: files.length })}
          className="flex items-center justify-between gap-3"
        >
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onIndex(index - 1)}
            aria-label={t("previousPage")}
            className={`${cropButton} min-h-11 min-w-11`}
          >
            <ChevronLeftIcon
              aria-hidden="true"
              className="size-5 rtl:rotate-180"
            />
          </button>
          <p
            role="status"
            className="font-semibold text-gray-800 dark:text-gray-100"
          >
            {t("page", { current: index + 1, total: files.length })}
          </p>
          <button
            type="button"
            disabled={index === files.length - 1}
            onClick={() => onIndex(index + 1)}
            aria-label={t("nextPage")}
            className={`${cropButton} min-h-11 min-w-11`}
          >
            <ChevronLeftIcon
              aria-hidden="true"
              className="size-5 rotate-180 rtl:rotate-0"
            />
          </button>
        </nav>
      )}
      {failed === file.id ? (
        <CropNotice error>
          {t("fileMissing")}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => {
              setFailed(null);
              setAttempt((count) => count + 1);
            }}
          >
            {tt("retry")}
          </button>
        </CropNotice>
      ) : file.kind === "image" ? (
        <Image
          key={`${file.id}-${attempt}`}
          src={url}
          alt={t("pageAlt", { page: index + 1 })}
          width={1200}
          height={1600}
          unoptimized
          onError={() => setFailed(file.id)}
          className="mx-auto h-auto w-full rounded-xl bg-gray-50 object-contain dark:bg-gray-800"
        />
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-gray-50 p-6 text-center dark:bg-gray-800">
          <FileIcon
            aria-hidden="true"
            className="text-error-600 dark:text-error-300 size-12"
          />
          <p className="font-semibold break-all text-gray-950 dark:text-white">
            {file.name}
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t("pdfHint")}
          </p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={`${cropPrimary} min-h-11`}
          >
            {t("openPdf")}
          </a>
        </div>
      )}
      <div className="flex justify-center">
        <a href={url} download={file.name} className={`${cropButton} min-h-11`}>
          <DownloadIcon aria-hidden="true" className="size-4" />
          {t("download")}
        </a>
      </div>
    </div>
  );
}
