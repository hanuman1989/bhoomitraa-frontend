"use client";
import { useTranslations } from "next-intl";
import { AlertIcon, InfoIcon } from "@/icons";
import type { SoilTestExtractionCandidate } from "@/types/account/cropTimeline";

/**
 * The note under a value read from the report: where it was found; or that the
 * farmer should check it, with the API's reasons; or that it could not be read,
 * with the printed text when there is one. Always an icon and words, never
 * colour alone.
 */
export default function SoilTestCandidateHint({
  candidate,
}: {
  candidate: SoilTestExtractionCandidate;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const { page, text } = candidate.source;

  if (candidate.reading_status === "unreadable")
    return (
      <p className="text-warning-800 dark:text-warning-200 flex items-start gap-1.5">
        <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          {t("review.couldNotRead")}
          {text && (
            <span className="block text-gray-600 dark:text-gray-300">
              {t("review.printedText", { text })}
            </span>
          )}
        </span>
      </p>
    );

  if (candidate.reading_status === "ambiguous" || candidate.issues.length > 0)
    return (
      <p className="text-warning-800 dark:text-warning-200 flex items-start gap-1.5">
        <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="block font-semibold">{t("review.pleaseCheck")}</span>
          {candidate.issues.map((issue, index) => (
            <span key={`${issue.code}-${index}`} className="block">
              {issue.message}
            </span>
          ))}
        </span>
      </p>
    );

  return (
    <p className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
      <InfoIcon aria-hidden="true" className="size-4 shrink-0" />
      {page ? t("review.fromReport", { page }) : t("review.detailsFromReport")}
    </p>
  );
}
