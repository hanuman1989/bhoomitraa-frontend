"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, CheckLineIcon, TimeIcon } from "@/icons";
import type {
  SoilAssessmentFinalizeData,
  SoilAssessmentSaved,
  SoilAssessmentStartView,
  SoilAssessmentTarget,
  SoilField,
} from "@/types/account/cropTimeline";
import TimelineDialogShell from "../../../crop-timeline/_components/TimelineDialogShell";
import CropConfirmDialog from "../../../crops/_components/CropConfirmDialog";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../crops/_components/CropUi";
import SoilAssessmentContent from "./SoilAssessmentContent";
import SoilAssessmentHistory from "./SoilAssessmentHistory";
import SoilAssessmentSkeleton from "./SoilAssessmentSkeleton";
import {
  answerOn,
  canSave,
  hasAnswer,
  hasUnsavedChanges,
} from "./soilAssessmentWizard";
import { useSoilAssessment } from "./useSoilAssessment";

/** Footer buttons share a phone row equally and size to their label from `sm`. */
const footerButton = "min-h-11 flex-1 sm:flex-none";

/** A history stacked over the wizard (`null` field: every assessment). */
interface Screen {
  field: SoilField | null;
}

/**
 * The Soil Assessment dialog, opened from a Crop Timeline activity or, for a
 * whole farm, from the Farm Manager (`target`). Loading and saving live in
 * useSoilAssessment; this file lays out the body, the footer buttons, the
 * confirm panels and the stacked history screens. Back returns to the
 * screen below, as it was.
 */
