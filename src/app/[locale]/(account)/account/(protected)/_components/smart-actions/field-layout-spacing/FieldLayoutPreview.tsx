"use client";
import { useTranslations } from "next-intl";
import { EyeIcon, MapLayersIcon } from "@/icons";
import type {
  FieldLayoutEstimate,
  FieldLayoutOption,
} from "@/types/account/cropTimeline";
import FieldLayoutSchematic from "./FieldLayoutSchematic";

/**
 * What the summary box can say: pick a layout first, fix the values, wait for
 * the server, the preview failed, or the server's summary and estimate.
 */
export type EstimateState =
  "choose" | "invalid" | "updating" | "failed" | "ready";

/** The schematic of the chosen layout and the server's summary and estimate. */
export default function FieldLayoutPreview({
  layout,
  continuous,
  distances,
  state,
  estimate,
  plantsPerSupport,
}: {
  layout: FieldLayoutOption | null;
  continuous: boolean;
  distances: string[];
  state: EstimateState;
  estimate: FieldLayoutEstimate | null;
  plantsPerSupport?: number;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const waiting = {
    choose: t("chooseLayout"),
    invalid: t("fixValues"),
    updating: t("updating"),
    failed: t("previewFailed"),
    ready: null,
  }[state];
  return (
    <section
      aria-labelledby="field-layout-preview"
      className="space-y-3 rounded-2xl border border-gray-200 p-4 dark:border-gray-700"
    >
      <h4
        id="field-layout-preview"
        className="flex items-center gap-2 font-semibold text-gray-950 dark:text-white"
      >
        <EyeIcon
          aria-hidden="true"
          className="text-success-700 dark:text-success-300 size-5"
        />
        {t("previewTitle")}
      </h4>
      {layout && (
        <figure>
          <div className="bg-warning-25 rounded-xl p-3 dark:bg-gray-800">
            <FieldLayoutSchematic
              group={layout.preview_group}
              plantsPerSupport={plantsPerSupport}
              continuous={continuous}
              distances={distances}
              label={estimate?.summary_label ?? layout.summary_label}
            />
          </div>
          <figcaption className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {t("notToScale")}
          </figcaption>
        </figure>
      )}
      <div
        aria-live="polite"
        className="bg-blue-light-50 dark:bg-blue-light-950 flex items-start gap-3 rounded-xl px-4 py-3"
      >
        <MapLayersIcon
          aria-hidden="true"
          className="text-blue-light-700 dark:text-blue-light-300 mt-0.5 size-5 shrink-0"
        />
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-gray-950 dark:text-white">
            {t("summaryTitle")}
          </p>
          {waiting ?? (
            <>
              <p className="text-gray-700 dark:text-gray-200">
                {estimate?.summary_label}
              </p>
              <p className="mt-1 font-semibold text-gray-950 dark:text-white">
                {estimate?.estimate_label}
              </p>
              {estimate?.warning_labels?.map((warning) => (
                <p
                  key={warning}
                  className="text-warning-700 dark:text-warning-300 mt-2 text-sm"
                >
                  {warning}
                </p>
              ))}
              {estimate?.estimate_note && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {estimate.estimate_note}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
