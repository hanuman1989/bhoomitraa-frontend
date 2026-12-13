"use client";
import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@/icons";
import type {
  SoilReportProductItem,
  SoilReportText,
} from "@/types/account/cropTimeline";
import { CropImage } from "../../../crops/_components/CropUi";
import { ReportChip } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

type Item = SoilReportProductItem & {
  also_gives_label?: SoilReportText | null;
};

/**
 * One group of fertilizers, any one of which may be used: its label ("— use
 * any one" with more than one), then each product with its picture, what
 * else it gives and "Amount: ask expert". Every product is in the response,
 * best first: the first `visibleCount` show, and `moreLabel` ("See 2 more
 * options") shows the rest in place, then reads Show less. Without
 * `visibleCount` (older responses) every product shows. `footer` follows the
 * items, e.g. a treatment's alert.
 */
export default function SoilReportProductGroup({
  label,
  items,
  visibleCount,
  moreLabel,
  footer,
}: {
  label: SoilReportText;
  items: Item[];
  visibleCount?: number;
  moreLabel?: SoilReportText | null;
  footer?: ReactNode;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const listId = useId();
  const [expanded, setExpanded] = useState(false);
  const folds = Boolean(moreLabel) && visibleCount !== undefined;
  const shown = folds && !expanded ? items.slice(0, visibleCount) : items;
  const title = text.main(label);
  return (
    <section className="space-y-2 rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900">
      <h5 className="font-bold text-gray-950 dark:text-white">
        {items.length > 1 ? t("useAnyOne", { label: title }) : title}
      </h5>
      <ul id={listId} className="space-y-2">
        {shown.map((item) => (
          <li
            key={item.fertilizer_id}
            className="flex flex-wrap items-center gap-3 rounded-xl bg-gray-50 p-2 dark:bg-gray-800"
          >
            <CropImage
              src={item.image_url}
              name={text.main(item.name)}
              className="size-12"
            />
            <div className="min-w-0 flex-1 basis-32">
              <p className="text-base font-bold text-gray-950 dark:text-white">
                {text.main(item.name)}
              </p>
              {item.also_gives_label && (
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {text.main(item.also_gives_label)}
                </p>
              )}
            </div>
            <ReportChip tone="warning">
              {text.main(item.amount_label)}
            </ReportChip>
          </li>
        ))}
      </ul>
      {folds && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((open) => !open)}
          className="text-success-700 hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-300 dark:hover:bg-success-950 inline-flex min-h-12 items-center gap-2 rounded-lg px-2 font-semibold focus-visible:outline-2"
        >
          {expanded ? t("showLess") : text.main(moreLabel)}
          <ChevronDownIcon
            aria-hidden="true"
            className={`size-4 transition ${expanded ? "rotate-180" : ""}`}
          />
        </button>
      )}
      {footer}
    </section>
  );
}
