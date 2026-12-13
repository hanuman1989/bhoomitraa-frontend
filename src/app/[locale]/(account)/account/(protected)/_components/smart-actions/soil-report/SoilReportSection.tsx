"use client";
import type { ReactNode } from "react";

/** The id of a section's heading, which the jump bar moves to. */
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
 * One numbered report section (① … ④). It leaves room above its heading for
 * the sticky jump bar.
 */
export default function SoilReportSection({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={sectionHeadingId(id)}
      className="space-y-3 border-t border-gray-200 pt-5 dark:border-gray-700"
    >
      <h3
        id={sectionHeadingId(id)}
        tabIndex={-1}
        className="flex scroll-mt-20 items-center gap-3 text-lg font-bold text-gray-950 focus:outline-none dark:text-white"
      >
        <span className="bg-success-700 flex size-8 shrink-0 items-center justify-center rounded-full text-sm text-white">
          {number}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}
