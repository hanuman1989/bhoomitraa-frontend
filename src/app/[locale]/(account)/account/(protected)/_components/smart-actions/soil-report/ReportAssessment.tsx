"use client";
import { useTranslations } from "next-intl";
import type { SoilReportAssessment } from "@/types/account/soilReport";
import { ReportEmpty } from "./ReportSection";

/** The six answers with their date, or an empty state that opens Soil Assessment. */
export default function ReportAssessment({
  assessment,
  onAdd,
}: {
  assessment: SoilReportAssessment | null;
  onAdd?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  if (!assessment)
    return (
      <ReportEmpty actionLabel={t("addAssessment")} onAction={onAdd}>
        {t("noAssessment")}
      </ReportEmpty>
    );
  return (
    <div className="space-y-2 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {t("assessedOn", { date: assessment.date_label })}
      </p>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {assessment.answers.map((answer) => (
          <div
            key={answer.field}
            className="rounded-xl bg-gray-50 px-3 py-2 dark:bg-gray-800"
          >
            <dt className="text-xs text-gray-500 dark:text-gray-400">
              {answer.question}
            </dt>
            <dd className="text-sm font-semibold text-gray-950 dark:text-white">
              {answer.answer}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
