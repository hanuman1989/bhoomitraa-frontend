"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, TimeIcon } from "@/icons";
import type {
  SoilReport,
  SoilReportTreatment,
} from "@/types/account/cropTimeline";
import TimelineDialogShell from "../../../crop-timeline/_components/TimelineDialogShell";
import CropConfirmDialog from "../../../crops/_components/CropConfirmDialog";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../crops/_components/CropUi";
import SoilReportHowTo, {
  howToListenText,
} from "../soil-report/SoilReportHowTo";
import SoilReportListenButton from "../soil-report/SoilReportListenButton";
import {
  SoilReportFailed,
  SoilReportPreparing,
  SoilReportSkeleton,
} from "../soil-report/SoilReportStates";
import SoilReportView from "../soil-report/SoilReportView";
import { useReportText } from "../soil-report/soilReportText";
import {
  useSoilReport,
  type SoilReportSource,
  type SoilReportStart,
} from "../soil-report/useSoilReport";

const footerButton = "min-h-12 flex-1 sm:flex-none";

/**
 * How to do it: a bottom sheet on phones and a dialog from `sm`, with Listen
 * and OK. Esc, the backdrop and OK close it.
 */
function HowToSheet({
  treatment,
  onClose,
}: {
  treatment: SoilReportTreatment;
  onClose: () => void;
}) {
  const tr = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  return (
    <TimelineDialogShell
      title={text.main(treatment.name)}
      size="md"
      onClose={onClose}
      footer={
        <>
          <SoilReportListenButton
            text={howToListenText(treatment, text.main)}
          />
          <button
            type="button"
            onClick={onClose}
            className={`${cropPrimary} ${footerButton}`}
          >
            {tr("ok")}
          </button>
        </>
      }
    >
      <SoilReportHowTo treatment={treatment} />
    </TimelineDialogShell>
  );
}

/** "Wheat · My farm · 1 Hectare": the report's own crop, farm and area. */
function cropLine(
  report: SoilReport,
  main: ReturnType<typeof useReportText>["main"],
) {
  const { crop, farm, crop_area_label: area } = report.context;
  return [main(crop?.name), farm.name, main(area)].filter(Boolean).join(" · ");
}

/**
 * A soil report as a screen of the Soil Assessment dialog, stacked over the
 * screen that opened it (which keeps its scroll position): one assessment's
 * saved report, or the current report of the crop or farm (`source`). It
 * loads the report, or creates it, and shows Preparing, the failure with Try
 * again, No report yet with Create report (an assessment without one), or
 * the report. Update report (a saved report) asks first, then
 * shows Preparing and the updated report (or the same one after a failure);
 * Refresh (a live report) reads it again. Done and the close button close
 * the whole dialog.
 */
export default function SoilAssessmentReportScreen({
  source,
  start,
  icon,
  subtitle,
  onBack,
  onClose,
  onHistory,
  onOpenReport,
  onOpenSoilTest,
  onAssessment,
  onCreated,
  children,
}: {
  source: SoilReportSource;
  start: SoilReportStart;
  icon: ReactNode;
  subtitle?: string;
  /** Returns to the screen below; omitted when this is the first screen. */
  onBack?: () => void;
  onClose: () => void;
  /** All assessments & reports; hidden while the crop or farm has no history. */
  onHistory?: () => void;
  /** Opens another assessment's report (Open latest report). */
  onOpenReport: (assessmentId: number, create: boolean) => void;
  onOpenSoilTest?: () => void;
  /** Do / New assessment: leaves the report for the assessment wizard. */
  onAssessment?: () => void;
  /** A report was created or updated. */
  onCreated?: () => void;
  /** A screen opened over this one. */
  children?: ReactNode;
}) {
  const tr = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const tt = useTranslations("farmerCropTimeline");
  const text = useReportText();
  const { state, working, reload, create, update } = useSoilReport({
    source,
    start,
    onCreated,
  });
  const [confirmUpdate, setConfirmUpdate] = useState(false);
  const [howToId, setHowToId] = useState<number | null>(null);
  const preparing = state.status === "preparing";
  const report = state.status === "ready" ? state.report : null;
  const latest = report?.latest_report ?? null;
  const howTo = howToId === null ? undefined : report?.treatments[howToId];

  return (
    <TimelineDialogShell
      title={tr("title")}
      subtitle={(report && cropLine(report, text.main)) || subtitle}
      icon={icon}
      size="xl"
      busy={preparing}
      focusKey={state.status}
      onClose={onClose}
      footer={
        <>
          {onBack && (
            <button
              type="button"
              disabled={preparing}
              onClick={onBack}
              className={`${cropButton} ${footerButton} sm:me-auto`}
            >
              <ArrowRightIcon
                aria-hidden="true"
                className="size-4 rotate-180 rtl:rotate-0"
              />
              {tr("back")}
            </button>
          )}
          {state.status === "ready" ? (
            <>
              {onHistory && (
                <button
                  type="button"
                  onClick={onHistory}
                  className={`${cropButton} ${footerButton}`}
                >
                  <TimeIcon aria-hidden="true" className="size-4" />
                  {tr("allReports")}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className={`${cropPrimary} ${footerButton}`}
              >
                {tr("done")}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={preparing}
                onClick={onClose}
                className={`${cropButton} ${footerButton}`}
              >
                {tt("close")}
              </button>
              {(state.status === "createFailed" ||
                state.status === "missing") && (
                <button
                  type="button"
                  disabled={working}
                  onClick={create}
                  className={`${cropPrimary} ${footerButton}`}
                >
                  {tr(state.status === "missing" ? "createReport" : "tryAgain")}
                </button>
              )}
            </>
          )}
        </>
      }
    >
      {state.status === "loading" && (
        <>
          <p role="status" className="sr-only">
            {tt("loading")}
          </p>
          <SoilReportSkeleton />
        </>
      )}
      {preparing && <SoilReportPreparing />}
      {state.status === "createFailed" && (
        <SoilReportFailed message={state.message} />
      )}
      {state.status === "missing" && (
        <CropNotice>{tr("noReportYet")}</CropNotice>
      )}
      {state.status === "loadFailed" && (
        <CropNotice error>
          {state.message}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={reload}
          >
            {tt("retry")}
          </button>
        </CropNotice>
      )}
      {report && (
        <SoilReportView
          report={report}
          onHowTo={setHowToId}
          onOpenLatest={
            latest
              ? () =>
                  onOpenReport(latest.assessment_id, latest.report_id === null)
              : undefined
          }
          onOpenSoilTest={onOpenSoilTest}
          onAssessment={onAssessment}
          onUpdateReport={() => setConfirmUpdate(true)}
          onRefresh={reload}
        />
      )}
      {howTo && (
        <HowToSheet treatment={howTo} onClose={() => setHowToId(null)} />
      )}
      {confirmUpdate && report && (
        <CropConfirmDialog
          title={text.main(report.regenerate_texts.confirm_title)}
          description={text.main(report.regenerate_texts.confirm_text)}
          confirmLabel={text.main(report.regenerate_texts.button)}
          cancelLabel={tt("confirm.cancel")}
          onClose={() => setConfirmUpdate(false)}
          onConfirm={() => {
            setConfirmUpdate(false);
            update();
          }}
        />
      )}
      {children}
    </TimelineDialogShell>
  );
}
