"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CheckLineIcon, GridIcon } from "@/icons";
import CropConfirmDialog from "../../../../crops/_components/CropConfirmDialog";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../../crops/_components/CropUi";
import SowingMethodContent from "../../../../_components/smart-actions/sowing-planting-method/SowingMethodContent";
import SowingMethodMoreList from "../../../../_components/smart-actions/sowing-planting-method/SowingMethodMoreList";
import SowingMethodSkeleton from "../../../../_components/smart-actions/sowing-planting-method/SowingMethodSkeleton";
import TimelineDialogShell from "../../TimelineDialogShell";
import SmartActionShell from "../SmartActionShell";
import type { SmartActionDialogProps } from "../smartActionDialogs";
import { useSowingMethod } from "./useSowingMethod";

/** Footer buttons share a phone row equally and size to their label from `sm`. */
const footerButton = "min-h-11 flex-1 sm:flex-none";

/**
 * Sowing / Planting Method from a timeline activity: the farmer picks one
 * method and saves it for the crop. Loading and saving live in
 * useSowingMethod; this file lays out the dialog, its footer, the More Methods
 * list and the confirmations. A saved Field Layout & Spacing plan depends on
 * the method, so changing the method removes it; the farmer confirms first.
 * The dialog stays open after a save.
 */
export default function SowingMethodSmartActionDialog({
  action,
  activity,
  timeline,
  onClose,
  onSaved,
}: SmartActionDialogProps) {
  const t = useTranslations("farmerCropTimeline");
  const ts = useTranslations("farmerCropTimeline.smartActions.sowingMethod");
  const tc = useTranslations("farmerCrops");
  const sowing = useSowingMethod(activity.id, onSaved);
  const { data, saving, problem } = sowing;
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmChange, setConfirmChange] = useState(false);
  const canEdit = data?.permissions.can_edit ?? false;
  const method = sowing.chosen?.title ?? tc("unavailable");
  const plans = sowing.removes.join(", ");

  function requestClose() {
    if (saving) return;
    if (canEdit && sowing.unsaved) setConfirmClose(true);
    else onClose();
  }

  /** Saving a different method removes the plans made for the old one, so ask first. */
  function requestSave() {
    if (sowing.removes.length > 0) setConfirmChange(true);
    else void sowing.save();
  }

  return (
    <SmartActionShell
      action={action}
      activity={activity}
      crop={timeline.crop}
      size="xl"
      busy={saving}
      onClose={requestClose}
      footer={
        data && (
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
                      onClick={sowing.reload}
                    >
                      {ts("reload")}
                    </button>
                  ) : (
                    <span className="font-semibold">{ts("tryAgain")}</span>
                  )}
                </CropNotice>
              </div>
            )}
            <div className="flex w-full items-center justify-between gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={requestClose}
                className={`${cropButton} ${footerButton}`}
              >
                {t("close")}
              </button>
              {canEdit && (
                <button
                  type="button"
                  disabled={saving || !sowing.canSave}
                  onClick={requestSave}
                  className={`${cropPrimary} ${footerButton}`}
                >
                  {saving ? ts("saving") : ts("save")}
                  <CheckLineIcon aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>
          </>
        )
      }
    >
      {!data ? (
        sowing.loadError ? (
          <CropNotice error>
            {sowing.loadError}{" "}
            <button
              type="button"
              className="font-semibold underline"
              onClick={sowing.reload}
            >
              {t("retry")}
            </button>
          </CropNotice>
        ) : (
          <SowingMethodSkeleton />
        )
      ) : (
        <>
          {data.permissions.read_only_message && (
            <CropNotice>{data.permissions.read_only_message}</CropNotice>
          )}
          {sowing.removedPlans.length > 0 && (
            <CropNotice>
              {ts("removedNotice", { plans: sowing.removedPlans.join(", ") })}
            </CropNotice>
          )}
          <SowingMethodContent
            data={data}
            choice={sowing.choice}
            readOnly={!canEdit}
            busy={saving}
            onChoose={sowing.choose}
            onMore={() => setMoreOpen(true)}
          />
        </>
      )}
      {moreOpen && data && (
        <TimelineDialogShell
          title={ts("moreTitle")}
          subtitle={ts("moreOther")}
          icon={
            <span className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 flex size-10 shrink-0 items-center justify-center rounded-xl">
              <GridIcon aria-hidden="true" className="size-5" />
            </span>
          }
          size="list"
          onClose={() => setMoreOpen(false)}
          footer={
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              className={`${cropButton} ${footerButton}`}
            >
              {t("close")}
            </button>
          }
        >
          <SowingMethodMoreList
            methods={data.methods}
            choice={sowing.choice}
            onChoose={(code) => {
              sowing.choose(code);
              setMoreOpen(false);
            }}
          />
        </TimelineDialogShell>
      )}
      {confirmClose && (
        <CropConfirmDialog
          title={ts("closeTitle")}
          description={
            plans
              ? ts("closeDescriptionRemoves", { method, plans })
              : ts("closeDescription", { method })
          }
          busy={saving}
          busyLabel={ts("saving")}
          confirmLabel={ts("saveAndClose")}
          alternativeLabel={ts("closeWithoutSaving")}
          onAlternative={onClose}
          cancelLabel={t("confirm.cancel")}
          onClose={() => setConfirmClose(false)}
          onConfirm={async () => {
            const saved = await sowing.save();
            setConfirmClose(false);
            if (saved) onClose();
          }}
        />
      )}
      {confirmChange && (
        <CropConfirmDialog
          title={ts("changeTitle")}
          description={ts("changeDescription", { plans })}
          busy={saving}
          busyLabel={ts("saving")}
          confirmLabel={ts("changeConfirm")}
          cancelLabel={t("confirm.cancel")}
          danger
          onClose={() => setConfirmChange(false)}
          onConfirm={async () => {
            await sowing.save();
            setConfirmChange(false);
          }}
        />
      )}
    </SmartActionShell>
  );
}
