import { useId, type ReactNode } from "react";
import { PlusIcon } from "@/icons";
import { cropButton } from "../../../crops/_components/CropUi";

/** One report section: its heading and content. */
export default function ReportSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <h3
        id={headingId}
        className="text-base font-bold text-gray-950 dark:text-white"
      >
        {title}
      </h3>
      {children}
    </section>
  );
}

/** A section with nothing to show yet, with an optional button to add it. */
export function ReportEmpty({
  children,
  actionLabel,
  onAction,
}: {
  children: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-gray-300 p-4 text-center text-sm text-gray-600 dark:border-gray-600 dark:text-gray-300">
      <p>{children}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`${cropButton} mt-3`}
        >
          <PlusIcon aria-hidden="true" className="size-4" />
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/** The smart actions the report can open (each only when the activity has it). */
export type SoilReportOpeners = Partial<
  Record<"soil_assessment" | "soil_test", () => void>
>;
