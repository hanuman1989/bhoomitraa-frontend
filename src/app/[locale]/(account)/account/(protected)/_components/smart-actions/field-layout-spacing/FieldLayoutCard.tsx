"use client";
import type { KeyboardEvent, Ref } from "react";
import { useTranslations } from "next-intl";
import { CheckLineIcon } from "@/icons";
import type { FieldLayoutOption } from "@/types/account/cropTimeline";
import FieldLayoutSchematic from "./FieldLayoutSchematic";
import { isContinuous } from "./fieldLayoutForm";

/**
 * One layout: the whole card is a radio. The picture is the layout's own
 * schematic. On phones the card is a row (picture, then the titles); from
 * `sm` it is a tile with the picture on top, so long titles get the card's
 * full width. The check badge sits in the corner, and selection also changes
 * the border and tint, so it never relies on colour alone.
 */
export default function FieldLayoutCard({
  layout,
  selected,
  disabled,
  tabIndex,
  buttonRef,
  onChoose,
  onKeyDown,
}: {
  layout: FieldLayoutOption;
  selected: boolean;
  disabled: boolean;
  tabIndex: number;
  buttonRef: Ref<HTMLButtonElement>;
  onChoose: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const t = useTranslations("farmerCrops");
  return (
    <button
      ref={buttonRef}
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={!layout.is_available || undefined}
      disabled={disabled}
      tabIndex={tabIndex}
      onClick={() => {
        if (layout.is_available) onChoose();
      }}
      onKeyDown={onKeyDown}
      className={`focus-visible:outline-success-600 relative flex h-full w-full gap-3 rounded-2xl border-2 p-2 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 max-sm:items-center sm:flex-col ${
        selected
          ? "border-success-600 bg-success-50 dark:border-success-500 dark:bg-success-950"
          : "hover:border-success-300 dark:hover:border-success-700 border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
      }`}
    >
      <span className="bg-warning-25 flex shrink-0 items-center justify-center rounded-xl p-2 max-sm:aspect-4/3 max-sm:w-28 sm:aspect-video sm:w-full dark:bg-gray-800">
        <FieldLayoutSchematic
          group={layout.preview_group}
          continuous={isContinuous(layout)}
          compact
        />
      </span>
      <span className="min-w-0 flex-1 max-sm:pe-8 sm:px-2 sm:pb-2">
        <span className="block text-base leading-snug font-bold wrap-break-word text-gray-900 dark:text-white">
          {layout.title ?? t("unavailable")}
        </span>
        {layout.title_alt && (
          <span className="mt-1 block text-sm leading-snug wrap-break-word text-gray-600 dark:text-gray-300">
            {layout.title_alt}
          </span>
        )}
        {layout.environment_label && (
          <span className="bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-950 dark:text-blue-light-300 mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-semibold">
            {layout.environment_label}
          </span>
        )}
        {!layout.is_available && (
          <span className="text-warning-700 dark:text-warning-300 mt-1 block text-xs font-semibold">
            {layout.unavailable_label}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={`shadow-theme-xs absolute end-3 top-3 flex size-6 items-center justify-center rounded-full border-2 ${
          selected
            ? "border-success-600 bg-success-600 text-white"
            : "border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-900"
        }`}
      >
        {selected && <CheckLineIcon className="size-4" />}
      </span>
    </button>
  );
}
