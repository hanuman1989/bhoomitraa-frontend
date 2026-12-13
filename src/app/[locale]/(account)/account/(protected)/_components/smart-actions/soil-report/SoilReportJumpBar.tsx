"use client";
import { useTranslations } from "next-intl";
import { sectionHeadingId, showHeading } from "./SoilReportSection";

/** The four report sections, in screen order. */
export const reportSections = [
  "soil",
  "problems",
  "fertilizer",
  "next",
] as const;
export type ReportSectionKey = (typeof reportSections)[number];

const marks = ["①", "②", "③", "④"];

/**
 * ① Your soil · ② Problems & treatment · ③ Fertilizer · ④ What next. It sticks
 * to the top of the report while it scrolls and moves to a section.
 */
export default function SoilReportJumpBar({
  sectionId,
}: {
  sectionId: (key: ReportSectionKey) => string;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  return (
    <nav
      aria-label={t("jumpLabel")}
      className="sticky top-0 z-9 -mx-5 border-b border-gray-200 bg-white/95 px-5 py-2 backdrop-blur dark:border-gray-700 dark:bg-gray-900/95"
    >
      <ul className="no-scrollbar flex gap-2 overflow-x-auto">
        {reportSections.map((key, index) => (
          <li key={key} className="shrink-0">
            <button
              type="button"
              onClick={() => showHeading(sectionHeadingId(sectionId(key)))}
              className="border-success-600 text-success-800 hover:bg-success-50 focus-visible:outline-success-600 dark:border-success-500 dark:text-success-200 dark:hover:bg-success-950 min-h-12 rounded-full border px-3 text-sm font-semibold focus-visible:outline-2"
            >
              {marks[index]} {t(`sections.${key}.jump`)}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
