"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AlertIcon, CheckCircleIcon, CheckLineIcon } from "@/icons";
import type { SoilReport } from "@/types/account/cropTimeline";
import { useReportText } from "./soilReportText";

/** Grey blocks shaped like the report while it loads. */
export function SoilReportSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse space-y-3">
      <div className="h-6 w-1/2 rounded-lg bg-gray-200 dark:bg-gray-700" />
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="h-20 rounded-2xl bg-gray-100 dark:bg-gray-800"
          />
        ))}
      </div>
      <div className="h-20 rounded-2xl bg-gray-100 dark:bg-gray-800" />
      <div className="h-20 rounded-2xl bg-gray-100 dark:bg-gray-800" />
    </div>
  );
}

/** The green "saved" reassurance shown while preparing and after a failure. */
function SavedPill({ children }: { children: ReactNode }) {
  return (
    <p className="bg-success-50 text-success-800 dark:bg-success-950 dark:text-success-200 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold">
      <CheckLineIcon aria-hidden="true" className="size-4 shrink-0" />
      {children}
    </p>
  );
}

function StateHeading({ title, other }: { title: string; other: string }) {
  return (
    <div>
      <h3 className="text-xl font-bold text-gray-950 dark:text-white">
        {title}
      </h3>
      <p className="text-base text-gray-500 dark:text-gray-400">{other}</p>
    </div>
  );
}

/** While a report is being created: the answers are already saved. */
export function SoilReportPreparing() {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  return (
    <div role="status" className="space-y-4">
      <StateHeading
        title={t("preparingTitle")}
        other={t("preparingTitleOther")}
      />
      <SavedPill>{t("answersSaved")}</SavedPill>
      <SoilReportSkeleton />
    </div>
  );
}

/** Creating the report failed; the assessment itself is saved. */
export function SoilReportFailed({ message }: { message: string }) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  return (
    <div className="space-y-4">
      <StateHeading title={t("failedTitle")} other={t("failedTitleOther")} />
      <SavedPill>{t("assessmentSaved")}</SavedPill>
      <p
        role="alert"
        className="text-error-700 dark:text-error-300 flex items-start gap-2 text-sm"
      >
        <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {message}
      </p>
    </div>
  );
}

/** Nothing the farmer reported points to a known problem (never "healthy soil"). */
export function SoilReportNoFindings({
  noFindings,
}: {
  noFindings: NonNullable<SoilReport["no_findings"]>;
}) {
  const text = useReportText();
  return (
    <section className="border-success-200 bg-success-25 dark:border-success-800 dark:bg-success-950 flex items-start gap-3 rounded-2xl border p-4">
      <CheckCircleIcon
        aria-hidden="true"
        className="text-success-700 dark:text-success-300 size-6 shrink-0"
      />
      <div>
        <h3 className="font-bold text-gray-950 dark:text-white">
          {text.main(noFindings.title)}
        </h3>
        <p className="mt-1 text-sm text-gray-700 dark:text-gray-200">
          {text.main(noFindings.text)}
        </p>
      </div>
    </section>
  );
}
