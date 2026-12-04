"use client";
import { useTranslations } from "next-intl";
import type { KeyboardEvent, Ref } from "react";
import { CheckLineIcon } from "@/icons";
import type { SoilOption } from "@/types/account/cropTimeline";
import SoilAssessmentImage from "./SoilAssessmentImage";

/**
 * One illustrated choice: the whole card is the control. Selection shows a
 * border, a tint and a check badge, so it never relies on colour alone. A
 * photo fills a 4:3 frame; an icon (Other, Don't Know) keeps its small tile in
 * the middle of the same frame, so the cards line up.
 */
export default function SoilAssessmentOptionCard({
  option,
  multiple,
  selected,
  disabled,
  tabIndex,
  buttonRef,
  onToggle,
  onKeyDown,
}: {
  option: SoilOption;
  multiple: boolean;
  selected: boolean;
  disabled: boolean;
  tabIndex?: number;
  buttonRef?: Ref<HTMLButtonElement>;
  onToggle: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const photo = Boolean(option.image_url);
  return (
    <div className="min-w-0">
      <button
        ref={buttonRef}
        type="button"
        role={multiple ? "checkbox" : "radio"}
        aria-checked={selected}
        disabled={disabled}
        tabIndex={tabIndex}
        onClick={onToggle}
        onKeyDown={onKeyDown}
        className={`focus-visible:outline-success-600 relative flex w-full flex-col items-center gap-2 rounded-2xl border-2 p-2 pb-3 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
          selected
            ? "border-success-600 bg-success-50 dark:border-success-500 dark:bg-success-950"
            : "hover:border-success-300 dark:hover:border-success-700 border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
        }`}
      >
        <span
          aria-hidden="true"
          className={`shadow-theme-xs absolute end-3 top-3 z-1 flex size-6 items-center justify-center rounded-full border-2 ${
            selected
              ? "border-success-600 bg-success-600 text-white"
              : "border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-900"
          }`}
        >
          {selected && <CheckLineIcon className="size-4" />}
        </span>
        <span className="flex aspect-4/3 w-full items-center justify-center">
          <SoilAssessmentImage
            imageKey={option.image}
            imageUrl={option.image_url}
            fit="contain"
            // Two cards a row on phones, three on tablets, five in the wide dialog.
            sizes="(min-width: 1024px) 192px, (min-width: 640px) 30vw, 45vw"
            className={photo ? "size-full" : "size-16"}
          />
        </span>
        <span className="text-sm font-bold text-gray-900 dark:text-white">
          {option.label}
        </span>
        <span className="text-sm text-gray-600 dark:text-gray-300">
          {option.other_label}
        </span>
        {option.short_description && (
          <span className="line-clamp-2 text-xs text-gray-500 dark:text-gray-400">
            {option.short_description}
          </span>
        )}
      </button>
      {option.description && (
        <details className="mt-1 rounded-lg px-2 text-sm text-gray-600 dark:text-gray-300">
          <summary className="text-success-700 dark:text-success-300 min-h-11 cursor-pointer py-2">
            {t("optionInfo", { title: option.label })}
          </summary>
          <p className="pb-2 break-words whitespace-pre-wrap">
            {option.description}
          </p>
        </details>
      )}
    </div>
  );
}
