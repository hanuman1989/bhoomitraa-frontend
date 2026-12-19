"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";

export default function RecommendationLoadError({
  message,
  showBack = false,
}: {
  message: string;
  showBack?: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    router = useRouter(),
    [pending, startTransition] = useTransition();
  return (
    <div
      role="alert"
      className="border-error-200 bg-error-50 text-error-700 dark:border-error-800 dark:bg-error-950 dark:text-error-300 space-y-3 rounded-xl border p-5"
    >
      <p>{message}</p>
      <div className="flex flex-wrap gap-4">
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => router.refresh())}
          className="min-h-9 font-semibold underline disabled:opacity-50"
        >
          {t(pending ? "loading" : "retry")}
        </button>
        {showBack && (
          <Link
            href="/admin/fertilizer-recommendations"
            className="inline-flex min-h-9 items-center underline"
          >
            {t("back")}
          </Link>
        )}
      </div>
    </div>
  );
}
