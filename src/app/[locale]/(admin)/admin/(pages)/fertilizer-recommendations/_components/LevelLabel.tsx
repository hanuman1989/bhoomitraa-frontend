import type { RecommendationLevelOption } from "@/types/admin/fertilizerRecommendation";
import { lightDot } from "./recommendationForm";

/** A soil test level: its light dot, label and range, as the API gives them. */
export default function LevelLabel({
  level,
}: {
  level: Pick<RecommendationLevelOption, "label" | "light" | "range_label">;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span
        aria-hidden="true"
        className={`size-2.5 shrink-0 rounded-full ${lightDot(level.light)}`}
      />
      <span className="font-medium text-gray-800 dark:text-gray-200">
        {level.label}
      </span>
      <span className="text-gray-500 dark:text-gray-400">
        {level.range_label}
      </span>
    </span>
  );
}
