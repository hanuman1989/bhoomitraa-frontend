"use client";
import { useTranslations } from "next-intl";
import { PlusIcon } from "@/icons";
import type { SoilReportEvidence } from "@/types/account/soilReport";
import { cropButton, cropPrimary } from "../../../crops/_components/CropUi";
import type { SoilReportOpeners } from "./ReportSection";

/**
 * Soil Test and Soil Assessment, each only when the activity has it: view or
 * assess again once done, add (the main button) while pending.
 */
export default function ReportNext({
  evidence,
  openers,
}: {
  evidence: SoilReportEvidence;
  openers: SoilReportOpeners;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const testDone = evidence.soil_test.done;
  const assessed = evidence.assessment.done;
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      {openers.soil_test && (
        <button
          type="button"
          onClick={openers.soil_test}
          className={`${testDone ? cropButton : cropPrimary} min-h-11`}
        >
          {!testDone && <PlusIcon aria-hidden="true" className="size-4" />}
          {testDone ? t("viewSoilTest") : t("addSoilTest")}
        </button>
      )}
      {openers.soil_assessment && (
        <button
          type="button"
          onClick={openers.soil_assessment}
          className={`${assessed ? cropButton : cropPrimary} min-h-11`}
        >
          {!assessed && <PlusIcon aria-hidden="true" className="size-4" />}
          {assessed ? t("assessAgain") : t("addAssessment")}
        </button>
      )}
    </div>
  );
}
