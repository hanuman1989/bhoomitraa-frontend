"use client";
import { useTranslations } from "next-intl";
import { TrashBinIcon } from "@/icons";

/**
 * Deletes a soil test report: a red outline button with a trash icon and the
 * label in both languages. It only opens the confirmation; nothing is deleted
 * here.
 */
export default function SoilTestDeleteButton({
  disabled,
  className = "",
  onClick,
}: {
  disabled?: boolean;
  className?: string;
  onClick: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`border-error-300 text-error-700 hover:bg-error-50 focus-visible:outline-error-600 dark:border-error-800 dark:text-error-300 dark:hover:bg-error-950 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      <TrashBinIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="text-start">
        <span className="block">{t("delete")}</span>
        <span className="block text-xs font-normal">{t("deleteOther")}</span>
      </span>
    </button>
  );
}
