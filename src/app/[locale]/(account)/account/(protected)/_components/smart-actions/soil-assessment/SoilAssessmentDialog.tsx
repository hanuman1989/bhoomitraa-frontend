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
  SoilHealthReportTarget,
} from "@/types/account/cropTimeline";
import TimelineDialogShell from "../../../crop-timeline/_components/TimelineDialogShell";
import CropConfirmDialog from "../../../crops/_components/CropConfirmDialog";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../crops/_components/CropUi";
import SoilReportSummaryCard from "../soil-report/SoilReportSummaryCard";
import { useReportText } from "../soil-report/soilReportText";
import {
  soilReportKey,
  type SoilReportSource,
  type SoilReportStart,
} from "../soil-report/useSoilReport";
import SoilAssessmentContent from "./SoilAssessmentContent";
import SoilAssessmentHistory from "./SoilAssessmentHistory";
import SoilAssessmentReportScreen from "./SoilAssessmentReportScreen";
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

/**
 * A screen stacked over the wizard: the history (`null` field: every
 * assessment), a soil report (one assessment's, or the current one), or the
 * Soil Test smart action opened from a report.
 */
type Screen =
  | { kind: "history"; field: SoilField | null }
  | { kind: "report"; source: SoilReportSource; start: SoilReportStart }
  | { kind: "soilTest" };

function startScreens(
  view: SoilAssessmentStartView | undefined,
  target: SoilAssessmentTarget,
  currentReport: SoilHealthReportTarget | undefined,
): Screen[] {
  if (!view) return [];
  if (view.screen === "history") return [{ kind: "history", field: null }];
  if (view.screen === "current")
    return currentReport
      ? [
          {
            kind: "report",
            source: { kind: "current", target: currentReport },
            start: { mode: "load" },
          },
        ]
      : [];
  return [
    {
      kind: "report",
      source: { kind: "assessment", target, assessmentId: view.assessmentId },
      start: { mode: view.create ? "create" : "load" },
    },
  ];
}

/**
 * The Soil Assessment dialog, opened from a Crop Timeline activity or, for a
 * whole farm, from the Farm Manager (`target`). Loading and saving live in
 * useSoilAssessment; this file lays out the body, the footer buttons, the
 * confirm panels and the stacked screens (history, soil reports). Back
 * returns to the screen below, as it was; Done closes everything.
 */
