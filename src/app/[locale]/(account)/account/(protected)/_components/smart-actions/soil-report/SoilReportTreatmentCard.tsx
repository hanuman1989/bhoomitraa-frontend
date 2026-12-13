"use client";
import { useTranslations } from "next-intl";
import { ArrowRightIcon } from "@/icons";
import type { SoilReportTreatment } from "@/types/account/cropTimeline";
import { cropButton } from "../../../crops/_components/CropUi";
import { ExpertAlert, FertilizerChips, TimingChip } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

/**
 * A treatment in full, inside the first problem that uses it: name, when,
 * what it is, its alert, the fertilizers to use (any one) and How to do it.
 */
export default function SoilReportTreatmentCard({
  treatment,
  onHowTo,
}: {
  treatment: SoilReportTreatment;
  onHowTo: (treatmentId: number) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  return (
    <article className="space-y-3 rounded-2xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800">
      <div className="flex flex-wrap items-center gap-2">
        <h5 className="min-w-0 flex-1 basis-48 text-base font-bold text-gray-950 dark:text-white">
          {text.main(treatment.name)}
        </h5>
        <TimingChip label={treatment.timing_label} />
      </div>
      {treatment.short_description && (
        <p className="text-gray-700 dark:text-gray-200">
          {text.main(treatment.short_description)}
        </p>
      )}
      {treatment.alert && treatment.alert_text && (
        <ExpertAlert>{text.main(treatment.alert_text)}</ExpertAlert>
      )}
      <FertilizerChips
        title={t("fertilizerForThis")}
        items={treatment.fertilizers.items}
      />
      <button
        type="button"
        onClick={() => onHowTo(treatment.treatment_id)}
        className={`${cropButton} min-h-12 bg-white dark:bg-gray-900`}
      >
        <ArrowRightIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t("howToDo")}
      </button>
    </article>
  );
}
