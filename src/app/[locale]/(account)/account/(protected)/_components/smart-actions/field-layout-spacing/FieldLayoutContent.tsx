"use client";
import { useTranslations } from "next-intl";
import { AlertIcon, ClipboardListIcon, InfoIcon } from "@/icons";
import type {
  FieldLayoutEstimate,
  FieldLayoutSmartAction,
} from "@/types/account/cropTimeline";
import { CropNotice } from "../../../crops/_components/CropUi";
import FieldLayoutConfigForm from "./FieldLayoutConfigForm";
import FieldLayoutGrid from "./FieldLayoutGrid";
import FieldLayoutMethodBar from "./FieldLayoutMethodBar";
import FieldLayoutMethodRequired from "./FieldLayoutMethodRequired";
import FieldLayoutPreview, { type EstimateState } from "./FieldLayoutPreview";
import {
  formValues,
  gridLayouts,
  isContinuous,
  previewDistances,
  valueProblems,
  visibleFields,
  type LayoutValues,
} from "./fieldLayoutForm";

/**
 * Picks the screen from the payload: the sowing method comes first, then the
 * planner (method bar, layout cards, values, preview and notes). The form
 * itself lives with the caller.
 */
export default function FieldLayoutContent({
  data,
  layoutId,
  values,
  notes,
  estimate,
  estimateState,
  serverErrors,
  busy,
  onChoose,
  onMore,
  onValue,
  onReset,
  onNotes,
  onSowingMethod,
  onClose,
}: {
  data: FieldLayoutSmartAction;
  layoutId: number | null;
  values: LayoutValues;
  notes: string;
  estimate: FieldLayoutEstimate | null;
  estimateState: EstimateState;
  serverErrors: Record<string, string>;
  busy: boolean;
  onChoose: (layoutId: number) => void;
  onMore: () => void;
  onValue: (key: string, value: string) => void;
  onReset: () => void;
  onNotes: (notes: string) => void;
  /** Opens Sowing / Planting Method; missing when this crop has no such action. */
  onSowingMethod?: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const readOnly = !data.permissions.can_edit;
  const plan = data.plan;

  if (data.requires_sowing_method || !data.sowing_method)
    return readOnly ? (
      <CropNotice>{t("noPlan")}</CropNotice>
    ) : (
      <FieldLayoutMethodRequired
        onSowingMethod={onSowingMethod}
        onClose={onClose}
      />
    );

  const layout = data.layouts.find((item) => item.id === layoutId) ?? null;
  const cards = gridLayouts(data.layouts, layout);
  const hasMore = data.layouts.some(
    (item) => !cards.some((card) => card.id === item.id),
  );
  const fields = layout ? visibleFields(layout.fields, values) : [];

  return (
    <div className="space-y-4">
      <FieldLayoutMethodBar
        method={data.sowing_method}
        onChange={readOnly ? undefined : onSowingMethod}
      />
      {plan?.is_stale && (
        <p
          role="status"
          className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 flex items-start gap-2 rounded-xl border p-3 text-sm"
        >
          <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t("reviewNeeded", { reasons: plan.stale_reasons.join(", ") })}
        </p>
      )}
      {plan?.template_changed && (
        <p className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300">
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t("templateChanged")}
        </p>
      )}

      {cards.length === 0 ? (
        <CropNotice>{data.empty_reason ?? t("noPlan")}</CropNotice>
      ) : (
        <>
          <div>
            <h3
              id="field-layout-question"
              className="text-xl font-bold text-gray-950 dark:text-white"
            >
              {t("question")}
            </h3>
            <p className="text-base text-gray-500 dark:text-gray-400">
              {t("questionOther")}
            </p>
          </div>
          <FieldLayoutGrid
            cards={cards}
            choice={layoutId}
            labelledBy="field-layout-question"
            disabled={readOnly || busy}
            onChoose={onChoose}
            onMore={hasMore && !readOnly ? onMore : undefined}
          />
          {readOnly && !plan && <CropNotice>{t("noPlan")}</CropNotice>}
          <div className="grid gap-4 lg:grid-cols-2">
            <FieldLayoutConfigForm
              layout={layout}
              fields={fields}
              values={values}
              recommended={
                layout ? formValues(layout.fields, layout.configuration) : {}
              }
              problems={layout ? valueProblems(layout.fields, values) : {}}
              serverErrors={serverErrors}
              disabled={readOnly || busy}
              onChange={onValue}
              onReset={onReset}
            />
            <FieldLayoutPreview
              plantsPerSupport={Number(values.plants_per_support || 2)}
              layout={layout}
              continuous={layout ? isContinuous(layout, values) : false}
              distances={layout ? previewDistances(layout.fields, values) : []}
              state={estimateState}
              estimate={estimate}
            />
          </div>
          <details
            open={Boolean(plan?.notes) || undefined}
            className="rounded-2xl border border-gray-200 dark:border-gray-700"
          >
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 py-2 font-semibold text-gray-950 dark:text-white">
              <ClipboardListIcon
                aria-hidden="true"
                className="size-5 text-gray-500"
              />
              {t("notes")}
            </summary>
            <div className="px-4 pb-4">
              <textarea
                value={notes}
                maxLength={data.notes_max_length}
                rows={3}
                disabled={readOnly || busy}
                aria-label={t("notes")}
                placeholder={t("notesPlaceholder")}
                onChange={(event) => onNotes(event.target.value)}
                className="shadow-theme-xs focus:border-success-500 focus:ring-success-500/15 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:ring-3 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
              />
            </div>
          </details>
        </>
      )}
    </div>
  );
}
