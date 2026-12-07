"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, TimeIcon } from "@/icons";
import type { SoilAssessmentTarget } from "@/types/account/cropTimeline";
import TimelineDialogShell from "../../../crop-timeline/_components/TimelineDialogShell";
import CropConfirmDialog from "../../../crops/_components/CropConfirmDialog";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../crops/_components/CropUi";
import {
  SoilReportFailed,
  SoilReportPreparing,
  SoilReportSkeleton,
} from "../soil-report/SoilReportStates";
import SoilReportView from "../soil-report/SoilReportView";
import { useReportText } from "../soil-report/soilReportText";
import {
  useSoilReport,
  type SoilReportStart,
} from "../soil-report/useSoilReport";

const footerButton = "min-h-11 flex-1 sm:flex-none";

/**
 * One assessment's soil report as a screen of the Soil Assessment dialog,
 * stacked over the screen that opened it (which keeps its scroll position).
 * It loads the report, or creates it, and shows Preparing, the failure with
 * Try again, or the report. Update report asks first, then shows Preparing
 * and the updated report (or the same one after a failure). Done and the
 * close button close the whole dialog.
 */
export default function SoilAssessmentReportScreen({
  target,
  assessmentId,
  start,
  icon,
  subtitle,
  onBack,
  onClose,
  onHistory,
  onOpenReport,
  onUploadSoilTest,
  onCreated,
  children,
}: {
  target: SoilAssessmentTarget;
  assessmentId: number;
  start: SoilReportStart;
  icon: ReactNode;
  subtitle?: string;
  /** Returns to the screen below; omitted when this is the first screen. */
  onBack?: () => void;
  onClose: () => void;
  /** All assessments & reports. */
  onHistory: () => void;
  /** Opens another assessment's report (Open latest report). */
  onOpenReport: (assessmentId: number, create: boolean) => void;
  onUploadSoilTest?: () => void;
  /** A report was created or updated. */
  onCreated?: () => void;
  /** A screen opened over this one. */
  children?: ReactNode;
}) {
  const tr = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const tt = useTranslations("farmerCropTimeline");
  const text = useReportText();
  const { state, working, reload, create, update } = useSoilReport({
    target,
    assessmentId,
    start,
    onCreated,
  });
  const [confirmUpdate, setConfirmUpdate] = useState(false);
  const preparing = state.status === "preparing";
  const report = state.status === "ready" ? state.report : null;
  const latest = report?.latest_report ?? null;

  return (
    <TimelineDialogShell
      title={tr("title")}
      subtitle={subtitle}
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
              {tr("back")} · {tr("backOther")}
            </button>
          )}
          {state.status === "ready" ? (
            <>
              <button
                type="button"
                onClick={onHistory}
                className={`${cropButton} ${footerButton}`}
              >
                <TimeIcon aria-hidden="true" className="size-4" />
                {tr("allReports")}
              </button>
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
              {state.status === "createFailed" && (
                <button
                  type="button"
                  disabled={working}
                  onClick={create}
                  className={`${cropPrimary} ${footerButton}`}
                >
                  {tr("tryAgain")}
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
          onOpenLatest={
            latest
              ? () =>
                  onOpenReport(latest.assessment_id, latest.report_id === null)
              : undefined
          }
          onUploadSoilTest={onUploadSoilTest}
          onUpdateReport={() => setConfirmUpdate(true)}
        />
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
