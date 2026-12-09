"use client";
import { useId, useState } from "react";
import type { SoilReportProblemsSection } from "@/types/account/cropTimeline";
import SoilReportProblemSection from "./SoilReportProblemSection";

/** Section 4, the soil problems: one collapsible row per problem, all closed at first. */
export default function SoilReportProblems({
  section,
}: {
  section: SoilReportProblemsSection;
}) {
  const idPrefix = useId();
  const [open, setOpen] = useState<number[]>([]);

  function toggle(index: number) {
    setOpen((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index],
    );
  }

  if (section.findings.length === 0) return null;
  return (
    <div className="space-y-3">
      {section.findings.map((finding) => (
        <SoilReportProblemSection
          key={finding.index}
          finding={finding}
          headingId={`${idPrefix}-problem-${finding.index}`}
          open={open.includes(finding.index)}
          onToggle={() => toggle(finding.index)}
        />
      ))}
    </div>
  );
}
