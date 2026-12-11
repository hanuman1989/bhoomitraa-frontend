"use client";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import {
  ArrowRightIcon,
  ChartNoAxesColumnIncreasingIcon,
  CheckLineIcon,
  EyeIcon,
  PencilIcon,
  PlusIcon,
  TimeIcon,
} from "@/icons";
import type {
  SoilTestExtractionState,
  SoilTestFile,
  SoilTestReportDetail,
  SoilTestReportSummary as ReportSummary,
} from "@/types/account/cropTimeline";
import CropConfirmDialog from "../../../../crops/_components/CropConfirmDialog";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../../crops/_components/CropUi";
import SoilTestCandidateHint from "../../../../_components/smart-actions/soil-test/SoilTestCandidateHint";
import SoilTestEntryOptions from "../../../../_components/smart-actions/soil-test/SoilTestEntryOptions";
import SoilTestExtractionFailed from "../../../../_components/smart-actions/soil-test/SoilTestExtractionFailed";
import SoilTestExtractionProgress from "../../../../_components/smart-actions/soil-test/SoilTestExtractionProgress";
import SoilTestHistory from "../../../../_components/smart-actions/soil-test/SoilTestHistory";
import SoilTestNoReport from "../../../../_components/smart-actions/soil-test/SoilTestNoReport";
import SoilTestReportCard from "../../../../_components/smart-actions/soil-test/SoilTestReportCard";
import SoilTestReportPreview from "../../../../_components/smart-actions/soil-test/SoilTestReportPreview";
import SoilTestReportSummary from "../../../../_components/smart-actions/soil-test/SoilTestReportSummary";
import SoilTestResults from "../../../../_components/smart-actions/soil-test/SoilTestResults";
import SoilTestResultsForm from "../../../../_components/smart-actions/soil-test/SoilTestResultsForm";
import SoilTestReviewDetails from "../../../../_components/smart-actions/soil-test/SoilTestReviewDetails";
import SoilTestReviewIntro from "../../../../_components/smart-actions/soil-test/SoilTestReviewIntro";
import SoilTestSkeleton from "../../../../_components/smart-actions/soil-test/SoilTestSkeleton";
import SoilTestUploadForm from "../../../../_components/smart-actions/soil-test/SoilTestUploadForm";
import { soilTestFileUrl } from "../../../../_components/smart-actions/soil-test/soilTestFiles";
import {
  detailsInput,
  newResults,
} from "../../../../_components/smart-actions/soil-test/soilTestForm";
import { IconTile } from "../../CategoryIcon";
import TimelineDialogShell from "../../TimelineDialogShell";
import type { SmartActionDialogProps } from "../smartActionDialogs";
import { useSoilTest } from "./useSoilTest";
import {
  isReading,
  readingScreen,
  useSoilTestExtraction,
} from "./useSoilTestExtraction";
import {
  useResultsForm,
  useReviewDetails,
  useUploadForm,
} from "./useSoilTestForms";

/** The screens of the dialog. A stack of them makes Back return to the screen before. */
type SoilTestView =
  | { name: "summary" }
  | { name: "entry-options" }
  | { name: "upload"; reportId?: number }
  | { name: "manual-results"; reportId?: number }
  | ReadingView
  | { name: "results"; reportId: number }
  | { name: "history" }
  | { name: "report-details"; reportId: number }
  | {
      name: "report-preview";
      reportId: number;
      files: SoilTestFile[];
      index: number;
    };

/** The screens of a report extraction: the loader, review, or failure. */
type ReadingView =
  | { name: "extraction-progress"; reportId: number }
  | { name: "extraction-review"; reportId: number }
  | { name: "extraction-failed"; reportId: number };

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
 * Every successful save updates the timeline through `onSaved`; after saved
 * values, the summary offers View updated report (`onViewSoilReport`).
 *
 * Eligible saved reports start extraction on the server. Opening the dialog
 * resumes eligible legacy reports and displays any active reading state.
 * Reading calls and polling live in useSoilTestExtraction.
 */
