"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowRightIcon,
  CameraIcon,
  ClipboardCheckIcon,
  FileIcon,
  ImageIcon,
  UploadIcon,
} from "@/icons";

function OptionCard({
  icon,
  title,
  otherTitle,
  tone,
  onClick,
  children,
}: {
  icon: ReactNode;
  title: string;
  otherTitle: string;
  tone: "success" | "warning";
  onClick: () => void;
  children: ReactNode;
}) {
  const surface =
    tone === "success"
      ? "border-success-200 bg-success-25 hover:border-success-400 dark:border-success-800 dark:bg-success-950"
      : "border-warning-200 bg-warning-25 hover:border-warning-400 dark:border-warning-800 dark:bg-warning-950";
  const tile =
    tone === "success"
      ? "bg-success-100 text-success-700 dark:bg-success-900 dark:text-success-300"
      : "bg-warning-100 text-warning-700 dark:bg-warning-900 dark:text-warning-300";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`focus-visible:outline-success-600 flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 ${surface}`}
    >
      <span
        aria-hidden="true"
        className={`flex size-16 shrink-0 items-center justify-center rounded-2xl ${tile}`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block text-lg font-bold text-gray-950 dark:text-white">
          {title}
        </span>
        <span className="block text-gray-700 dark:text-gray-200">
          {otherTitle}
        </span>
        {children}
      </span>
      <span
        aria-hidden="true"
        className="bg-success-700 flex size-10 shrink-0 items-center justify-center rounded-full text-white"
      >
        <ArrowRightIcon className="size-5 rtl:rotate-180" />
      </span>
    </button>
  );
}

/**
 * How to add a soil test: two large cards, Upload Report or Enter Manually.
 * Each opens its screen directly; there is nothing to fill in here.
 */
export default function SoilTestEntryOptions({
  onUpload,
  onManual,
}: {
  onUpload: () => void;
  onManual: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const chip = "inline-flex items-center gap-1";
  return (
    <section aria-labelledby="soil-test-question" className="space-y-4">
      <div>
        <h3
          id="soil-test-question"
          className="text-success-800 dark:text-success-200 text-xl font-bold"
        >
          {t("question")}
        </h3>
        <p className="text-gray-600 dark:text-gray-300">{t("questionOther")}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <OptionCard
          icon={<UploadIcon className="size-8" />}
          title={t("uploadCard")}
          otherTitle={t("uploadCardOther")}
          tone="success"
          onClick={onUpload}
        >
          <span className="text-success-800 dark:text-success-200 flex flex-wrap gap-x-3 gap-y-1 pt-1 text-sm font-semibold">
            <span className={chip}>
              <CameraIcon aria-hidden="true" className="size-4" />
              {t("chips.camera")}
            </span>
            <span className={chip}>
              <ImageIcon aria-hidden="true" className="size-4" />
              {t("chips.photo")}
            </span>
            <span className={chip}>
              <FileIcon aria-hidden="true" className="size-4" />
              {t("chips.pdf")}
            </span>
          </span>
        </OptionCard>
        <OptionCard
          icon={<ClipboardCheckIcon className="size-8" />}
          title={t("manualCard")}
          otherTitle={t("manualCardOther")}
          tone="warning"
          onClick={onManual}
        >
          <span className="block pt-1 text-sm text-gray-600 dark:text-gray-300">
            {t("manualCardHint")}
          </span>
        </OptionCard>
      </div>
    </section>
  );
}
