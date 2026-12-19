"use client";
import { useTranslations } from "next-intl";
import { CheckLineIcon } from "@/icons";
import type {
  SoilReportEvidence,
  SoilReportEvidenceItem,
} from "@/types/account/soilReport";

/** Done: green with a tick. Pending: muted with a dashed ring. */
function Chip({ done, children }: { done: boolean; children: string }) {
  return (
    <li
      data-done={done}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
        done
          ? "border-success-200 bg-success-50 text-success-700 dark:border-success-800 dark:bg-success-950 dark:text-success-300"
          : "border-gray-200 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
      }`}
    >
      {done ? (
        <CheckLineIcon aria-hidden="true" className="size-3.5 shrink-0" />
      ) : (
        <span
          aria-hidden="true"
          className="size-3 shrink-0 rounded-full border-2 border-dashed border-current"
        />
      )}
      {children}
    </li>
  );
}

/** Soil Assessment and Soil Test: done with the API's date, or pending. */
export default function SoilReportEvidenceChips({
  evidence,
}: {
  evidence: SoilReportEvidence;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const test: SoilReportEvidenceItem = evidence.soil_test;
  const assessment = evidence.assessment;
  return (
    <ul className="flex flex-wrap gap-2">
      <Chip done={assessment.done}>
        {assessment.done
          ? t("assessmentDone", { date: assessment.label ?? "" })
          : t("assessmentPending")}
      </Chip>
      <Chip done={test.done}>
        {!test.done
          ? t("testPending")
          : test.date_source === "uploaded"
            ? t("testUploaded", { date: test.label ?? "" })
            : t("testDone", { date: test.label ?? "" })}
      </Chip>
    </ul>
  );
}
