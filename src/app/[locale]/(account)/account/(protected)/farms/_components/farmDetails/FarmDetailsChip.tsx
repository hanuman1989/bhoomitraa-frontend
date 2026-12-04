import type { ReactNode } from "react";
import { cn } from "@/utils";

const tones = {
  success:
    "bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300",
  warning:
    "bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300",
  info: "bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-950 dark:text-blue-light-300",
};

/** A small status label: Active, Boundary mapped, Current crop. */
export default function FarmDetailsChip({
  tone,
  children,
}: {
  tone: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}
