"use client";
import type { ReactNode } from "react";
import { CalenderIcon } from "@/icons";
import type {
  SoilReportEvidence,
  SoilReportFertilizer,
  SoilReportLight,
  SoilReportText,
} from "@/types/account/cropTimeline";
import { CropImage } from "../../../crops/_components/CropUi";
import { useReportText } from "./soilReportText";

const tones = {
  gray: "border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300",
  success:
    "border-success-200 bg-success-50 text-success-800 dark:border-success-800 dark:bg-success-950 dark:text-success-200",
  warning:
    "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200",
  info: "border-blue-light-200 bg-blue-light-50 text-blue-light-800 dark:border-blue-light-800 dark:bg-blue-light-950 dark:text-blue-light-200",
} as const;

export type ReportChipTone = keyof typeof tones;

/** A small label; the text always says the status, the colour only helps. */
export function ReportChip({
  tone = "gray",
  children,
}: {
  tone?: ReportChipTone;
  children: ReactNode;
}) {
  return (
    <span
      className={`text-theme-xs inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

const evidenceTones: Record<SoilReportEvidence, ReportChipTone> = {
  lab_supported: "success",
  reported: "info",
  suspected: "warning",
};

/** You told us / Possible / Confirmed by soil test, as the API words it. */
export function EvidenceChip({
  evidence,
  label,
}: {
  evidence: SoilReportEvidence;
  label: SoilReportText;
}) {
  const text = useReportText();
  return (
    <ReportChip tone={evidenceTones[evidence] ?? "gray"}>
      {text.main(label)}
    </ReportChip>
  );
}

const lightTones: Record<SoilReportLight, string> = {
  red: "bg-error-500",
  yellow: "bg-warning-400",
  green: "bg-success-500",
  grey: "bg-gray-400 dark:bg-gray-500",
};

/** A status colour (grey when there is none); the word beside it says the status. */
export function LightDot({ light }: { light: SoilReportLight | null }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-3 shrink-0 rounded-full ${lightTones[light ?? "grey"] ?? lightTones.grey}`}
    />
  );
}

/** When to do a treatment: "Now", "5 days before sowing". */
export function TimingChip({ label }: { label: SoilReportText | null }) {
  const text = useReportText();
  if (!label) return null;
  return (
    <ReportChip tone="success">
      <CalenderIcon aria-hidden="true" className="size-3.5" />
      {text.main(label)}
    </ReportChip>
  );
}

/** The yellow "ask an expert" box of a treatment or the fertilizer section. */
export function ExpertAlert({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="border-warning-300 bg-warning-50 text-warning-900 dark:border-warning-700 dark:bg-warning-950 dark:text-warning-100 flex items-start gap-2 rounded-xl border p-3">
      <span aria-hidden="true" className="text-xl leading-none">
        👨‍🌾
      </span>
      <div className="min-w-0 space-y-1">
        {title && <p className="font-bold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

/** The red Take care box; line breaks kept. */
export function TakeCareBox({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="border-error-200 bg-error-50 text-error-800 dark:border-error-800 dark:bg-error-950 dark:text-error-200 rounded-xl border p-3">
      <p className="font-bold">
        <span aria-hidden="true">⚠ </span>
        {title}
      </p>
      <div className="mt-1 whitespace-pre-line">{children}</div>
    </div>
  );
}

/** Fertilizer chips (picture + name): any one of them may be used. */
export function FertilizerChips({
  title,
  items,
}: {
  title: string;
  items: SoilReportFertilizer[];
}) {
  const text = useReportText();
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
        {title}
      </p>
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li
            key={item.fertilizer_id}
            className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white py-1 ps-1 pe-3 dark:border-gray-700 dark:bg-gray-900"
          >
            <CropImage
              src={item.image_url}
              name={text.main(item.name)}
              className="size-9"
            />
            <span className="text-sm font-semibold text-gray-900 dark:text-white">
              {text.main(item.name)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
