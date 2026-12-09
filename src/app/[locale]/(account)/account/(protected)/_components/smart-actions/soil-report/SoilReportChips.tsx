"use client";
import type { ReactNode } from "react";
import type {
  SoilReportEvidence,
  SoilReportFinding,
  SoilReportLight,
  SoilReportSummary,
} from "@/types/account/cropTimeline";
import { useReportText } from "./soilReportText";

const tones = {
  gray: "border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300",
  success:
    "border-success-200 bg-success-50 text-success-800 dark:border-success-800 dark:bg-success-950 dark:text-success-200",
  warning:
    "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200",
  orange:
    "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-200",
  error:
    "border-error-200 bg-error-50 text-error-700 dark:border-error-800 dark:bg-error-950 dark:text-error-300",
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
  reported: "warning",
  suspected: "info",
  requires_confirmation: "orange",
};

const lightTones: Record<SoilReportLight, string> = {
  red: "bg-error-500",
  yellow: "bg-warning-400",
  green: "bg-success-500",
  grey: "bg-gray-400 dark:bg-gray-500",
};

/** A status colour; the word beside it says the status. */
export function LightDot({ light }: { light: SoilReportLight }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-3 shrink-0 rounded-full ${lightTones[light] ?? lightTones.grey}`}
    />
  );
}

const priorityTones: Record<SoilReportFinding["priority"], ReportChipTone> = {
  critical: "error",
  high: "orange",
  medium: "warning",
  low: "gray",
};

/** Reported by you / Possible / Confirmed by soil test / Needs confirmation. */
export function EvidenceChip({
  finding,
}: {
  finding: Pick<SoilReportFinding, "evidence" | "evidence_label">;
}) {
  const text = useReportText();
  return (
    <ReportChip tone={evidenceTones[finding.evidence] ?? "gray"}>
      {text.main(finding.evidence_label)}
    </ReportChip>
  );
}

export function PriorityChip({
  finding,
}: {
  finding: Pick<SoilReportFinding, "priority" | "priority_label">;
}) {
  const text = useReportText();
  return (
    <ReportChip tone={priorityTones[finding.priority] ?? "gray"}>
      {text.main(finding.priority_label)}
    </ReportChip>
  );
}

/** "2 problems found", "No problems found" or "No report yet". */
export function SummaryCountChip({ summary }: { summary: SoilReportSummary }) {
  const text = useReportText();
  const tone =
    summary.status !== "ready"
      ? "gray"
      : summary.findings_count
        ? "warning"
        : "success";
  return (
    <ReportChip tone={tone}>{text.main(summary.summary_label)}</ReportChip>
  );
}
