"use client";
import type { SoilReportNutrient } from "@/types/account/cropTimeline";
import { LightDot } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

/** The right side of a row: the crop total, "Not needed", or "Ask expert" in grey. */
function Amount({ nutrient }: { nutrient: SoilReportNutrient }) {
  const text = useReportText();
  if (nutrient.basis === "unavailable" || !nutrient.crop_total_label)
    return (
      <span className="text-gray-500 dark:text-gray-400">
        {text.main(nutrient.unavailable_label)}
      </span>
    );
  return (
    <span
      className={`font-bold text-gray-950 dark:text-white ${nutrient.not_needed ? "text-base" : "text-lg"}`}
    >
      {text.main(nutrient.crop_total_label)}
    </span>
  );
}

/**
 * A. What your crop needs: each nutrient with where the advice comes from
 * (🧪 your soil test, with its light, or 📋 general advice) and the API's
 * total for the crop area.
 */
export default function SoilReportNutrients({
  nutrients,
}: {
  nutrients: SoilReportNutrient[];
}) {
  const text = useReportText();
  if (nutrients.length === 0) return null;
  return (
    <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-900">
      {nutrients.map((nutrient) => (
        <li
          key={nutrient.nutrient}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3"
        >
          <div className="min-w-0 flex-1 basis-40">
            <p className="font-bold text-gray-950 dark:text-white">
              {text.main(nutrient.name)}
            </p>
            {nutrient.basis_label && (
              <p className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300">
                <span aria-hidden="true">
                  {nutrient.basis === "soil_test" ? "🧪" : "📋"}
                </span>
                {nutrient.light && <LightDot light={nutrient.light} />}
                {text.main(nutrient.basis_label)}
              </p>
            )}
          </div>
          <div className="text-end">
            <Amount nutrient={nutrient} />
          </div>
        </li>
      ))}
    </ul>
  );
}
