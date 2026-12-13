"use client";
import { useTranslations } from "next-intl";
import type {
  SoilReportLabTile,
  SoilReportSoil,
} from "@/types/account/cropTimeline";
import { LightDot } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

const card =
  "rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900";

/** One lab value: its name, the light with its level ("Ask expert" when it cannot be rated), the value. */
function LabTile({ tile }: { tile: SoilReportLabTile }) {
  const text = useReportText();
  return (
    <li className={card}>
      <p className="text-sm text-gray-600 dark:text-gray-300">
        {text.main(tile.label)}
      </p>
      <p className="mt-1 flex items-center gap-2 text-lg font-bold text-gray-950 dark:text-white">
        <LightDot light={tile.light} />
        {text.main(tile.level)}
      </p>
      {tile.value_label && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {text.main(tile.value_label)}
        </p>
      )}
    </li>
  );
}

/**
 * ① Your soil: the soil test tiles, the farmer's answers and, without a
 * usable soil test, the tip. A lab value's reason is only in Technical details.
 */
export default function SoilReportYourSoil({ soil }: { soil: SoilReportSoil }) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  return (
    <div className="space-y-4">
      {soil.lab.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-bold text-gray-950 dark:text-white">
            <span aria-hidden="true">🧪 </span>
            {t("fromSoilTest")}
          </h4>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {soil.lab.map((tile) => (
              <LabTile key={tile.parameter_code} tile={tile} />
            ))}
          </ul>
        </div>
      )}
      {soil.answers.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-bold text-gray-950 dark:text-white">
            <span aria-hidden="true">📝 </span>
            {t("whatYouTold")}
          </h4>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {soil.answers.map((answer) => (
              <li key={answer.category} className={card}>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {text.main(answer.label)}
                </p>
                <p className="mt-1 font-bold text-gray-950 dark:text-white">
                  {text.main(answer.value)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {soil.tip && (
        <p className="border-blue-light-200 bg-blue-light-50 text-blue-light-900 dark:border-blue-light-800 dark:bg-blue-light-950 dark:text-blue-light-100 rounded-2xl border p-3">
          <span aria-hidden="true">💡 </span>
          {text.main(soil.tip)}
        </p>
      )}
    </div>
  );
}
