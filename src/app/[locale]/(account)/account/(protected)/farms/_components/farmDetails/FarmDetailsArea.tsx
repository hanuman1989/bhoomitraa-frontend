"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import type {
  FarmDetails,
  FarmDetailsArea as Area,
} from "@/types/account/farm";
import FarmDetailsChip from "./FarmDetailsChip";
import { farmDetailsCard } from "./FarmDetailsSection";

/** Recorded, map and difference areas as the backend labels them, in the preferred unit. */
export default function FarmDetailsArea({
  area,
}: {
  area: FarmDetails["area"];
}) {
  const t = useTranslations("farmDetails.area");
  const id = useId();
  const { recorded, actual, difference, equivalents } = area;
  return (
    <section aria-labelledby={id} className={farmDetailsCard}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={id} className="text-lg font-bold">
          {t("title")}
        </h3>
        {difference && (
          <FarmDetailsChip tone={difference.matches ? "success" : "warning"}>
            {t(difference.matches ? "matches" : "differs")}
          </FarmDetailsChip>
        )}
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        <AreaTile
          label={t("recorded")}
          area={recorded}
          caption={t("recordedCaption")}
        />
        <AreaTile
          label={t("actual")}
          area={actual}
          caption={t(actual ? "actualCaption" : "notCalculated")}
        />
        <AreaTile
          label={t("difference")}
          area={difference}
          caption={
            difference
              ? t("differenceCaption", { percent: difference.percent_label })
              : undefined
          }
        />
      </dl>
      {equivalents.length > 0 && (
        <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
          {t("equivalents", { areas: equivalents.join(" · ") })}
        </p>
      )}
    </section>
  );
}

function AreaTile({
  label,
  area,
  caption,
}: {
  label: string;
  area: Area | null;
  caption?: string;
}) {
  return (
    <div className="bg-success-50/70 min-w-0 rounded-xl p-3 dark:bg-gray-800">
      <dt className="text-sm text-gray-600 dark:text-gray-300">{label}</dt>
      <dd className="mt-1 break-words">
        {area ? (
          <>
            <strong className="text-xl font-bold">{area.value}</strong>{" "}
            <span className="text-sm font-semibold">{area.unit_label}</span>
          </>
        ) : (
          <strong className="text-xl font-bold text-gray-400 dark:text-gray-500">
            —
          </strong>
        )}
        {caption && (
          <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
            {caption}
          </span>
        )}
      </dd>
    </div>
  );
}
