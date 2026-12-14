import { useLocale } from "next-intl";
import type {
  SoilTestLight,
  SoilTestStandardRange,
} from "@/types/admin/soilTestStandard";

/** Dot colour per light; shared by the list, number line and summary. */
export const LIGHT_DOT: Record<SoilTestLight, string> = {
  red: "bg-error-500",
  amber: "bg-warning-500",
  green: "bg-success-500",
  grey: "bg-gray-400 dark:bg-gray-500",
};

/** Small coloured dots with the level names, in saved order. */
export default function StandardLevels({
  ranges,
}: {
  ranges: SoilTestStandardRange[];
}) {
  const locale = useLocale();
  if (!ranges.length) return <span aria-hidden="true">—</span>;
  return (
    <ul className="flex min-w-48 flex-wrap gap-x-3 gap-y-1 text-xs">
      {ranges.map((range) => (
        <li key={range.id} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`size-2.5 shrink-0 rounded-full ${LIGHT_DOT[range.light]}`}
          />
          {range.status_name[locale] ?? range.status_name.en}
        </li>
      ))}
    </ul>
  );
}
