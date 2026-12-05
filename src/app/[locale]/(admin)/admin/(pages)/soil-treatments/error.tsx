"use client";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
export default function Error({ retry }: { retry: () => void }) {
  const t = useTranslations("soilTreatments"),
    [pending, startTransition] = useTransition();
  return (
    <div
      role="alert"
      className="border-error-200 bg-error-50 text-error-700 dark:border-error-800 dark:bg-error-950 dark:text-error-300 space-y-4 rounded-xl border p-5"
    >
      <p>{t("feedback.loadFailed")}</p>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(retry)}
        className="min-h-9 font-semibold underline disabled:opacity-50"
      >
        {t(pending ? "loading" : "retry")}
      </button>
    </div>
  );
}
