"use client";
import { useTranslations } from "next-intl";
import type { SoilReportFertilizerSection } from "@/types/account/cropTimeline";
import { ExpertAlert, TakeCareBox } from "./SoilReportChips";
import SoilReportNutrients from "./SoilReportNutrients";
import SoilReportProductGroup from "./SoilReportProductGroup";
import { useReportText } from "./soilReportText";

function Heading({ children }: { children: string }) {
  return (
    <h4 className="pt-1 font-bold text-gray-950 dark:text-white">{children}</h4>
  );
}

/**
 * ③ Fertilizer: always first the Ask an expert alert and the basis note;
 * then, when the crop has a recommendation, A. what the crop needs and B.
 * the fertilizers that give it (or the reason there is none); C. the
 * fertilizers of soil treatments; when to apply; and Take care. No amount
 * is ever shown.
 */
export default function SoilReportFertilizer({
  fertilizer,
}: {
  fertilizer: SoilReportFertilizerSection;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const timing = fertilizer.timing.filter(
    (row) => row.timing_label && row.name,
  );
  return (
    <div className="space-y-3">
      <ExpertAlert title={text.main(fertilizer.expert_alert.title)}>
        <p>{text.main(fertilizer.expert_alert.text)}</p>
        {fertilizer.basis_note && (
          <p className="mt-1 text-sm opacity-90">
            {text.main(fertilizer.basis_note)}
          </p>
        )}
      </ExpertAlert>
      {!fertilizer.available && fertilizer.reason && (
        <p className="rounded-2xl border border-dashed border-gray-300 p-3 text-gray-700 dark:border-gray-600 dark:text-gray-200">
          {text.main(fertilizer.reason)}
        </p>
      )}
      {fertilizer.nutrients.length > 0 && (
        <>
          <Heading>{t("cropNeeds")}</Heading>
          <SoilReportNutrients nutrients={fertilizer.nutrients} />
        </>
      )}
      {fertilizer.crop_products.length > 0 && (
        <>
          <Heading>{t("cropProducts")}</Heading>
          {fertilizer.crop_products.map((group) => (
            <SoilReportProductGroup
              key={group.nutrient}
              label={group.label}
              items={group.items}
              visibleCount={group.visible_count}
              moreLabel={group.more_label}
            />
          ))}
        </>
      )}
      {fertilizer.treatment_products.length > 0 && (
        <>
          <Heading>{t("treatmentProducts")}</Heading>
          {fertilizer.treatment_products.map((group) => (
            <SoilReportProductGroup
              key={group.treatment_id}
              label={group.label}
              items={group.items}
              footer={
                group.alert &&
                group.alert_text && (
                  <ExpertAlert>{text.main(group.alert_text)}</ExpertAlert>
                )
              }
            />
          ))}
        </>
      )}
      {(timing.length > 0 || fertilizer.timing_note) && (
        <>
          <Heading>{t("whenToApply")}</Heading>
          <div className="space-y-2 rounded-2xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800">
            {timing.length > 0 && (
              <ul className="space-y-1">
                {timing.map((row, index) => (
                  <li key={index} className="text-gray-800 dark:text-gray-100">
                    <span className="font-semibold">
                      {text.main(row.timing_label)}
                    </span>
                    {" · "}
                    {text.main(row.name)}
                  </li>
                ))}
              </ul>
            )}
            {fertilizer.timing_note && (
              <p className="text-gray-700 dark:text-gray-200">
                {text.main(fertilizer.timing_note)}
              </p>
            )}
          </div>
        </>
      )}
      {fertilizer.precautions.length > 0 && (
        <TakeCareBox title={t("takeCare")}>
          <ul className="list-disc space-y-1 ps-5">
            {fertilizer.precautions.map((precaution, index) => (
              <li key={index}>{text.main(precaution)}</li>
            ))}
          </ul>
        </TakeCareBox>
      )}
    </div>
  );
}
