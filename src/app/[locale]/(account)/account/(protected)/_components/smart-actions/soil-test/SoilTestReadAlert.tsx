"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AlertIcon } from "@/icons";

/**
 * A saved report that could not be read: a red alert with an icon, the title
 * in both languages, the reason (from the API, or ours when there was no
 * answer) and, when given, buttons for what to do next.
 */
export default function SoilTestReadAlert({
  message,
  otherMessage,
  children,
}: {
  message: string;
  otherMessage?: string;
  children?: ReactNode;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  return (
    <div
      role="alert"
      className="border-error-200 bg-error-50 text-error-700 dark:border-error-800 dark:bg-error-950 dark:text-error-300 flex items-start gap-3 rounded-xl border p-3 text-sm"
    >
      <AlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <p>
          <span className="block font-semibold">{t("readAlertTitle")}</span>
          <span className="block text-xs">{t("readAlertTitleOther")}</span>
        </p>
        <p>
          <span className="block">{message}</span>
          {otherMessage && <span className="block">{otherMessage}</span>}
        </p>
        {children && (
          <div className="flex flex-col gap-2 sm:flex-row">{children}</div>
        )}
      </div>
    </div>
  );
}
