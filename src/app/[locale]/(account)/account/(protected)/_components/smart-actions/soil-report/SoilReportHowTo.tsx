"use client";
import { useTranslations } from "next-intl";
import type { SoilReportTreatment } from "@/types/account/cropTimeline";
import { CropImage } from "../../../crops/_components/CropUi";
import {
  ExpertAlert,
  FertilizerChips,
  TakeCareBox,
  TimingChip,
} from "./SoilReportChips";
import { useReportText } from "./soilReportText";

/** What Listen reads in the How to do it sheet: the name, the steps and the precautions. */
export function howToListenText(
  treatment: SoilReportTreatment,
  main: ReturnType<typeof useReportText>["main"],
) {
  return [
    main(treatment.name),
    main(treatment.how_to.guidance),
    main(treatment.how_to.precautions),
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * The body of the How to do it sheet: when, the alert, what it is, the steps
 * (line breaks kept), the Take care box, the photos and the fertilizers, whose
 * amount is always for an expert to say.
 */
export default function SoilReportHowTo({
  treatment,
}: {
  treatment: SoilReportTreatment;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const { how_to: howTo, fertilizers } = treatment;
  const guidance = text.main(howTo.guidance);
  const precautions = text.main(howTo.precautions);
  return (
    <div className="space-y-4">
      <TimingChip label={treatment.timing_label} />
      {treatment.alert && treatment.alert_text && (
        <ExpertAlert>{text.main(treatment.alert_text)}</ExpertAlert>
      )}
      {treatment.short_description && (
        <p className="text-gray-800 dark:text-gray-100">
          {text.main(treatment.short_description)}
        </p>
      )}
      {guidance && (
        <p className="rounded-2xl bg-gray-50 p-3 whitespace-pre-line text-gray-800 dark:bg-gray-800 dark:text-gray-100">
          {guidance}
        </p>
      )}
      {precautions && (
        <TakeCareBox title={t("takeCare")}>{precautions}</TakeCareBox>
      )}
      {howTo.image_urls.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {howTo.image_urls.map((src) => (
            <li key={src}>
              <CropImage
                src={src}
                name={text.main(treatment.name)}
                className="aspect-video w-36"
              />
            </li>
          ))}
        </ul>
      )}
      {fertilizers.items.length > 0 && (
        <div className="space-y-1">
          <FertilizerChips
            title={t("fertilizerAnyOne")}
            items={fertilizers.items}
          />
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t("amountAskExpert")}
          </p>
        </div>
      )}
    </div>
  );
}
