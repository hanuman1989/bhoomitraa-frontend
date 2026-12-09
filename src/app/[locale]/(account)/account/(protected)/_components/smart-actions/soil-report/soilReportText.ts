"use client";
import { useTranslations } from "next-intl";
import type {
  SoilReportContentText,
  SoilReportText,
} from "@/types/account/cropTimeline";

type Text = SoilReportText | SoilReportContentText | null | undefined;

/**
 * Soil Report texts arrive in English and Hindi. The interface messages name
 * the one to show first (`textLanguage`: "en" or "hi"), so the report follows
 * the app language like the rest of the timeline. `main` gives that text
 * (English when it is missing); `other` gives the other language for names
 * shown in both, or "" when it would repeat `main`. `hindi` says which one
 * `main` is, e.g. for the voice that reads it aloud.
 */
export function useReportText() {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const hindi = t("textLanguage") === "hi";
  function main(text: Text): string {
    if (!text) return "";
    return (hindi ? text.hi : text.en) ?? text.en ?? text.hi ?? "";
  }
  function other(text: Text): string {
    const value = (hindi ? text?.en : text?.hi) ?? "";
    return value === main(text) ? "" : value;
  }
  return { main, other, hindi };
}
