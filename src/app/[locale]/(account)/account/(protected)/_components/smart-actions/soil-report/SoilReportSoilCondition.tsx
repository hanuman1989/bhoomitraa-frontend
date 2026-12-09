"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type {
  SoilReportLabCard,
  SoilReportSoilConditionSection,
  SoilReportText,
} from "@/types/account/cropTimeline";
import { CropNotice } from "../../../crops/_components/CropUi";
import SoilAssessmentImage from "../soil-assessment/SoilAssessmentImage";
import { LightDot } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

/** The saved answers the report was built from, in the Review row style. */
function Answers({
  answers,
}: {
  answers: SoilReportSoilConditionSection["answers"];
}) {
  const text = useReportText();
  return (
    <ul className="space-y-2">
      {answers.map((answer) => (
        <li
          key={answer.category}
          className="flex items-center gap-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700"
        >
          <SoilAssessmentImage
            imageKey={answer.image_key ?? answer.category}
            imageUrl={answer.image_url}
            className="size-12"
          />
          <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2 sm:gap-4">
            <div className="min-w-0">
              <p className="font-semibold text-gray-950 dark:text-white">
                {text.main(answer.label)}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {text.other(answer.label)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-950 dark:text-white">
                {text.main(answer.value)}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {text.other(answer.value)}
              </p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * One lab parameter as the API rated it: the light and status word with the
 * value, or Waiting for your confirmation, Cannot be compared (with the
 * reason) or Not tested. One parameter never hides another.
 */
function LabTile({ card }: { card: SoilReportLabCard }) {
  const text = useReportText();
  return (
    <li className="space-y-1 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
      <p className="font-semibold text-gray-950 dark:text-white">
        {text.main(card.label)}
      </p>
      <p className="flex items-center gap-2">
        <LightDot light={card.light} />
        <span className="font-bold text-gray-950 dark:text-white">
          {text.main(card.status_label)}
        </span>
      </p>
      {card.value_label && (
        <p className="text-sm text-gray-700 dark:text-gray-200">
          {text.main(card.value_label)}
        </p>
      )}
      {card.reason_label && (
        <p className="text-warning-800 dark:text-warning-200 text-sm">
          {text.main(card.reason_label)}
        </p>
      )}
    </li>
  );
}

/** A part's heading, then its content or the API's empty text. */
function Part({
  title,
  empty,
  children,
}: {
  title: string;
  empty: SoilReportText | null;
  children: ReactNode;
}) {
  const text = useReportText();
  return (
    <div className="space-y-2">
      <h4 className="font-bold text-gray-950 dark:text-white">{title}</h4>
      {empty ? (
        <p className="text-gray-700 dark:text-gray-200">{text.main(empty)}</p>
      ) : (
        children
      )}
    </div>
  );
}

/**
 * Section 3, the soil condition: the six assessment answers (or Not done) and
 * one tile per lab parameter (or not tested).
 */
export default function SoilReportSoilCondition({
  section,
  missingNotice,
}: {
  section: SoilReportSoilConditionSection;
  /** The questions answered "Don't Know" or skipped. */
  missingNotice: SoilReportText | null;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  return (
    <div className="space-y-4">
      <Part title={t("answersTitle")} empty={section.answers_empty_state}>
        <Answers answers={section.answers} />
        {missingNotice && (
          <CropNotice warning>{text.main(missingNotice)}</CropNotice>
        )}
      </Part>
      <Part title={t("labTitle")} empty={section.lab_empty_state}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {section.lab.map((card) => (
            <LabTile key={card.parameter_code} card={card} />
          ))}
        </ul>
      </Part>
    </div>
  );
}
