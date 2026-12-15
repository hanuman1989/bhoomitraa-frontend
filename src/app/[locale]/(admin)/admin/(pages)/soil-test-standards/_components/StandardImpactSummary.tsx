"use client";

import { useTranslations } from "next-intl";
import { getSoilTestStandardImpact } from "@/actions/admin/soilTestStandards";
import type { StandardImpact } from "@/types/admin/soilTestStandard";

/** The impact call as a dialog shows it: still loading, failed, or loaded. */
export type ImpactState =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; impact: StandardImpact };

/** Reads the impact; any failure becomes "failed", which still allows the action. */
export async function loadImpact(id: number): Promise<ImpactState> {
  try {
    const result = await getSoilTestStandardImpact(id);
    return result.success && result.data
      ? { status: "ready", impact: result.data }
      : { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}

/** At most this many recommendations are named; the rest become "+n more". */
const SHOWN = 5;

/** Which fertilizer recommendations a change to the standard affects. */
export default function StandardImpactSummary({
  state,
}: {
  state: ImpactState;
}) {
  const t = useTranslations("soilTestStandards");
  const box =
    "rounded-lg bg-gray-50 p-3 text-sm leading-6 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
  if (state.status === "loading")
    return (
      <p role="status" className={box}>
        {t("impact.loading")}
      </p>
    );
  if (state.status === "failed")
    return (
      <p
        role="alert"
        className="bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-300 rounded-lg p-3 text-sm"
      >
        {t("impact.failed")}
      </p>
    );
  const { impact } = state;
  if (impact.recommendations === 0)
    return <p className={box}>{t("impact.none")}</p>;
  const shown = impact.items.slice(0, SHOWN);
  // The API lists at most 20 items but counts all of them.
  const more = impact.recommendations - shown.length;
  return (
    <div className={box}>
      <p>
        {t("impact.summary", {
          count: impact.recommendations,
          active: impact.active_recommendations,
        })}
      </p>
      <ul className="mt-1 list-disc ps-5">
        {shown.map((item) => (
          <li key={item.id}>
            {t("impact.item", {
              crop: item.crop ?? t("impact.unknownCrop", { id: item.id }),
              nutrients: item.nutrients.join(", "),
            })}
          </li>
        ))}
      </ul>
      {more > 0 && <p className="mt-1">{t("impact.more", { count: more })}</p>}
    </div>
  );
}