export default function SoilTestSmartActionDialog({
  action,
  activity,
  timeline,
  onClose,
  onSaved,
  onViewSoilReport,
}: SmartActionDialogProps) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const ts = useTranslations("farmerCropTimeline.smartActions");
  const tt = useTranslations("farmerCropTimeline");
  // The last saved report is used to load extraction status after upload.
  const lastSaved = useRef<SoilTestReportDetail | null>(null);
  const soil = useSoilTest(activity.id, (result) => {
    lastSaved.current = result.report;
    onSaved(result);
  });
  const upload = useUploadForm();
  const results = useResultsForm();
  const details = useReviewDetails();
  const { data, report, saving, problem } = soil;
  const [views, setViews] = useState<SoilTestView[]>([{ name: "summary" }]);
  const view = views[views.length - 1];
  // The loader polls its report; leaving the loader stops polling.
  const reading = useSoilTestExtraction(
    activity.id,
    view.name === "extraction-progress" ? view.reportId : null,
    (state) => showReading(state),
  );
  // What to do after the farmer agrees to discard unsaved input.
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // Values were saved here: the soil report now has them to show.
  const [resultsSaved, setResultsSaved] = useState(false);

  const open = (next: SoilTestView) => {
    reading.clearError();
    setViews((stack) => [...stack, next]);
  };
  const back = () =>
    setViews((stack) => (stack.length > 1 ? stack.slice(0, -1) : stack));
  const home = () => setViews([{ name: "summary" }]);
  const replaceView = (next: SoilTestView) =>
    setViews((stack) => [...stack.slice(0, -1), next]);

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
    (view.name === "manual-results" && results.ready && results.dirty) ||
    (view.name === "extraction-review" && (results.dirty || details.dirty));

  // Open reports resume from the backend; eligible legacy reports start once.
  const resumed = useRef(false);
  const resume = useEffectEvent(
    (reportId: number) => void openReading(reportId),
  );
  useEffect(() => {
    if (!data || resumed.current) return;
    resumed.current = true;
    const reportId =
      data.resumable_report_id ?? data.displayed_report?.id ?? null;
    if (reportId) resume(reportId);
  }, [data]);

  /** Leaves a form; asks first when it holds unsaved values or pages. */
  function leaveForm(then: () => void) {
    if (saving) return;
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
    if (!data) return;
    soil.clearProblem();
    results.setReady(false);
    open({ name: "manual-results", reportId });
    if (reportId === undefined) results.start(data.parameters, null);
    else await loadCorrection(reportId);
  }

  /** Fills the correction form from the report in full, loading it first when needed. */
  async function loadCorrection(reportId: number) {
    if (!data) return;
    const detail =
      report?.id === reportId ? report : await soil.openReport(reportId);
    if (detail) results.start(data.parameters, detail);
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

  /** Resumes an active reading, or starts an eligible legacy report once. */
  async function openReading(reportId: number) {
    let state = await reading.load(reportId);
    if (!state) return;
    if (state.status === "not_requested" && state.can_start) {
      if (!(await reading.start(reportId))) return;
      state = await reading.load(reportId);
    }
    if (state) showReading(state);
  }

  /** Shows a reading's screen (see readingScreen). */
  function showReading(state: SoilTestExtractionState) {
    const screen = readingScreen(state);
    if (screen === "summary") leaveReading();
    else if (screen === "extraction-review") startReview(state);
    else openReadingView({ name: screen, reportId: state.soil_test_id });
  }

  /** A reading screen opens over the summary, so Back and Skip return there. */
  function openReadingView(next: ReadingView) {
    soil.clearProblem();
    setViews([{ name: "summary" }, next]);
    // View Report needs the report's pages.
    if (!summaryOf(next.reportId)) void soil.openReport(next.reportId);
  }

  /** The results form, filled with the values read, to check against the report. */
  function startReview(state: SoilTestExtractionState) {
    if (!data) return;
    results.startReading(data.parameters, state.candidates);
    details.start(state.metadata);
    openReadingView({
      name: "extraction-review",
      reportId: state.soil_test_id,
    });
  }

  /** Back to the summary, which loads again to show the report's new state. */
  function leaveReading() {
    home();
    soil.refresh();
  }

  /** Retries a failed reading when the backend allows it. */
  async function retryReading(reportId: number) {
    if (await reading.start(reportId))
      openReadingView({ name: "extraction-progress", reportId });
  }

  /** Reloads status after saving; the status endpoint never starts a reading. */
  async function afterUpload() {
    const saved = lastSaved.current;
    if (!saved) {
      home();
      return;
    }
    const state = await reading.load(saved.id);
    if (state) showReading(state);
    else home();
  }

  /** Confirm & Save of the review: every filled value; blank ones are never sent as 0. */
  async function confirmReview() {
    const state = reading.state;
    if (
      view.name !== "extraction-review" ||
      !state?.can_confirm ||
      !state.attempt_id ||
      !state.report_revision
    )
      return;
    const metadata = detailsInput(details.details);
    const shared = summaryOf(view.reportId)?.is_shared ?? false;
    const outcome = await soil.confirmReading(view.reportId, {
      attempt_id: state.attempt_id,
      report_revision: state.report_revision,
      confirmed: true,
      ...(shared ? { confirm_shared_correction: true as const } : {}),
      ...(metadata ? { metadata } : {}),
      results: newResults(results.drafts),
    });
    if (outcome.saved) {
      setResultsSaved(true);
      home();
      soil.refresh();
      return;
    }
    results.failed(outcome.errors);
    details.failed(outcome.errors);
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
    if (outcome.saved) {
      upload.reset(null);
      void afterUpload();
    }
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
          });
    if (outcome.saved) {
      setResultsSaved(true);
      home();
    } else results.failed(outcome.errors);
  }

  /** Clearing a saved value removes it from the report, so the farmer confirms first. */
  function requestSaveResults() {
    if (results.review.removed.length > 0) setConfirmRemove(true);
    else void saveResults();
  }

  function reloadAll() {
    upload.reset(null);
    home();
    soil.reload();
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
    "extraction-progress": t("extraction.title"),
    "extraction-review": t("review.title"),
    "extraction-failed": t("failed.title"),
    results: t("titles.results"),
    history: t("titles.history"),
    "report-details": t("titles.details"),
    "report-preview": t("titles.preview"),
  };
  const compact = [
    "entry-options",
    "upload",
    "extraction-progress",
    "extraction-failed",
  ].includes(view.name);
  // The pages of the report on a reading screen, for View Report.
  const readingFiles =
    view.name === "extraction-progress" ||
    view.name === "extraction-review" ||
    view.name === "extraction-failed"
      ? (summaryOf(view.reportId)?.files ?? [])
      : [];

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

  function body(): ReactNode {
    if (!data)
      return soil.loadError ? (
        <CropNotice error>
          {soil.loadError}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={soil.reload}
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
            <SoilTestNoReport
              permissions={data.permissions}
              onUpload={() => startUpload()}
              onManual={() => void startResults()}
            />
          );
        return (
          <>
            {data.permissions.read_only_reason && (
              <CropNotice>{data.permissions.read_only_reason}</CropNotice>
            )}
            {reading.error && <CropNotice error>{reading.error}</CropNotice>}
            {resultsSaved && onViewSoilReport && (
              <div
                role="status"
                className="border-success-200 bg-success-25 dark:border-success-800 dark:bg-success-950 flex flex-wrap items-center gap-3 rounded-2xl border p-3"
              >
                <p className="min-w-0 flex-1 basis-56 text-sm text-gray-700 dark:text-gray-200">
                  {t("reportUsesResults")}
                </p>
                <button
                  type="button"
                  onClick={onViewSoilReport}
                  className={`${cropPrimary} min-h-12`}
                >
                  {t("viewUpdatedReport")}
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-4 rtl:rotate-180"
                  />
                </button>
              </div>
            )}
            <SoilTestReportSummary
              data={data}
              extractionState={
                reading.state?.soil_test_id === shown.id ? reading.state : null
              }
              onViewReport={() => showPreview(shown.id, shown.files)}
              onAttach={() => startUpload(shown.id)}
              onAddResults={() => void startResults(shown.id)}
              onOpenReading={() => void openReading(shown.id)}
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
            ocr={data.ocr}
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
            parameters={data.parameters}
            drafts={results.drafts}
            errors={results.errors}
            formError={results.formError}
            moreOpen={results.moreOpen}
            shared={reportId !== undefined && Boolean(report?.is_shared)}
            disabled={saving}
            onChange={results.change}
            onToggleMore={results.toggleMore}
          />
        );
      }
      case "extraction-progress":
        return (
          <SoilTestExtractionProgress
            slow={reading.slow}
            connectionProblem={reading.connectionProblem}
          />
        );
      case "extraction-failed":
        return (
          <SoilTestExtractionFailed
            message={reading.state?.error_label ?? null}
          />
        );
      case "extraction-review": {
        const state = reading.state;
        if (!state) return <SoilTestSkeleton />;
        const reportId = view.reportId;
        return (
          <SoilTestResultsForm
            mode="review"
            parameters={data.parameters}
            drafts={results.drafts}
            errors={results.errors}
            formError={results.formError}
            moreOpen={results.moreOpen}
            shared={summaryOf(reportId)?.is_shared ?? false}
            disabled={saving}
            hints={Object.fromEntries(
              state.candidates.map((candidate) => [
                candidate.parameter_code,
                <SoilTestCandidateHint
                  key={candidate.parameter_code}
                  candidate={candidate}
                />,
              ]),
            )}
            beforeFields={
              <SoilTestReviewIntro
                parameters={data.parameters}
                notReported={state.not_reported}
                warnings={state.warnings}
                canViewOriginal={readingFiles.length > 0}
                disabled={saving}
                onViewOriginal={() => showPreview(reportId, readingFiles)}
              />
            }
            afterFields={
              <SoilTestReviewDetails
                details={details.details}
                fromReport={details.fromReport}
                open={details.open}
                errors={details.errors}
                disabled={saving}
                onToggle={details.toggle}
                onChange={details.setDetails}
              />
            }
            onChange={results.change}
            onToggleMore={results.toggleMore}
          />
        );
      }
      case "results":
        return withReport(view.reportId, (detail) => (
          <SoilTestResults
            parameters={data.parameters}
            results={detail.results}
          />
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
            <SoilTestResults
              parameters={data.parameters}
              results={detail.results}
            />
          </>
        ));
      case "history":
        return (
          <SoilTestHistory
            filter={soil.history.filter}
            items={soil.history.items}
            loading={soil.history.loading}
            error={soil.history.error}
            hasMore={soil.history.page < soil.history.lastPage}
            onFilter={(filter) => void soil.loadHistory(filter)}
            onLoadMore={() =>
              void soil.loadHistory(soil.history.filter, soil.history.page + 1)
            }
            onRetry={() =>
              void soil.loadHistory(soil.history.filter, soil.history.page)
            }
            onOpen={(item) => showReport("report-details", item.id)}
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
      {t("back")} · {t("backOther")}
    </button>
  );

  // Above Confirm & Save: one button confirms every value, so they are checked first.
  const checkLine = (
    <p className="w-full text-sm font-semibold text-gray-700 dark:text-gray-200">
      {t("checkBeforeSave")}
    </p>
  );

  function footerButtons(): ReactNode {
    if (!data)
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
      case "extraction-progress":
        return (
          <div className="flex w-full items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className={`${cropButton} ${footerButton}`}
            >
              {tt("close")}
            </button>
            {readingFiles.length > 0 && (
              <button
                type="button"
                onClick={() => showPreview(view.reportId, readingFiles)}
                className={`${cropButton} ${footerButton}`}
              >
                <EyeIcon aria-hidden="true" className="size-4" />
                {t("viewReport")}
              </button>
            )}
          </div>
        );
      case "extraction-failed": {
        const state = reading.state;
        return (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className={`${cropButton} ${footerButton}`}
            >
              {tt("close")}
            </button>
            <div className="flex flex-wrap gap-3 max-sm:w-full">
              {readingFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => showPreview(view.reportId, readingFiles)}
                  className={`${cropButton} ${footerButton}`}
                >
                  <EyeIcon aria-hidden="true" className="size-4" />
                  {t("viewReport")}
                </button>
              )}
              {data.permissions.can_edit_results && (
                <button
                  type="button"
                  disabled={reading.busy}
                  onClick={() => void startResults(view.reportId)}
                  className={`${cropButton} ${footerButton}`}
                >
                  <PencilIcon aria-hidden="true" className="size-4" />
                  {t("failed.enterManually")}
                </button>
              )}
              {state?.can_retry && (
                <button
                  type="button"
                  disabled={reading.busy}
                  onClick={() => void retryReading(view.reportId)}
                  className={`${cropPrimary} ${footerButton}`}
                >
                  {t("failed.tryAgain")}
                </button>
              )}
            </div>
          </div>
        );
      }
      case "extraction-review":
        return (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            {checkLine}
            {backButton(() => leaveForm(leaveReading))}
            <button
              type="button"
              disabled={saving}
              onClick={() => leaveForm(leaveReading)}
              className="text-success-700 dark:text-success-300 min-h-11 px-2 font-semibold underline max-sm:order-last max-sm:w-full"
            >
              {t("skipForNow")}
            </button>
            <button
              type="button"
              disabled={
                saving || !reading.state?.can_confirm || results.filled === 0
              }
              onClick={() => void confirmReview()}
              className={`${cropPrimary} ${footerButton}`}
            >
              {saving ? t("saving") : t("confirmAndSave")}
              <CheckLineIcon aria-hidden="true" className="size-4" />
            </button>
          </div>
        );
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
  // A 409 on the review reloads its reading (after asking, if values were changed).
  const reloadProblem =
    view.name === "extraction-review"
      ? () => leaveForm(() => void openReading(view.reportId))
      : reloadAll;
  const removedLabels = results.review.removed
    .map(
      (code) =>
        data?.parameters.find((parameter) => parameter.code === code)?.label ??
        code,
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
      busy={saving}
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
                    onClick={reloadProblem}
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
          {reading.error && (
            <div className="w-full">
              <CropNotice error>{reading.error}</CropNotice>
            </div>
          )}
          {footerButtons()}
        </>
      }
    >
      {body()}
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
    </TimelineDialogShell>
  );
}
