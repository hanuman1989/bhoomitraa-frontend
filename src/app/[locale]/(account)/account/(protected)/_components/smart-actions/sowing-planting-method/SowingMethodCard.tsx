"use client";
import type { KeyboardEvent, Ref } from "react";
import { useTranslations } from "next-intl";
import { CheckLineIcon } from "@/icons";
import type { SowingMethodOption } from "@/types/account/cropTimeline";
import { CropImage } from "../../../crops/_components/CropUi";

/**
 * One illustrated method: the whole card is a radio. Selection shows a border,
 * a tint and a check badge, so it never relies on colour alone. A saved method
 * that can no longer be chosen stays visible with its reason.
 */
export default function SowingMethodCard({
  method,
  selected,
  disabled,
  tabIndex,
  buttonRef,
  onChoose,
  onKeyDown,
}: {
  method: SowingMethodOption;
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
      aria-disabled={!method.available || undefined}
      disabled={disabled}
      tabIndex={tabIndex}
      onClick={() => {
        if (method.available) onChoose();
      }}
      onKeyDown={onKeyDown}
      className={`focus-visible:outline-success-600 flex h-full w-full flex-col gap-2 rounded-2xl border-2 p-2 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
        selected
          ? "border-success-600 bg-success-50 dark:border-success-500 dark:bg-success-950"
          : "hover:border-success-300 dark:hover:border-success-700 border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
      }`}
    >
      <CropImage
        src={method.image_url}
        name={method.title}
        className="aspect-4/3 w-full"
      />
      <span className="flex w-full items-start gap-2 px-1 pb-1">
        <span className="min-w-0 flex-1">
          <span className="block font-bold wrap-break-word text-gray-900 dark:text-white">
            {method.title ?? t("unavailable")}
          </span>
          {method.other_title && (
            <span className="block text-sm wrap-break-word text-gray-600 dark:text-gray-300">
              {method.other_title}
            </span>
          )}
          {!method.available && (
            <span className="text-warning-700 dark:text-warning-300 mt-1 block text-xs font-semibold">
              {method.unavailable_label}
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${
            selected
              ? "border-success-600 bg-success-600 text-white"
              : "border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-900"
          }`}
        >
          {selected && <CheckLineIcon className="size-4" />}
        </span>
      </span>
    </button>
  );
}
