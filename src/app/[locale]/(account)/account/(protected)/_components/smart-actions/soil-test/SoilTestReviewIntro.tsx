"use client";
import { useTranslations } from "next-intl";
import { EyeIcon } from "@/icons";
import type {
  SoilTestExtractionMessage,
  SoilTestParameter,
} from "@/types/account/cropTimeline";
import { CropNotice, cropButton } from "../../../crops/_components/CropUi";

/**
 * The top of the review form: View Original Report (when the report has
 * pages), the API's warnings about the whole report, and one line naming the
 * tests the report does not have, with the registry's labels.
 */
export default function SoilTestReviewIntro({
  parameters,
  notReported,
  warnings,
  canViewOriginal,
  disabled,
  onViewOriginal,
}: {
  parameters: SoilTestParameter[];
  notReported: string[];
  warnings: SoilTestExtractionMessage[];
  canViewOriginal: boolean;
  disabled: boolean;
  onViewOriginal: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const notFound = parameters
    .filter((parameter) => notReported.includes(parameter.code))
    .map((parameter) => parameter.label)
    .join(", ");
  return (
    <div className="space-y-3">
      {canViewOriginal && (
        <button
          type="button"
          disabled={disabled}
          onClick={onViewOriginal}
          className={`${cropButton} min-h-11`}
        >
          <EyeIcon aria-hidden="true" className="size-4" />
          {t("review.viewOriginal")} / {t("review.viewOriginalOther")}
        </button>
      )}
      {warnings.map((warning) => (
        <CropNotice key={warning.code} warning>
          {warning.message}
        </CropNotice>
      ))}
      {notFound && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {t("review.notFound", { parameters: notFound })}
        </p>
      )}
    </div>
  );
}
