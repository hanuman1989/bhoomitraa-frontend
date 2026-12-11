"use client";
import { startTransition, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  addSoilTestFiles,
  confirmSoilTestExtraction,
  createSoilTestReport,
  getSoilTestHistory,
  getSoilTestReport,
  getSoilTestSmartAction,
  saveSoilTestResults,
} from "@/actions/account/farm-crop-timeline";
import type {
  SoilTestCreateInput,
  SoilTestExtractionConfirmData,
  SoilTestExtractionConfirmRequest,
  SoilTestHistoryFilter,
  SoilTestReportDetail,
  SoilTestReportSummary,
  SoilTestResultInput,
  SoilTestResultsInput,
  SoilTestSaveData,
  SoilTestSmartAction,
} from "@/types/account/cropTimeline";
import type { ActionResult } from "@/types/api";
import type { UploadItem } from "../../../../_components/smart-actions/soil-test/soilTestFiles";

/** A failed write, shown beside the buttons. `reload`: the report changed (409), so offer Reload. */
export interface SoilTestProblem {
  message: string;
  reload: boolean;
}

export interface SoilTestHistoryState {
  filter: SoilTestHistoryFilter;
  items: SoilTestReportSummary[];
  page: number;
  lastPage: number;
  loading: boolean;
  error: string;
}

/** The outcome of a results save; `errors` are the 422 field errors for the form. */
export interface ResultsOutcome {
  saved: boolean;
  errors?: Record<string, string[]>;
}

/**
 * Every Soil Test server call for one activity: the payload, a report in full,
 * history pages, uploads and results. A successful write updates the timeline
 * through `onSaved` and refreshes the payload. A failure keeps the farmer's
 * input and reports the problem; nothing is claimed as saved.
 */
