"use client";
import { useTranslations } from "next-intl";
import { AlertIcon } from "@/icons";
import type {
  SoilReportContentText,
  SoilReportTreatment,
} from "@/types/account/cropTimeline";
import { CropImage } from "../../../crops/_components/CropUi";
import {
  ConditionalLine,
  ProductNames,
  SoilTestWarning,
  TimingChip,
} from "./SoilReportTreatmentCard";
import { useReportText } from "./soilReportText";

/** One titled block, line breaks kept; nothing when the admin left it empty. */
function Block({
  title,
  value,
}: {
  title: string;
  value: SoilReportContentText | undefined;
}) {
  const text = useReportText();
  const body = text.main(value);
  if (!body) return null;
  return (
    <div>
      <p className="font-bold text-gray-950 dark:text-white">{title}</p>
      <p className="mt-1 whitespace-pre-line text-gray-700 dark:text-gray-200">
        {body}
      </p>
    </div>
  );
}

/** What Listen reads in the How to do it sheet: the treatment's own texts. */
export function howToListenText(
  treatment: SoilReportTreatment,
  main: ReturnType<typeof useReportText>["main"],
) {
  const { content } = treatment;
  return [
    main(treatment.name),
    main(treatment.conditional_label),
    main(content.short_description),
    main(content.application_guidance),
    main(content.precautions),
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * The body of the How to do it sheet: when, the prerequisite, what it is,
 * the steps (line breaks kept), the benefits, the Take care box, the photos,
 * the products and the API's amount line exactly as sent.
 */
export default function SoilReportHowTo({
  treatment,
}: {
  treatment: SoilReportTreatment;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const { content } = treatment;
  const precautions = text.main(content.precautions);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <TimingChip treatment={treatment} />
      </div>
      <ConditionalLine treatment={treatment} />
      <SoilTestWarning warning={treatment.warning} />
      {text.main(content.short_description) && (
        <p className="text-gray-800 dark:text-gray-100">
          {text.main(content.short_description)}
        </p>
      )}
      {text.main(content.description) && (
        <p className="whitespace-pre-line text-gray-700 dark:text-gray-200">
          {text.main(content.description)}
        </p>
      )}
      <Block title={t("howToApply")} value={content.application_guidance} />
      <Block title={t("benefits")} value={content.benefits} />
      <Block
        title={t("expectedImprovement")}
        value={content.expected_improvement}
      />
      {precautions && (
        <div className="border-error-200 bg-error-50 text-error-800 dark:border-error-800 dark:bg-error-950 dark:text-error-200 flex items-start gap-2 rounded-xl border p-3">
          <AlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-bold">{t("takeCare")}</p>
            <p className="mt-1 whitespace-pre-line">{precautions}</p>
          </div>
        </div>
      )}
      {treatment.image_urls.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {treatment.image_urls.map((src) => (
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
      <ProductNames
        title={text.main(treatment.fertilizer_title) || t("anyOneOfThese")}
        products={treatment.fertilizer_options}
      />
      {treatment.products_note && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {text.main(treatment.products_note)}
        </p>
      )}
    </div>
  );
}