export default function SoilAssessmentDialog({
  target,
  title,
  icon,
  fallbackSubtitle,
  initialView,
  currentReport,
  onClose,
  onSaved,
  onReportCreated,
  renderSoilTest,
}: {
  target: SoilAssessmentTarget;
  title: string;
  icon: ReactNode;
  /** Shown until the payload's own subtitle has loaded. */
  fallbackSubtitle?: string;
  /** Opens straight on the history or a report, without the wizard below. */
  initialView?: SoilAssessmentStartView;
  /** The crop or farm whose current report `initialView` "current" opens. */
  currentReport?: SoilHealthReportTarget;
  onClose: () => void;
  /** After Save; the timeline applies its activity change. */
  onSaved?: (result: SoilAssessmentFinalizeData | SoilAssessmentSaved) => void;
  /** A soil report was created or updated (Create report, Try again, Update report). */
  onReportCreated?: () => void;
  /**
   * Draws the Soil Test smart action over a report (Add or Review soil
   * test); its `onClose` returns to the report, and `onSaved` says results
   * were saved, so the report reads them on return. Without it, the soil
   * test buttons are hidden.
   */
  renderSoilTest?: (onClose: () => void, onSaved: () => void) => ReactNode;
}) {
  const t = useTranslations("farmerCropTimeline");
  const ts = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const tr = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const { wizard, loadError, busy, problem, actions } = useSoilAssessment(
    target,
    saved,
  );
  const [confirm, setConfirm] = useState<"close" | "discard" | null>(null);
  const [screens, setScreens] = useState<Screen[]>(() =>
    startScreens(initialView, target, currentReport),
  );
  // Counts reports created here, so open history sections show them.
  const [reportsCreated, setReportsCreated] = useState(0);
  // A soil test saved over a report (`pending`): the reports below read it again on return.
  const [reloads, setReloads] = useState({ pending: false, count: 0 });
  // Opened on a report without the wizard, until New assessment shows it.
  const [standalone, setStandalone] = useState(initialView !== undefined);
  const working = busy !== null;
  const canEdit = wizard?.payload.permissions.can_edit ?? false;
  const latestReport = wizard?.payload.latest_report ?? null;
  const subtitle = wizard?.payload.subtitle || fallbackSubtitle;

  /** After Save: the timeline update, then the new report or its failure. */
  function saved(result: SoilAssessmentFinalizeData | SoilAssessmentSaved) {
    onSaved?.(result);
    const { report } = result;
    if (!report) return;
    push({
      kind: "report",
      source: {
        kind: "assessment",
        target,
        assessmentId: report.summary.assessment_id ?? result.soil_assessment.id,
      },
      start:
        report.status === "ready"
          ? { mode: "load" }
          : { mode: "failed", message: text.main(report.message) },
    });
  }

  function push(screen: Screen) {
    setScreens((current) => [...current, screen]);
  }

  /** The dialog's latest report (its summary always names an assessment). */
  function openLatestReport(create: boolean) {
    if (latestReport?.assessment_id)
      openReport(latestReport.assessment_id, create);
  }

  function openReport(assessmentId: number, create: boolean) {
    push({
      kind: "report",
      source: { kind: "assessment", target, assessmentId },
      start: { mode: create ? "create" : "load" },
    });
  }

  /**
   * Closes the Soil Test over a report. After a save the reports below get a
   * new key, so they read again and show the new results; they never create
   * again (a start is used only when a screen mounts).
   */
  function closeSoilTest(back: () => void) {
    back();
    setScreens((current) =>
      current.map((screen) =>
        screen.kind === "report"
          ? { ...screen, start: { mode: "load" } }
          : screen,
      ),
    );
    setReloads((current) =>
      current.pending ? { pending: false, count: current.count + 1 } : current,
    );
  }

  /** From a report: leaves the reports for the wizard, starting a new assessment when it can. */
  function newAssessment() {
    setScreens([]);
    setStandalone(false);
    if (wizard?.view === "summary" && canEdit) actions.newAssessment();
  }

  /** From a report: back to the full history when it is just below, else open it. */
  function showAllHistory() {
    setScreens((current) => {
      const below = current[current.length - 2];
      return below?.kind === "history" && below.field === null
        ? current.slice(0, -1)
        : [...current, { kind: "history", field: null }];
    });
  }

  function reportCreated() {
    setReportsCreated((count) => count + 1);
    onReportCreated?.();
    // The saved summary's banner comes from the payload's latest report.
    if (wizard?.view === "summary") actions.reload();
  }

  function requestClose() {
    if (working) return;
    if (canEdit && wizard && hasUnsavedChanges(wizard)) setConfirm("close");
    else onClose();
  }

  /** Done in a report closes everything, asking first about unsaved answers. */
  function closeAll() {
    if (standalone) return onClose();
    setScreens([]);
    requestClose();
  }

  /** Screens nest, so the ones below stay open (and scrolled) under the top one. */
  function renderScreen(index: number): ReactNode {
    const screen = screens[index];
    if (!screen) return null;
    const back =
      index > 0 || !standalone
        ? () => setScreens((current) => current.slice(0, index))
        : undefined;
    // Always the top screen, over the report that opened it.
    if (screen.kind === "soilTest")
      return renderSoilTest?.(
        () => closeSoilTest(back ?? onClose),
        () => setReloads((current) => ({ ...current, pending: true })),
      );
    if (screen.kind === "history")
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
          refreshKey={reportsCreated}
          onOpenReport={openReport}
          onClose={back ?? onClose}
        >
          {renderScreen(index + 1)}
        </SoilAssessmentHistory>
      );
    return (
      <SoilAssessmentReportScreen
        key={`${index}:${soilReportKey(screen.source)}:${reloads.count}`}
        source={screen.source}
        start={screen.start}
        icon={icon}
        subtitle={subtitle}
        onBack={back}
        onClose={closeAll}
        onHistory={
          wizard?.payload.history.available ? showAllHistory : undefined
        }
        onOpenReport={openReport}
        onOpenSoilTest={
          renderSoilTest ? () => push({ kind: "soilTest" }) : undefined
        }
        onAssessment={wizard && !canEdit ? undefined : newAssessment}
        onCreated={reportCreated}
      >
        {renderScreen(index + 1)}
      </SoilAssessmentReportScreen>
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
            onClick={() => push({ kind: "history", field: null })}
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
        {latestReport && latestReport.status !== "missing" && (
          <button
            type="button"
            onClick={() => openLatestReport(false)}
            className={`${cropPrimary} ${footerButton}`}
          >
            {tr("viewReport")}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className={`${latestReport?.status === "ready" ? cropButton : cropPrimary} ${footerButton}`}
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
            onHistory={(field) => push({ kind: "history", field })}
            reportBanner={
              latestReport && (
                <SoilReportSummaryCard
                  variant="compact"
                  summary={latestReport}
                  onView={() => openLatestReport(false)}
                  onCreate={() => openLatestReport(true)}
                />
              )
            }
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