export function useSoilTest(
  activityId: number,
  onSaved: (result: SoilTestSaveData) => void,
) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const [data, setData] = useState<SoilTestSmartAction | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [report, setReport] = useState<SoilTestReportDetail | null>(null);
  const [reportError, setReportError] = useState("");
  const [history, setHistory] = useState<SoilTestHistoryState>({
    filter: "all",
    items: [],
    page: 1,
    lastPage: 1,
    loading: false,
    error: "",
  });
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<SoilTestProblem | null>(null);
  // The newest report and history requests; a late answer to an older one is ignored.
  const reportRequest = useRef(0);
  const historyRequest = useRef(0);

  // Loads on open, on Retry and on Reload. A late answer for an old request is ignored.
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      setLoadError("");
      try {
        const result = await getSoilTestSmartAction(activityId);
        if (!active) return;
        if (result.success && result.data) setData(result.data);
        else setLoadError(result.message || t("loadFailed"));
      } catch {
        if (active) setLoadError(t("loadFailed"));
      }
    });
    return () => {
      active = false;
    };
  }, [activityId, attempt, t]);

  function reload() {
    setProblem(null);
    setData(null);
    setReport(null);
    setAttempt((count) => count + 1);
  }

  /** Loads the payload again while the screen stays, e.g. after leaving a report's reading. */
  function refresh() {
    setAttempt((count) => count + 1);
  }

  /** Loads one report in full (All Results, details, corrections); null when it failed. */
  async function openReport(
    reportId: number,
  ): Promise<SoilTestReportDetail | null> {
    const request = ++reportRequest.current;
    setReport(null);
    setReportError("");
    try {
      const result = await getSoilTestReport(activityId, reportId);
      if (request !== reportRequest.current) return null;
      if (result.success && result.data) {
        setReport(result.data);
        return result.data;
      }
      setReportError(result.message || t("loadFailed"));
    } catch {
      if (request === reportRequest.current) setReportError(t("loadFailed"));
    }
    return null;
  }

  /** Loads a history page; page 1 replaces the list, later pages are appended. */
  async function loadHistory(filter: SoilTestHistoryFilter, page = 1) {
    const request = ++historyRequest.current;
    setHistory((current) => ({
      ...current,
      filter,
      page,
      loading: true,
      error: "",
      items: page === 1 ? [] : current.items,
    }));
    try {
      const result = await getSoilTestHistory(activityId, filter, page);
      if (request !== historyRequest.current) return;
      const pageData = result.data;
      if (result.success && pageData)
        setHistory((current) => ({
          ...current,
          loading: false,
          lastPage: pageData.last_page,
          items:
            page === 1 ? pageData.items : [...current.items, ...pageData.items],
        }));
      else
        setHistory((current) => ({
          ...current,
          loading: false,
          error: result.message || t("loadFailed"),
        }));
    } catch {
      if (request === historyRequest.current)
        setHistory((current) => ({
          ...current,
          loading: false,
          error: t("loadFailed"),
        }));
    }
  }

  /** A successful write: the timeline applies the activity change; the dialog shows the new state. */
  function applied(result: SoilTestSaveData) {
    onSaved(result);
    setData(result.soil_test);
    setReport(result.report);
  }

  /**
   * Shows a failed write beside the buttons. Field errors (`results.<code>.*`)
   * appear under their fields instead; a 409 offers Reload.
   */
  function showProblem(result: ActionResult<unknown>) {
    const errors = Object.entries(result.errors ?? {});
    const conflict = Boolean(result.errors?.reload);
    const general = errors.find(
      ([key]) => key !== "reload" && !key.startsWith("results."),
    );
    if (!conflict && errors.length > 0 && !general) return;
    setProblem({
      message: conflict
        ? result.message
        : (general?.[1][0] ?? (result.message || t("saveFailed"))),
      reload: conflict,
    });
  }

  /**
   * Saves report pages one file per request, so each stays within the upload
   * limits: the first creates the report with the details (unless `reportId`
   * is given), the rest are added to it. It stops at the first failure and
   * returns the report id, so Retry adds the remaining pages to the same
   * report; each page keeps its Idempotency-Key, so none is saved twice.
   */
  async function uploadFiles(
    items: UploadItem[],
    options: {
      reportId: number | null;
      details: SoilTestCreateInput;
      shared: boolean;
    },
    onStatus: (id: string, status: UploadItem["status"]) => void,
  ): Promise<{ saved: boolean; reportId: number | null }> {
    if (saving) return { saved: false, reportId: options.reportId };
    setSaving(true);
    setProblem(null);
    let reportId = options.reportId;
    let current: UploadItem | null = null;
    try {
      for (const item of items) {
        if (item.status === "done") continue;
        current = item;
        onStatus(item.id, "uploading");
        const form = new FormData();
        form.append("files", item.file);
        const result =
          reportId === null
            ? await createSoilTestReport(
                activityId,
                options.details,
                form,
                item.key,
              )
            : await addSoilTestFiles(
                activityId,
                reportId,
                form,
                options.shared,
                item.key,
              );
        if (!result.success || !result.data) {
          onStatus(item.id, "failed");
          showProblem(result);
          return { saved: false, reportId };
        }
        onStatus(item.id, "done");
        reportId = result.data.report.id;
        applied(result.data);
      }
      toast.success(
        t(options.reportId === null ? "reportSaved" : "filesAdded"),
      );
      return { saved: true, reportId };
    } catch {
      if (current) onStatus(current.id, "failed");
      setProblem({ message: t("saveFailed"), reload: false });
      return { saved: false, reportId };
    } finally {
      setSaving(false);
    }
  }

  async function writeResults(
    request: () => Promise<ActionResult<SoilTestSaveData>>,
  ): Promise<ResultsOutcome> {
    if (saving) return { saved: false };
    setSaving(true);
    setProblem(null);
    try {
      const result = await request();
      if (!result.success || !result.data) {
        showProblem(result);
        return { saved: false, errors: result.errors };
      }
      applied(result.data);
      toast.success(result.message || t("reportSaved"));
      return { saved: true };
    } catch {
      setProblem({ message: t("saveFailed"), reload: false });
      return { saved: false };
    } finally {
      setSaving(false);
    }
  }

  /** A new report from manually entered results; `key` makes a repeated submit save once. */
  function saveNewResults(
    results: Record<string, SoilTestResultInput>,
    key: string,
  ) {
    return writeResults(() =>
      createSoilTestReport(activityId, { results }, new FormData(), key),
    );
  }

  /** Adds, corrects or removes results of a saved report. */
  function saveCorrection(reportId: number, input: SoilTestResultsInput) {
    return writeResults(() => saveSoilTestResults(activityId, reportId, input));
  }

  /** Verify & Save of a reading: the values the farmer checked become the report's results. */
  function confirmReading(
    reportId: number,
    input: SoilTestExtractionConfirmRequest,
  ): Promise<ResultsOutcome> {
    return writeConfirmation(reportId, () =>
      confirmSoilTestExtraction(activityId, reportId, input),
    );
  }

  async function writeConfirmation(
    reportId: number,
    request: () => Promise<ActionResult<SoilTestExtractionConfirmData>>,
  ): Promise<ResultsOutcome> {
    if (saving) return { saved: false };
    setSaving(true);
    setProblem(null);
    try {
      const result = await request();
      if (!result.success || !result.data) {
        showProblem(result);
        return { saved: false, errors: result.errors };
      }
      const { report: confirmedReport } = result.data;
      setReport(confirmedReport);
      setData((current) =>
        current?.displayed_report?.id === reportId
          ? { ...current, displayed_report: confirmedReport }
          : current,
      );
      if (history.items.length > 0) void loadHistory(history.filter);
      toast.success(result.message || t("toast.resultsVerified"));
      return { saved: true };
    } catch {
      setProblem({ message: t("saveFailed"), reload: false });
      return { saved: false };
    } finally {
      setSaving(false);
    }
  }

  return {
    data,
    loadError,
    reload,
    refresh,
    report,
    reportError,
    openReport,
    history,
    loadHistory,
    saving,
    problem,
    clearProblem: () => setProblem(null),
    uploadFiles,
    saveNewResults,
    saveCorrection,
    confirmReading,
  };
}
