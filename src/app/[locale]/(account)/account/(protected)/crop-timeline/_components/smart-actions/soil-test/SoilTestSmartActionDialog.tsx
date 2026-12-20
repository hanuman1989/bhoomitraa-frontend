"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowRightIcon,
  ChartNoAxesColumnIncreasingIcon,
  CheckLineIcon,
  EyeIcon,
  PlusIcon,
  TimeIcon,
} from "@/icons";
import type {
  SoilTestFile,
  SoilTestHistoryItem,
  SoilTestReportDetail,
  SoilTestReportSummary as ReportSummary,
} from "@/types/account/cropTimeline";
import CropConfirmDialog from "../../../../crops/_components/CropConfirmDialog";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../../crops/_components/CropUi";
import SoilTestDeleteButton from "../../../../_components/smart-actions/soil-test/SoilTestDeleteButton";
import SoilTestDeleteConfirm from "../../../../_components/smart-actions/soil-test/SoilTestDeleteConfirm";
import SoilTestEntryOptions from "../../../../_components/smart-actions/soil-test/SoilTestEntryOptions";
import SoilTestHistory from "../../../../_components/smart-actions/soil-test/SoilTestHistory";
import SoilTestNoReport from "../../../../_components/smart-actions/soil-test/SoilTestNoReport";
import SoilTestReadAlert from "../../../../_components/smart-actions/soil-test/SoilTestReadAlert";
import SoilTestReportCard from "../../../../_components/smart-actions/soil-test/SoilTestReportCard";
import SoilTestReportPreview from "../../../../_components/smart-actions/soil-test/SoilTestReportPreview";
import SoilTestReportSummary from "../../../../_components/smart-actions/soil-test/SoilTestReportSummary";
import SoilTestResults from "../../../../_components/smart-actions/soil-test/SoilTestResults";
import SoilTestResultsForm, {
  type ResultsBanner,
} from "../../../../_components/smart-actions/soil-test/SoilTestResultsForm";
import SoilTestSkeleton from "../../../../_components/smart-actions/soil-test/SoilTestSkeleton";
import SoilTestUploadForm from "../../../../_components/smart-actions/soil-test/SoilTestUploadForm";
import { soilTestFileUrl } from "../../../../_components/smart-actions/soil-test/soilTestFiles";
import {
  hasReading,
  newResults,
  readCount,
} from "../../../../_components/smart-actions/soil-test/soilTestForm";
import { IconTile } from "../../CategoryIcon";
import TimelineDialogShell from "../../TimelineDialogShell";
import TimelineGeneratingLoader from "../../TimelineGeneratingLoader";
import type { SmartActionDialogProps } from "../smartActionDialogs";
import { useSoilTest } from "./useSoilTest";
import { useResultsForm, useUploadForm } from "./useSoilTestForms";

/** The screens of the dialog. A stack of them makes Back return to the screen before. */
type SoilTestView =
  | { name: "summary" }
  | { name: "entry-options" }
  | { name: "upload"; reportId?: number }
  | { name: "manual-results"; reportId?: number }
  | { name: "results"; reportId: number }
  | { name: "history" }
  | { name: "report-details"; reportId: number }
  | {
      name: "report-preview";
      reportId: number;
      files: SoilTestFile[];
      index: number;
    };

/** Not read for these reasons, the farmer has nothing to act on: no alert. */
const quietReasons = ["disabled", "already_read"];

/** Footer buttons share a phone row equally and size to their label from `sm`. */
const footerButton = "min-h-11 flex-1 sm:flex-none";

/** A footer button with the label in both languages, as in the designs. */
function TwoLineButton({
  icon,
  label,
  otherLabel,
  primary,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  otherLabel: string;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`${primary ? cropPrimary : cropButton} min-h-14 w-full`}
    >
      {icon}
      <span className="text-start">
        <span className="block">{label}</span>
        <span className="block text-xs font-normal">{otherLabel}</span>
      </span>
    </button>
  );
}

/**
 * Soil Test from a timeline activity: the report shown for this crop, adding
 * a report (upload or manual entry), correcting results, all results, history
 * and report pages. Server calls live in useSoilTest and form state in
 * useSoilTestForms; this file chooses the screen, its title and its footer.
 * Every successful save updates the timeline through `onSaved`.
 */
