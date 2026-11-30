import type { SoilTestParameter } from "@/types/account/cropTimeline";
import CategoryIcon from "../../../crop-timeline/_components/CategoryIcon";

/**
 * A parameter's badge from the registry: its letter (N, P, K…) in a ring, or
 * its icon (pH, EC, Organic Carbon). Decorative: the label is always beside it.
 */
export default function SoilTestParameterIcon({
  parameter,
  className = "size-9",
}: {
  parameter: Pick<SoilTestParameter, "icon" | "symbol"> | undefined;
  className?: string;
}) {
  if (parameter?.symbol)
    return (
      <span
        aria-hidden="true"
        className={`border-success-600 text-success-700 dark:border-success-400 dark:text-success-300 flex shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${className}`}
      >
        {parameter.symbol}
      </span>
    );
  return (
    <span
      aria-hidden="true"
      className={`text-success-700 dark:text-success-300 flex shrink-0 items-center justify-center ${className}`}
    >
      <CategoryIcon icon={parameter?.icon} className="size-6" />
    </span>
  );
}
