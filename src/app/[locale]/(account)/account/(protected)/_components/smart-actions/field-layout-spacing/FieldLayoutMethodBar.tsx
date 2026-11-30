"use client";
import { useTranslations } from "next-intl";
import { PencilIcon, SowingIcon } from "@/icons";
import type { FieldLayoutSmartAction } from "@/types/account/cropTimeline";

/** The saved sowing method the layouts are filtered by, with Change when the farmer may change it. */
export default function FieldLayoutMethodBar({
  method,
  onChange,
}: {
  method: NonNullable<FieldLayoutSmartAction["sowing_method"]>;
  /** Opens Sowing / Planting Method; without it Change is hidden. */
  onChange?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const tc = useTranslations("farmerCrops");
  const title = method.title ?? tc("unavailable");
  return (
    <div className="bg-success-50 dark:bg-success-950 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-2">
      <SowingIcon
        aria-hidden="true"
        className="text-success-700 dark:text-success-300 size-5 shrink-0"
      />
      <p className="min-w-0 flex-1 text-sm font-semibold text-gray-950 dark:text-white">
        {t("methodBar", {
          method: method.title_alt
            ? t("methodPair", { title, other: method.title_alt })
            : title,
        })}
        {!method.is_available && (
          <span className="text-warning-700 dark:text-warning-300 block text-xs">
            {t("methodRetired")}
          </span>
        )}
      </p>
      {onChange && (
        <button
          type="button"
          onClick={onChange}
          className="text-success-700 dark:text-success-300 inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline"
        >
          <PencilIcon aria-hidden="true" className="size-4" />
          {t("change")}
        </button>
      )}
    </div>
  );
}