export default function SoilAssessmentDialog({
  target,
  title,
  icon,
  fallbackSubtitle,
  initialView,
  onClose,
  onSaved,
}: {
  target: SoilAssessmentTarget;
  title: string;
  icon: ReactNode;
  /** Shown until the payload's own subtitle has loaded. */
  fallbackSubtitle?: string;
  /** Opens straight on the history, without the wizard below. */
  initialView?: SoilAssessmentStartView;
  onClose: () => void;
  /** After Save; the timeline applies its activity change. */
  onSaved?: (result: SoilAssessmentFinalizeData | SoilAssessmentSaved) => void;
}) {
  const t = useTranslations("farmerCropTimeline");
  const ts = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const { wizard, loadError, busy, problem, actions } = useSoilAssessment(
    target,
    (result) => onSaved?.(result),
  );
  const [confirm, setConfirm] = useState<"close" | "discard" | null>(null);
  const [screens, setScreens] = useState<Screen[]>(() =>
    initialView?.screen === "history" ? [{ field: null }] : [],
  );
  // Opened on the history without the wizard.
  const standalone = initialView !== undefined;
  const working = busy !== null;
  const canEdit = wizard?.payload.permissions.can_edit ?? false;
  const subtitle = wizard?.payload.subtitle || fallbackSubtitle;

  function push(screen: Screen) {
    setScreens((current) => [...current, screen]);
  }

  function requestClose() {
    if (working) return;
    if (canEdit && wizard && hasUnsavedChanges(wizard)) setConfirm("close");
    else onClose();
  }

  /** The history over the wizard; only the wizard opens it, so there is one at most. */
  function renderScreen(index: number): ReactNode {
    const screen = screens[index];
    if (!screen) return null;
    const back =
      index > 0 || !standalone
        ? () => setScreens((current) => current.slice(0, index))
        : undefined;
    return (
      <SoilAssessmentHistory
        key={index}
        target={target}
        field={screen.field}
        questions={wizard?.payload.questions ?? []}
        referenceId={
          screen.field
            ? (wizard?.payload.previous?.answers[screen.field]?.source
                ?.assessment_id ??
              wizard?.payload.previous?.assessment_id ??
              null)
            : null
        }
        onClose={back ?? onClose}
      />
    );
  }

  if (standalone) return renderScreen(0);

  let buttons: ReactNode = null;
  if (wizard?.view === "summary")
    buttons = (
      <>
        {wizard.payload.history.available && (
          <button
            type="button"
            onClick={() => push({ field: null })}
            className={`${cropButton} ${footerButton}`}
          >
            <TimeIcon aria-hidden="true" className="size-4" />
            {ts("history")}
          </button>
        )}
        {canEdit && (
          <button
            type="button"
            disabled={working}
            onClick={actions.newAssessment}
            className={`${cropButton} ${footerButton}`}
          >
            {ts("newAssessment")}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className={`${cropPrimary} ${footerButton}`}
        >
          {t("close")}
        </button>
      </>
    );
  else if (wizard && canEdit)
    buttons = (
      <div className="flex w-full items-center justify-between gap-3">
        <button
          type="button"
          disabled={working || wizard.step === 1}
          onClick={() => void actions.goTo(wizard.step - 1)}
          className={`${cropButton} ${footerButton}`}
        >
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 rotate-180 rtl:rotate-0"
          />
          {ts("previous")}
        </button>
        {wizard.view === "question" ? (
          <>
            <button
              type="button"
              disabled={working || wizard.confirming}
              onClick={() => void actions.skip()}
              className="text-success-700 hover:bg-success-50 dark:text-success-300 dark:hover:bg-success-950 min-h-11 flex-1 rounded-lg px-3 text-sm font-semibold disabled:opacity-50 sm:flex-none"
            >
              {ts("skip")}
            </button>
            <button
              type="button"
              disabled={
                working ||
                wizard.confirming ||
                !hasAnswer(answerOn(wizard, wizard.step).value) ||
                !wizard.payload.questions[wizard.step - 1]?.options.length
              }
              onClick={() => void actions.next()}
              className={`${cropPrimary} ${footerButton}`}
            >
              {busy === "step" ? ts("saving") : ts("next")}
              <ArrowRightIcon
                aria-hidden="true"
                className="size-4 rtl:rotate-180"
              />
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={working || !canSave(wizard)}
            onClick={() => void actions.save()}
            className={`${cropPrimary} ${footerButton}`}
          >
            {busy === "save" ? ts("saving") : ts("save")}
            <CheckLineIcon aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
    );

  return (
    <TimelineDialogShell
      title={title}
      subtitle={subtitle}
      icon={icon}
      size="xl"
      busy={working}
      onClose={requestClose}
      footer={
        wizard && (
          <>
            {/* Next to the buttons, so a failed save is always in view. */}
            {problem && (
              <div className="w-full">
                <CropNotice error>
                  {problem.reload && `${ts("conflict")} `}
                  {problem.message}{" "}
                  {problem.reload ? (
                    <button
                      type="button"
                      className="font-semibold underline"
                      onClick={actions.reload}
                    >
                      {ts("reload")}
                    </button>
                  ) : (
                    <span className="font-semibold">{ts("tryAgain")}</span>
                  )}
                </CropNotice>
              </div>
            )}
            {buttons}
          </>
        )
      }
    >
      {!wizard ? (
        loadError ? (
          <CropNotice error>
            {loadError}{" "}
            <button
              type="button"
              className="font-semibold underline"
              onClick={actions.reload}
            >
              {t("retry")}
            </button>
          </CropNotice>
        ) : (
          <SoilAssessmentSkeleton />
        )
      ) : (
        <>
          {wizard.restored && wizard.view !== "summary" && (
            <CropNotice>{ts("restored")}</CropNotice>
          )}
          {wizard.payload.permissions.read_only_message && (
            <CropNotice>
              {wizard.payload.permissions.read_only_message}
            </CropNotice>
          )}
          {wizard.draft?.context_changed_message && (
            <CropNotice error>
              {wizard.draft.context_changed_message}
            </CropNotice>
          )}
          <SoilAssessmentContent
            wizard={wizard}
            actions={actions}
            target={target}
            disabled={working || !canEdit}
            onHistory={(field) => push({ field })}
          />
          {wizard.draft && canEdit && wizard.view !== "summary" && (
            <button
              type="button"
              disabled={working}
              onClick={() => setConfirm("discard")}
              className="text-error-600 dark:text-error-400 min-h-11 text-sm font-semibold underline"
            >
              {ts("discard")}
            </button>
          )}
        </>
      )}
      {wizard && renderScreen(0)}
      {confirm === "close" && (
        <CropConfirmDialog
          title={ts("closeTitle")}
          description={ts("closeDescription")}
          busy={busy === "progress"}
          busyLabel={ts("saving")}
          confirmLabel={ts("saveAndClose")}
          alternativeLabel={ts("closeWithoutSaving")}
          onAlternative={onClose}
          cancelLabel={t("confirm.cancel")}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            const saved = await actions.checkpoint();
            setConfirm(null);
            if (saved) onClose();
          }}
        />
      )}
      {confirm === "discard" && (
        <CropConfirmDialog
          title={ts("discardTitle")}
          description={ts("discardDescription")}
          busy={busy === "discard"}
          busyLabel={ts("discarding")}
          confirmLabel={ts("discard")}
          cancelLabel={t("confirm.cancel")}
          danger
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await actions.discard();
            setConfirm(null);
          }}
        />
      )}
    </TimelineDialogShell>
  );
}
