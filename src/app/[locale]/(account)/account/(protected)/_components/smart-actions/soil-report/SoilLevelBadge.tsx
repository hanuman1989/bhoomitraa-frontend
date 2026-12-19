import type { SoilLight } from "@/types/account/soilReport";

/**
 * The only local mapping in the Soil Report: a level's light gives a colour
 * and a shape, so the meaning never depends on colour alone. Red is a full
 * dot, amber a half dot, green an empty ring, and no level a dashed ring.
 */
const tones: Record<SoilLight | "none", { badge: string; mark: string }> = {
  red: {
    badge: "bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300",
    mark: "bg-current",
  },
  amber: {
    badge:
      "bg-warning-50 text-warning-800 dark:bg-warning-950 dark:text-warning-300",
    mark: "border-2 border-current bg-linear-to-r from-current from-50% to-transparent to-50%",
  },
  green: {
    badge:
      "bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300",
    mark: "border-2 border-current",
  },
  none: {
    badge: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
    mark: "border-2 border-dashed border-current",
  },
};

/** A level or state as a pill: its mark and the API's label. */
export default function SoilLevelBadge({
  light,
  label,
}: {
  light: SoilLight | null;
  label: string;
}) {
  const tone = tones[light ?? "none"];
  return (
    <span
      data-light={light ?? "none"}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.badge}`}
    >
      <span
        aria-hidden="true"
        className={`size-2.5 shrink-0 rounded-full ${tone.mark}`}
      />
      {label}
    </span>
  );
}
