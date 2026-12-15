"use client";

import { useTranslations } from "next-intl";
import type { StaleRow } from "@/types/admin/fertilizerRecommendation";

/** Saved rows the backend marks stale. They are never sent, so saving removes them. */
export default function StaleRowsNotice({ rows }: { rows: StaleRow[] }) {
  const t = useTranslations("fertilizerRecommendations");
  if (!rows.length) return null;
  return (
    <div
      role="note"
      className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300 mt-4 rounded-lg border p-3 text-xs leading-5"
    >
      <p className="font-semibold">{t("nutrients.staleTitle")}</p>
      <ul className="mt-2 space-y-2">
        {rows.map((row) => (
          <li key={row.id}>
            <p className="font-medium">
              {t("nutrients.staleRow", {
                level: row.soil_status,
                quantity: row.recommended_quantity,
                unit: row.unit_label,
                area: row.area_unit_label,
              })}
            </p>
            <p>{row.stale_message}</p>
            <p className="italic">{t("nutrients.staleRemoved")}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
