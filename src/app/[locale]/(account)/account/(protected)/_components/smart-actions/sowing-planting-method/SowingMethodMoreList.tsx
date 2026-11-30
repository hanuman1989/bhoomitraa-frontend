"use client";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, CheckLineIcon } from "@/icons";
import type { SowingMethodOption } from "@/types/account/cropTimeline";
import { CropImage } from "../../../crops/_components/CropUi";

/**
 * Every method in API order, one row each. Choosing a row only changes the
 * choice; nothing is saved. Methods the farmer cannot choose are greyed out
 * with the API's reason.
 */
export default function SowingMethodMoreList({
  methods,
  choice,
  onChoose,
}: {
  methods: SowingMethodOption[];
  choice: string | null;
  onChoose: (code: string) => void;
}) {
  const t = useTranslations("farmerCrops");
  return (
    <ul className="-mx-2 divide-y divide-gray-100 dark:divide-gray-800">
      {methods.map((method) => {
        const selected = method.code === choice;
        return (
          <li key={method.code}>
            <button
              type="button"
              disabled={!method.available}
              aria-current={selected || undefined}
              onClick={() => onChoose(method.code)}
              className="focus-visible:outline-success-600 flex min-h-16 w-full items-center gap-3 rounded-xl px-2 py-2 text-start transition hover:bg-gray-50 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent dark:hover:bg-gray-800 dark:disabled:hover:bg-transparent"
            >
              <CropImage
                src={method.image_url}
                name={method.title}
                className="h-12 w-16"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold wrap-break-word text-gray-900 dark:text-white">
                  {method.title ?? t("unavailable")}
                </span>
                {method.other_title && (
                  <span className="block text-sm wrap-break-word text-gray-600 dark:text-gray-300">
                    {method.other_title}
                  </span>
                )}
                {!method.available && (
                  <span className="text-warning-700 dark:text-warning-300 block text-xs font-semibold">
                    {method.unavailable_label}
                  </span>
                )}
              </span>
              {selected ? (
                <span
                  aria-hidden="true"
                  className="bg-success-600 flex size-6 shrink-0 items-center justify-center rounded-full text-white"
                >
                  <CheckLineIcon className="size-4" />
                </span>
              ) : (
                method.available && (
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-gray-400 rtl:rotate-180"
                  />
                )
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