export default function SoilTestSmartActionDialog({
  action,
  activity,
  timeline,
  onClose,
  onSaved,
}: SmartActionDialogProps) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const ts = useTranslations("farmerCropTimeline.smartActions");
  const tt = useTranslations("farmerCropTimeline");
  const soil = useSoilTest(activity.id, timeline.crop.state_id, onSaved);
  const upload = useUploadForm();
  const results = useResultsForm();
  const { data, parameters, report, saving, reading, problem } = soil;
  const [views, setViews] = useState<SoilTestView[]>([{ name: "summary" }]);
  const view = views[views.length - 1];
  // What to do after the farmer agrees to discard unsaved input.
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // The history item the farmer chose to delete, until they confirm or cancel.
  const [confirmDelete, setConfirmDelete] =
    useState<SoilTestHistoryItem | null>(null);
  // A report just saved that could not be read: the API's reason, shown once
  // on the summary with what to do next. Any other screen clears it.
  const [readAlert, setReadAlert] = useState<{
    message: string;
    reportId: number;
  } | null>(null);
  // Confirm & Save met values read from an older version of the report (409).
  const [staleReading, setStaleReading] = useState(false);

  const open = (next: SoilTestView) => {
    setReadAlert(null);
    setViews((stack) => [...stack, next]);
  };
  const back = () =>
    setViews((stack) => (stack.length > 1 ? stack.slice(0, -1) : stack));
  const home = () => setViews([{ name: "summary" }]);
  const replaceView = (next: SoilTestView) =>
    setViews((stack) => [...stack.slice(0, -1), next]);

  /**
   * Report details open from a history item; it says whether this crop can
   * delete the report (the full report does not).
   */
  const historyItem =
    view.name === "report-details"
      ? (soil.history.items.find((item) => item.id === view.reportId) ?? null)
      : null;

  /** Deletes the confirmed report; from its details, Back returns to the history. */
  async function deleteConfirmed(item: SoilTestHistoryItem) {
    const deleted = await soil.deleteReport(item);
    setConfirmDelete(null);
    if (deleted && view.name === "report-details" && view.reportId === item.id)
      back();
  }

  /** A report's summary from what is loaded: the full report, or the one shown on the summary. */
  function summaryOf(
    reportId: number | null | undefined,
  ): ReportSummary | null {
    if (reportId == null) return null;
    if (report?.id === reportId) return report;
    return data?.displayed_report?.id === reportId
      ? data.displayed_report
      : null;
  }

  const formDirty =
    (view.name === "upload" && upload.pending > 0) ||
    (view.name === "manual-results" && results.ready && results.dirty);

  /** Leaves a form; asks first when it holds unsaved values or pages. */
  function leaveForm(then: () => void) {
    if (saving || reading) return;
    if (formDirty) setPendingLeave(() => then);
    else then();
  }

  function startUpload(reportId?: number) {
    soil.clearProblem();
    upload.reset(reportId ?? null);
    open({ name: "upload", reportId });
  }

  /** Opens the results form: blank for a new report, or filled from a saved report. */
  async function startResults(reportId?: number) {
    if (!parameters) return;
    soil.clearProblem();
    results.setReady(false);
    open({ name: "manual-results", reportId });
    if (reportId === undefined) results.start(parameters, null);
    else await loadCorrection(reportId);
  }

  /** The banner over values read from the report: how many, and to check each one. */
  function readBanner(detail: SoilTestReportDetail): ResultsBanner {
    const count = readCount(detail.extraction);
    return {
      tone: "read",
      text: t("readBanner", { count }),
      otherText: t("readBannerOther", { count }),
    };
  }

  /**
   * Starts the form from a report: a reading that waits for the farmer fills
   * it in (never read again); otherwise its saved values, with `banner` if given.
   */
  function startFrom(
    detail: SoilTestReportDetail,
    banner: ResultsBanner | null = null,
  ) {
    if (!parameters) return;
    setStaleReading(false);
    const reading = hasReading(detail.extraction);
    results.start(parameters, detail, {
      reading,
      banner: reading ? readBanner(detail) : banner,
    });
  }

  /** Fills the correction form from the report in full, loading it first when needed. */
  async function loadCorrection(reportId: number) {
    if (!parameters) return;
    const detail =
      report?.id === reportId ? report : await soil.openReport(reportId);
    if (detail) startFrom(detail);
  }

  /**
   * Reads a report just saved, behind the full-screen loader, and opens
   * Add or Update Results: filled in with the values read, or empty with why
   * it could not be read. Back from the form returns to the summary.
   */
  async function readSavedReport(
    saved: SoilTestReportDetail,
    announce?: string,
  ) {
    if (!parameters) return;
    const outcome = await soil.readReport(saved.id, announce);
    const detail = outcome.kind === "report" ? outcome.report : null;
    // A finished reading with nothing to check (already confirmed): as without reading.
    const nothingToCheck =
      detail &&
      !hasReading(detail.extraction) &&
      detail.extraction.status !== "failed" &&
      !(outcome.kind === "report" && outcome.busy);
    if (
      outcome.kind === "readOnly" ||
      outcome.kind === "notRead" ||
      nothingToCheck
    ) {
      home();
      if (outcome.kind === "readOnly") soil.reload();
      // Not read at all (422): as when reading was not available.
      if (outcome.kind === "notRead")
        setReadAlert({ message: outcome.message, reportId: saved.id });
      return;
    }
    setViews([
      { name: "summary" },
      { name: "manual-results", reportId: saved.id },
    ]);
    // Read: filled in. Read but failed: the same form, empty, under the red
    // alert with the API's reason (ours for a network error or timeout).
    const message = detail?.extraction.error_message;
    startFrom(
      detail ?? saved,
      message
        ? { tone: "error", text: message }
        : {
            tone: "error",
            text: t("readFailed"),
            otherText: t("readFailedOther"),
          },
    );
  }

  function showReport(name: "results" | "report-details", reportId: number) {
    open({ name, reportId });
    if (report?.id !== reportId) void soil.openReport(reportId);
  }

  function showPreview(reportId: number, files: SoilTestFile[]) {
    if (files.length > 0)
      open({ name: "report-preview", reportId, files, index: 0 });
  }

  function showHistory() {
    open({ name: "history" });
    void soil.loadHistory("all");
  }

  async function saveUpload() {
    const target = upload.reportId;
    const outcome = await soil.uploadFiles(
      upload.items,
      {
        reportId: target,
        details: {
          test_date: upload.details.testDate || undefined,
          laboratory_name: upload.details.laboratory.trim() || undefined,
        },
        shared: summaryOf(target)?.is_shared ?? false,
      },
      upload.setStatus,
    );
    // After a partial save the rest of the pages go to the report already created.
    upload.setReportId(outcome.reportId);
    if (!outcome.saved) return;
    upload.reset(null);
    const extraction = outcome.report?.extraction;
    if (outcome.report && extraction?.available)
      return readSavedReport(outcome.report, outcome.announce);
    home();
    // Why it could not be read, unless reading is off or already done.
    if (
      outcome.report &&
      extraction?.reason &&
      !quietReasons.includes(extraction.reason)
    )
      setReadAlert({
        message: extraction.reason_label ?? t("readFailed"),
        reportId: outcome.report.id,
      });
  }

  async function saveResults() {
    if (view.name !== "manual-results" || !data) return;
    const outcome =
      view.reportId === undefined
        ? await soil.saveNewResults(newResults(results.drafts), results.key)
        : await soil.saveCorrection(view.reportId, {
            results: results.review.results,
            expected_updated_at: report?.updated_at ?? "",
            confirm_shared_correction: report?.is_shared ?? false,
            ...(results.attemptId
              ? { extraction_attempt_id: results.attemptId }
              : {}),
          });
    if (outcome.saved) home();
    else results.failed(outcome.errors);
    setStaleReading(outcome.errors?.reload?.[0] === "stale_extraction");
  }

  /** Clearing a saved value removes it from the report, so the farmer confirms first. */
  function requestSaveResults() {
    if (results.review.removed.length > 0) setConfirmRemove(true);
    else void saveResults();
  }

  function reloadAll() {
    // Values read from an older version of the report: reopen the form with the latest.
    if (staleReading && view.name === "manual-results")
      return void reopenResults(view.reportId);
    upload.reset(null);
    home();
    soil.reload();
  }

  async function reopenResults(reportId: number | undefined) {
    if (reportId === undefined) return;
    soil.clearProblem();
    results.setReady(false);
    const detail = await soil.openReport(reportId);
    if (detail) startFrom(detail);
  }

  const titles: Record<SoilTestView["name"], string> = {
    summary: t("titles.summary"),
    "entry-options": t("titles.entryOptions"),
    upload:
      view.name === "upload" && view.reportId
        ? t("titles.attach")
        : t("titles.upload"),
    "manual-results":
      view.name === "manual-results" && view.reportId
        ? t("titles.update")
        : t("titles.manual"),
    results: t("titles.results"),
    history: t("titles.history"),
    "report-details": t("titles.details"),
    "report-preview": t("titles.preview"),
  };
  const compact = view.name === "entry-options" || view.name === "upload";

  /** A screen that needs a report in full: loading, its error with Retry, or the content. */
  function withReport(
    reportId: number,
    content: (detail: NonNullable<typeof report>) => ReactNode,
  ) {
    if (report?.id === reportId) return content(report);
    if (soil.reportError)
      return (
        <CropNotice error>
          {soil.reportError}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => void soil.openReport(reportId)}
          >
            {tt("retry")}
          </button>
        </CropNotice>
      );
    return <SoilTestSkeleton />;
  }

  /** The red alert on the summary: fill in the values, or upload a clearer photo. */
  const summaryAlert = readAlert && (
    <SoilTestReadAlert message={readAlert.message}>
      <TwoLineButton
        icon={<PlusIcon aria-hidden="true" className="size-4" />}
        label={t("readAlertManual")}
        otherLabel={t("readAlertManualOther")}
        onClick={() => void startResults(readAlert.reportId)}
      />
      <TwoLineButton
        icon={
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 rtl:rotate-180"
          />
        }
        label={t("readAlertUpload")}
        otherLabel={t("readAlertUploadOther")}
        onClick={() => startUpload()}
      />
    </SoilTestReadAlert>
  );

  function body(): ReactNode {
    if (!data || !parameters)
      return soil.loadError ? (
        <CropNotice error>
          {soil.loadError}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={soil.retry}
          >
            {tt("retry")}
          </button>
        </CropNotice>
      ) : (
        <SoilTestSkeleton />
      );
    switch (view.name) {
      case "summary": {
        const shown = data.displayed_report;
        if (!shown)
          return (
            <>
              {summaryAlert}
              <SoilTestNoReport
                permissions={data.permissions}
                onUpload={() => startUpload()}
                onManual={() => void startResults()}
              />
            </>
          );
        return (
          <>
            {data.permissions.read_only_reason && (
              <CropNotice>{data.permissions.read_only_reason}</CropNotice>
            )}
            {summaryAlert}
            <SoilTestReportSummary
              data={data}
              parameters={parameters}
              onViewReport={() => showPreview(shown.id, shown.files)}
              onAttach={() => startUpload(shown.id)}
              onAddResults={() => void startResults(shown.id)}
            />
          </>
        );
      }
      case "entry-options":
        return (
          <SoilTestEntryOptions
            onUpload={() => startUpload()}
            onManual={() => void startResults()}
          />
        );
      case "upload":
        return (
          <SoilTestUploadForm
            items={upload.items}
            limits={data.upload_limits}
            attach={view.reportId !== undefined}
            shared={summaryOf(view.reportId)?.is_shared ?? false}
            details={upload.details}
            detailsOpen={upload.detailsOpen}
            problem={upload.problem}
            disabled={saving}
            onAdd={(files) => upload.add(files, data.upload_limits)}
            onRemove={upload.remove}
            onDetails={upload.setDetails}
            onToggleDetails={upload.toggleDetails}
          />
        );
      case "manual-results": {
        const reportId = view.reportId;
        if (reportId !== undefined && !results.ready)
          return soil.reportError ? (
            <CropNotice error>
              {soil.reportError}{" "}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => void loadCorrection(reportId)}
              >
                {tt("retry")}
              </button>
            </CropNotice>
          ) : (
            <SoilTestSkeleton />
          );
        return (
          <SoilTestResultsForm
            parameters={parameters}
            drafts={results.drafts}
            errors={results.errors}
            warnings={results.warnings}
            banner={results.banner}
            formError={results.formError}
            moreOpen={results.moreOpen}
            shared={reportId !== undefined && Boolean(report?.is_shared)}
            disabled={saving}
            onChange={results.change}
            onToggleMore={results.toggleMore}
          />
        );
      }
      case "results":
        return withReport(view.reportId, (detail) => (
          <SoilTestResults parameters={parameters} results={detail.results} />
        ));
      case "report-details":
        return withReport(view.reportId, (detail) => (
          <>
            <SoilTestReportCard
              report={detail}
              canAttach={data.permissions.can_add_report}
              onViewReport={() => showPreview(detail.id, detail.files)}
              onAttach={() => startUpload(detail.id)}
            />
            <SoilTestResults parameters={parameters} results={detail.results} />
          </>
        ));
      case "history":
        return (
          <SoilTestHistory
            filter={soil.history.filter}
            items={soil.history.items}
            loading={soil.history.loading}
            error={soil.history.error}
            hasMore={soil.history.items.length < soil.history.total}
            onFilter={(filter) => void soil.loadHistory(filter)}
            onLoadMore={() =>
              void soil.loadHistory(soil.history.filter, soil.history.page + 1)
            }
            onRetry={() =>
              void soil.loadHistory(soil.history.filter, soil.history.page)
            }
            onOpen={(item) => showReport("report-details", item.id)}
            onDelete={setConfirmDelete}
          />
        );
      case "report-preview":
        return (
          <SoilTestReportPreview
            files={view.files}
            index={view.index}
            fileUrl={(file) =>
              soilTestFileUrl(activity.id, view.reportId, file.id)
            }
            onIndex={(index) => replaceView({ ...view, index })}
          />
        );
    }
  }

  const backButton = (onClick: () => void) => (
    <button
      type="button"
      disabled={saving}
      onClick={onClick}
      className={`${cropButton} ${footerButton}`}
    >
      <ArrowRightIcon
        aria-hidden="true"
        className="size-4 rotate-180 rtl:rotate-0"
      />
      {t("back")}
    </button>
  );

  // Above Confirm & Save: one button confirms every value, so they are checked first.
  const checkLine = (
    <p className="w-full text-sm font-semibold text-gray-700 dark:text-gray-200">
      {t("checkBeforeSave")}
    </p>
  );

  function footerButtons(): ReactNode {
    if (!data || !parameters)
      return (
        <button
          type="button"
          onClick={onClose}
          className={`${cropButton} ${footerButton}`}
        >
          {tt("close")}
        </button>
      );
    switch (view.name) {
      case "summary": {
        const shown = data.displayed_report;
        if (!shown)
          return (
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              {data.history_available && (
                <button
                  type="button"
                  onClick={showHistory}
                  className={`${cropButton} ${footerButton}`}
                >
                  <TimeIcon aria-hidden="true" className="size-4" />
                  {t("reportHistory")}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className={`${cropButton} ${footerButton} ms-auto`}
              >
                {data.permissions.can_add_report
                  ? t("skipForNow")
                  : tt("close")}
              </button>
            </div>
          );
        return (
          <div className="w-full space-y-2">
            <div className="grid gap-3 sm:grid-cols-3">
              <TwoLineButton
                icon={
                  <ChartNoAxesColumnIncreasingIcon
                    aria-hidden="true"
                    className="size-5 shrink-0"
                  />
                }
                label={t("viewAllResults")}
                otherLabel={t("viewAllResultsOther")}
                onClick={() => showReport("results", shown.id)}
              />
              {data.history_available && (
                <TwoLineButton
                  icon={
                    <TimeIcon aria-hidden="true" className="size-5 shrink-0" />
                  }
                  label={t("reportHistory")}
                  otherLabel={t("reportHistoryOther")}
                  onClick={showHistory}
                />
              )}
              {data.permissions.can_add_report && (
                <TwoLineButton
                  icon={
                    <PlusIcon aria-hidden="true" className="size-5 shrink-0" />
                  }
                  label={t("addNew")}
                  otherLabel={t("addNewOther")}
                  primary
                  onClick={() => open({ name: "entry-options" })}
                />
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-success-700 dark:text-success-300 mx-auto block min-h-11 px-4 font-semibold"
            >
              {tt("close")}
            </button>
          </div>
        );
      }
      case "entry-options":
        return (
          <button
            type="button"
            onClick={back}
            className={`${cropButton} min-h-11 w-full`}
          >
            {t("cancel")} · {t("cancelOther")}
          </button>
        );
      case "upload":
        return (
          <div className="flex w-full items-center justify-between gap-3">
            {backButton(() => leaveForm(back))}
            <button
              type="button"
              disabled={saving || upload.pending === 0}
              onClick={() => void saveUpload()}
              className={`${cropPrimary} ${footerButton}`}
            >
              {saving
                ? t("saving")
                : view.reportId === undefined
                  ? `${t("saveReport")} / ${t("saveReportOther")}`
                  : t("addFiles")}
              <CheckLineIcon aria-hidden="true" className="size-4" />
            </button>
          </div>
        );
      case "manual-results": {
        // A saved report is confirmed as a whole, even when nothing changed.
        const canSave =
          results.ready &&
          (results.filled > 0 ||
            (view.reportId !== undefined && results.review.removed.length > 0));
        return (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            {checkLine}
            {backButton(() => leaveForm(back))}
            <button
              type="button"
              disabled={saving}
              onClick={() => leaveForm(home)}
              className="text-success-700 dark:text-success-300 min-h-11 px-2 font-semibold underline max-sm:order-last max-sm:w-full"
            >
              {t("skipForNow")}
            </button>
            <button
              type="button"
              disabled={saving || !canSave}
              onClick={requestSaveResults}
              className={`${cropPrimary} ${footerButton}`}
            >
              {saving ? t("saving") : t("confirmAndSave")}
              <CheckLineIcon aria-hidden="true" className="size-4" />
            </button>
          </div>
        );
      }
      case "results":
      case "report-details": {
        const detail = report?.id === view.reportId ? report : null;
        return (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            {backButton(back)}
            <div className="flex flex-wrap gap-3 max-sm:w-full">
              {detail && detail.files.length > 0 && (
                <button
                  type="button"
                  onClick={() => showPreview(detail.id, detail.files)}
                  className={`${cropButton} ${footerButton}`}
                >
                  <EyeIcon aria-hidden="true" className="size-4" />
                  {t("viewReport")}
                </button>
              )}
              {detail?.can_edit_results && (
                <button
                  type="button"
                  onClick={() => void startResults(detail.id)}
                  className={`${cropPrimary} ${footerButton}`}
                >
                  {t("updateResults")}
                </button>
              )}
              {historyItem?.can_delete && (
                <SoilTestDeleteButton
                  className={footerButton}
                  onClick={() => setConfirmDelete(historyItem)}
                />
              )}
            </div>
          </div>
        );
      }
      case "history":
        return <div className="flex w-full">{backButton(back)}</div>;
      case "report-preview":
        return (
          <div className="flex w-full items-center justify-between gap-3">
            {backButton(back)}
            <button
              type="button"
              onClick={onClose}
              className={`${cropButton} ${footerButton}`}
            >
              {tt("close")}
            </button>
          </div>
        );
    }
  }

  // Some pages of this upload were saved before one failed; Retry adds the rest to the same report.
  const uploadStopped =
    view.name === "upload" &&
    upload.items.some((item) => item.status === "done");
  const removedLabels = results.review.removed
    .map(
      (code) =>
        parameters?.find((parameter) => parameter.code === code)?.label ?? code,
    )
    .join(", ");

  return (
    <TimelineDialogShell
      title={titles[view.name]}
      subtitle={
        data?.subtitle ||
        ts("dialogSubtitle", {
          activity: activity.title ?? "",
          crop: timeline.crop.name ?? "",
          farm: timeline.crop.farm ?? "",
        })
      }
      icon={
        <IconTile
          icon={action.icon}
          tone={action.tone}
          className="size-10 rounded-xl"
          iconClassName="size-5"
        />
      }
      size={compact ? "lg" : "xl"}
      busy={saving || reading || soil.deleting}
      focusKey={view.name}
      onClose={() => leaveForm(onClose)}
      footer={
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
                    onClick={reloadAll}
                  >
                    {t("reload")}
                  </button>
                ) : (
                  <span className="font-semibold">
                    {uploadStopped ? t("uploadStopped") : t("tryAgain")}
                  </span>
                )}
              </CropNotice>
            </div>
          )}
          {footerButtons()}
        </>
      }
    >
      {body()}
      {reading && (
        <TimelineGeneratingLoader
          title={t("readingReport")}
          description={t("readingReportOther")}
        />
      )}
      {pendingLeave && (
        <CropConfirmDialog
          title={t("discardTitle")}
          description={t("discardDescription")}
          confirmLabel={t("discard")}
          cancelLabel={t("keepEditing")}
          danger
          onClose={() => setPendingLeave(null)}
          onConfirm={() => {
            const then = pendingLeave;
            setPendingLeave(null);
            soil.clearProblem();
            upload.reset(null);
            results.setReady(false);
            then();
          }}
        />
      )}
      {confirmRemove && (
        <CropConfirmDialog
          title={t("removeTitle")}
          description={t("removeDescription", { parameters: removedLabels })}
          confirmLabel={t("removeConfirm")}
          cancelLabel={tt("confirm.cancel")}
          busy={saving}
          busyLabel={t("saving")}
          danger
          onClose={() => setConfirmRemove(false)}
          onConfirm={async () => {
            await saveResults();
            setConfirmRemove(false);
          }}
        />
      )}
      {confirmDelete && (
        <SoilTestDeleteConfirm
          report={confirmDelete}
          busy={soil.deleting}
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => void deleteConfirmed(confirmDelete)}
        />
      )}
    </TimelineDialogShell>
  );
}
