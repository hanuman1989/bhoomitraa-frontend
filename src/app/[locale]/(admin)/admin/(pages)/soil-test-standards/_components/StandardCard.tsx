import type { ReactNode } from "react";
import ComponentCard from "@/components/admin/common/ComponentCard";

/** A numbered form card, as in the approved prototype. */
export default function StandardCard({
  number,
  title,
  help,
  children,
}: {
  number: number;
  title: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <ComponentCard
      title={
        <span className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400 flex size-7 shrink-0 items-center justify-center rounded-lg text-sm font-semibold"
          >
            {number}
          </span>
          {title}
        </span>
      }
      desc={help}
      className="shadow-theme-xs rounded-xl"
    >
      {children}
    </ComponentCard>
  );
}
