"use client";
import { useTranslations } from "next-intl";
import type { SoilReportText } from "@/types/account/cropTimeline";

type Text = SoilReportText | null | undefined;

/**
 * Soil Report texts arrive in English and Hindi. The interface messages name
 * the one to show (`textLanguage`: "en" or "hi"), so the report follows the
 * app language like the rest of the timeline. `main` gives that text, or
 * English when it is missing. `hindi` says which one `main` is, e.g. for the
 * voice that reads it aloud.
 */
export function useReportText() {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const hindi = t("textLanguage") === "hi";
  function main(text: Text): string {
    if (!text) return "";
    return (hindi ? text.hi : text.en) || text.en || text.hi || "";
  }
  return { main, hindi };
}
