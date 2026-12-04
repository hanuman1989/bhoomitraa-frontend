"use client";
import { useTranslations } from "next-intl";
export default function Error({ reset }: { reset: () => void }) {
  const t = useTranslations("soilAssessmentTypes");
  return (
    <div
      role="alert"
      className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 space-y-3 rounded-xl p-5"
    >
      <p>{t("loadFailed")}</p>
      <button
        type="button"
        onClick={reset}
        className="min-h-11 font-semibold underline"
      >
        {t("retry")}
      </button>
    </div>
  );
}
