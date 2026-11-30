"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CheckLineIcon } from "@/icons";
import CropConfirmDialog from "../../../../crops/_components/CropConfirmDialog";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../../crops/_components/CropUi";
import FieldLayoutContent from "../../../../_components/smart-actions/field-layout-spacing/FieldLayoutContent";
import FieldLayoutSkeleton from "../../../../_components/smart-actions/field-layout-spacing/FieldLayoutSkeleton";
import SmartActionShell from "../SmartActionShell";
import type { SmartActionDialogProps } from "../smartActionDialogs";
import FieldLayoutMoreDialog from "./FieldLayoutMoreDialog";
import { useFieldLayout } from "./useFieldLayout";

/** Footer buttons share a phone row equally and size to their label from `sm`. */
const footerButton = "min-h-11 flex-1 sm:flex-none";

/**
 * Field Layout & Spacing from a timeline activity. Loading, previews and saving
 * live in useFieldLayout; this file lays out the dialog, its footer, More
 * Layouts and the confirmations. The dialog stays open after a save. "Sowing /
 * Planting Method" and "Change" open that action through the timeline, which
 * brings the farmer back here after the method is saved.
 */
export default function FieldLayoutSmartActionDialog({
  action,
  activity,
  timeline,
  onClose,
  onSaved,
  onOpenAction,
}: SmartActionDialogProps) {
  const t = useTranslations("farmerCropTimeline");
  const tf = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const planner = useFieldLayout(activity.id, onSaved);
  const { data, form, saving, problem } = planner;
  const [moreOpen, setMoreOpen] = useState(false);
  // Where the farmer goes once they confirm leaving unsaved changes: closing, or Sowing Method.
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const [switchTo, setSwitchTo] = useState<number | null>(null);
  const canEdit = data?.permissions.can_edit ?? false;
  const sowingActivityId = data?.sowing_method_activity_id ?? null;

  function leave(next: () => void) {
    if (saving) return;
    if (canEdit && planner.changed) setLeaving(() => next);
    else next();
  }

  /** A card or a More Layouts row. Edited values are only dropped after a confirmation. */
  function choose(layoutId: number) {
    if (planner.edited && layoutId !== form.layoutId) setSwitchTo(layoutId);
    else planner.choose(layoutId);
  }

  return (
    <SmartActionShell
      action={action}
      activity={activity}
      crop={timeline.crop}
      size="xl"
      busy={saving}
      onClose={() => leave(onClose)}
      footer={
        data &&
        !data.requires_sowing_method && (
          <>
            {/* Next to the buttons, so a failed save is always in view. */}
            {problem && (
              <div className="w-full">
                <CropNotice error>
                  {problem.message}{" "}
                  {problem.reload ? (
                    <button
                      type="button"
                      className="font-semibold underline"
                      onClick={planner.reload}
                    >
                      {tf("reload")}
                    </button>
                  ) : (
                    <span className="font-semibold">{tf("tryAgain")}</span>
                  )}
                </CropNotice>
              </div>
            )}
            <div className="flex w-full items-center justify-between gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => leave(onClose)}
                className={`${cropButton} ${footerButton}`}
              >
                {t("close")}
              </button>
              {canEdit && data.layouts.length > 0 && (
                <button
                  type="button"
                  disabled={saving || !planner.canSave}
                  onClick={() => void planner.save()}
                  className={`${cropPrimary} ${footerButton}`}
                >
                  {saving ? tf("saving") : tf("save")}
                  <CheckLineIcon aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>
          </>
        )
      }
    >
      {!data ? (
        planner.loadError ? (
          <CropNotice error>
            {planner.loadError}{" "}
            <button
              type="button"
              className="font-semibold underline"
              onClick={planner.reload}
            >
              {t("retry")}
            </button>
          </CropNotice>
        ) : (
          <FieldLayoutSkeleton />
        )
      ) : (
        <>
          {data.permissions.read_only_message && (
            <CropNotice>{data.permissions.read_only_message}</CropNotice>
          )}
          <FieldLayoutContent
            data={data}
            layoutId={form.layoutId}
            values={form.values}
            notes={form.notes}
            estimate={planner.estimate}
            estimateState={planner.estimateState}
            serverErrors={planner.serverErrors}
            busy={saving}
            onChoose={choose}
            onMore={() => setMoreOpen(true)}
            onValue={planner.setValue}
            onReset={planner.reset}
            onNotes={planner.setNotes}
            onSowingMethod={
              sowingActivityId === null
                ? undefined
                : () =>
                    leave(() =>
                      onOpenAction(sowingActivityId, "sowing_planting_method"),
                    )
            }
            onClose={onClose}
          />
        </>
      )}
      {moreOpen && data && (
        <FieldLayoutMoreDialog
          layouts={data.layouts}
          choice={form.layoutId}
          onSelect={(layoutId) => {
            setMoreOpen(false);
            choose(layoutId);
          }}
          onClose={() => setMoreOpen(false)}
        />
      )}
      {leaving && (
        <CropConfirmDialog
          title={tf("closeTitle")}
          description={tf("closeDescription")}
          busy={saving}
          busyLabel={tf("saving")}
          confirmLabel={tf("saveAndClose")}
          alternativeLabel={tf("closeWithoutSaving")}
          onAlternative={() => {
            setLeaving(null);
            leaving();
          }}
          cancelLabel={t("confirm.cancel")}
          onClose={() => setLeaving(null)}
          onConfirm={async () => {
            const saved = await planner.save();
            setLeaving(null);
            if (saved) leaving();
          }}
        />
      )}
      {switchTo !== null && (
        <CropConfirmDialog
          title={tf("switchTitle")}
          description={tf("switchDescription")}
          confirmLabel={tf("switchConfirm")}
          cancelLabel={t("confirm.cancel")}
          onClose={() => setSwitchTo(null)}
          onConfirm={() => {
            planner.choose(switchTo);
            setSwitchTo(null);
          }}
        />
      )}
    </SmartActionShell>
  );
}
