"use client";
import type { ReactNode } from "react";
import type { SoilReportText } from "@/types/account/cropTimeline";
import { useReportText } from "./soilReportText";

/** The id of a section's heading, which the summary moves to. */
export const sectionHeadingId = (id: string) => `${id}-title`;

/** Moves to a heading (it takes focus), smoothly unless reduced motion is asked for. */
export function showHeading(id: string) {
  const heading = document.getElementById(id);
  if (!heading) return;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({
    block: "start",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
}

/**
 * One numbered report section: its number and title, then the API's empty
 * state when it has nothing to show (an empty section is never hidden), then
 * its content.
 */
export default function SoilReportSection({
  id,
  number,
  title,
  emptyState,
  children,
}: {
  id: string;
  number: number;
  title: SoilReportText;
  emptyState?: SoilReportText | null;
  children?: ReactNode;
}) {
  const text = useReportText();
  return (
    <section
      id={id}
      aria-labelledby={sectionHeadingId(id)}
      className="scroll-mt-4 space-y-3 border-t border-gray-200 pt-5 dark:border-gray-700"
    >
      <h3
        id={sectionHeadingId(id)}
        tabIndex={-1}
        className="flex items-center gap-3 text-lg font-bold text-gray-950 focus:outline-none dark:text-white"
      >
        <span className="bg-success-700 flex size-8 shrink-0 items-center justify-center rounded-full text-sm text-white">
          {number}
        </span>
        {text.main(title)}
      </h3>
      {emptyState && (
        <p className="rounded-2xl border border-dashed border-gray-300 p-4 text-gray-700 dark:border-gray-600 dark:text-gray-200">
          {text.main(emptyState)}
        </p>
      )}
      {children}
    </section>
  );
}
