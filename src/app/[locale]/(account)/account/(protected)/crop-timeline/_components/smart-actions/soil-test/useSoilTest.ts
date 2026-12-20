"use client";
import { startTransition, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  addSoilTestFiles,
  createSoilTestReport,
  deleteSoilTestReport,
  getSoilTestHistory,
  getSoilTestReport,
  loadSoilTest,
  readSoilTestReport,
  saveSoilTestResults,
} from "@/actions/account/farm-crop-timeline";
import type {
  ActivityMutationData,
  SoilTestCreateInput,
  SoilTestDeleteData,
  SoilTestHistoryFilter,
  SoilTestHistoryItem,
  SoilTestParameter,
  SoilTestReportDetail,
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

/**
 * What reading a report gave:
 * - `report`: the report with its `extraction` (values to check, or why it failed);
 *   `busy` when another request was reading it, so its stored reading was fetched;
 * - `failed`: no answer (a network error or a timeout); the report stays saved;
 * - `readOnly`: the crop can no longer be changed;
 * - `notRead`: the report cannot be read; `message` is the API's reason;
 * - `discarded`: the reading showed the upload is not a clear soil test
 *   report, so the backend deleted it; `message` is the API's.
 */
export type SoilTestReadOutcome =
  | { kind: "report"; report: SoilTestReportDetail; busy: boolean }
  | { kind: "failed" }
  | { kind: "readOnly" }
  | { kind: "notRead"; message: string }
  | { kind: "discarded"; message: string };

/** The history list: pages loaded so far of `total` reports. */
export interface SoilTestHistoryState {
  filter: SoilTestHistoryFilter;
  items: SoilTestHistoryItem[];
  page: number;
  total: number;
  loading: boolean;
  error: string;
}

// A 409 that refuses the delete for good: the list is reloaded to show why.
const deleteBlockers = ["other_crop", "historical_crop", "read_only"];

/** The outcome of a results save; `errors` are the 422 field errors for the form. */
export interface ResultsOutcome {
  saved: boolean;
  errors?: Record<string, string[]>;
}

/**
 * Every Soil Test server call for one activity: the payload, the parameters of
 * the farm's state (kept while the dialog is open), a report in full, history
 * pages, uploads, results and deletes. A successful write updates the timeline
 * through `onSaved` and refreshes the payload. A failure keeps the farmer's
 * input and reports the problem; nothing is claimed as saved.
 */
export function useSoilTest(
  activityId: number,
  stateId: number | null,
  onSaved: (result: ActivityMutationData) => void,
) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const [data, setData] = useState<SoilTestSmartAction | null>(null);
  const [parameters, setParameters] = useState<SoilTestParameter[] | null>(
    null,
  );
  const [loadError, setLoadError] = useState("");
  // What the next load fetches; a new object starts it.
  const [parts, setParts] = useState({ payload: true, options: true });
  const [report, setReport] = useState<SoilTestReportDetail | null>(null);
  const [reportError, setReportError] = useState("");
  const [history, setHistory] = useState<SoilTestHistoryState>({
    filter: "all",
    items: [],
    page: 1,
    total: 0,
    loading: false,
    error: "",
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Reading a report file: the full-screen loader shows and nothing can be closed.
  const [reading, setReading] = useState(false);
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
        const { payload, options } = await loadSoilTest(
          activityId,
          stateId,
          parts,
        );
        if (!active) return;
        if (payload?.success && payload.data) setData(payload.data);
        if (options?.success && options.data)
          setParameters(options.data.parameters);
        const failed = [payload, options].find(
          (result) => result && !(result.success && result.data),
        );
        if (failed) setLoadError(failed.message || t("loadFailed"));
      } catch {
        if (active) setLoadError(t("loadFailed"));
      }
    });
    return () => {
      active = false;
    };
  }, [activityId, stateId, parts, t]);

  /** After a failed load: fetches only what is still missing. */
  function retry() {
    setParts({ payload: !data, options: !parameters });
  }

  /** After a 409: fetches the payload again; the parameters stay. */
  function reload() {
    setProblem(null);
    setData(null);
    setReport(null);
    setParts({ payload: true, options: !parameters });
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
          total: pageData.total,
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
   * A report is gone (deleted, or discarded after its reading): the timeline
   * applies the activity, the dialog shows the payload and page 1 of `filter`.
   */
  function removed(
    result: SoilTestDeleteData,
    reportId: number,
    filter: SoilTestHistoryFilter,
  ) {
    onSaved(result);
    setData(result.soil_test);
    setReport((current) => (current?.id === reportId ? null : current));
    // A history page still loading is older than this answer.
    historyRequest.current++;
    setHistory({
      filter,
      items: result.history.items,
      page: 1,
      total: result.history.pagination.total,
      loading: false,
      error: "",
    });
  }

  /**
   * Deletes a report from the history list. The response carries the activity
   * change, the refreshed payload and page 1 of the list shown, so nothing is
   * fetched again. A blocker or a 404 shows the API's message and reloads the
   * list; a stale or busy report offers Reload beside the buttons. Returns
   * whether the report was deleted.
   */
  async function deleteReport(item: SoilTestHistoryItem): Promise<boolean> {
    const filter = history.filter;
    setDeleting(true);
    setProblem(null);
    try {
      const result = await deleteSoilTestReport(activityId, item.id, {
        expected_updated_at: item.updated_at,
        filter,
      });
      const deleted = result.data;
      if (result.success && deleted) {
        removed(deleted, item.id, filter);
        toast.success(result.message);
        return true;
      }
      const reason = result.errors?.reload?.[0];
      if (reason && !deleteBlockers.includes(reason)) {
        showProblem(result);
        return false;
      }
      toast.error(result.message || t("deleteFailed"));
      if (reason || result.errors?.report?.includes("not_found"))
        void loadHistory(filter);
    } catch {
      toast.error(`${t("deleteFailed")} ${t("deleteFailedOther")}`);
    } finally {
      setDeleting(false);
    }
    return false;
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
   * `report` is the report as last saved, with whether it can be read.
   * `refused`: the API refused the file (422 on `files`, e.g. a photo too
   * small to read); nothing was saved and the reason is shown on the screen.
   */
  async function uploadFiles(
    items: UploadItem[],
    options: {
      reportId: number | null;
      details: SoilTestCreateInput;
      shared: boolean;
    },
    onStatus: (id: string, status: UploadItem["status"]) => void,
  ): Promise<{
    saved: boolean;
    reportId: number | null;
    report?: SoilTestReportDetail;
    /** The success message, kept for after the read when one follows. */
    announce?: string;
    refused?: string;
  }> {
    if (saving) return { saved: false, reportId: options.reportId };
    setSaving(true);
    setProblem(null);
    let reportId = options.reportId;
    let report: SoilTestReportDetail | undefined;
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
          const refused = Object.entries(result.errors ?? {}).find(
            ([key]) => key === "files" || key.startsWith("files."),
          )?.[1][0];
          if (refused) return { saved: false, reportId, refused };
          showProblem(result);
          return { saved: false, reportId };
        }
        onStatus(item.id, "done");
        reportId = result.data.report.id;
        report = result.data.report;
        applied(result.data);
      }
      const message = t(
        options.reportId === null ? "reportSaved" : "filesAdded",
      );
      // A read follows behind the full-screen loader, which would hide the
      // toast: readReport shows it once the loader closes.
      if (report?.extraction?.available)
        return { saved: true, reportId, report, announce: message };
      toast.success(message);
      return { saved: true, reportId, report };
    } catch {
      if (current) onStatus(current.id, "failed");
      setProblem({ message: t("saveFailed"), reload: false });
      return { saved: false, reportId };
    } finally {
      setSaving(false);
    }
  }

  /**
   * Reads the values from a saved report's file. When another request is
   * already reading it (409 `extraction_busy`), the report is fetched once and
   * its stored reading used. The report is already saved whatever happens,
   * so `announce` (the save's success message) shows once the read ends,
   * unless the reading discarded the upload: then nothing was saved.
   */
  async function readReport(
    reportId: number,
    announce?: string,
  ): Promise<SoilTestReadOutcome> {
    setReading(true);
    setProblem(null);
    let saved = true;
    try {
      const result = await readSoilTestReport(activityId, reportId);
      if (result.discarded) {
        saved = false;
        removed(result.discarded, reportId, "all");
        return { kind: "discarded", message: result.message };
      }
      const reason = result.errors?.reload?.[0];
      if (reason === "read_only") return { kind: "readOnly" };
      if (!result.success && result.errors?.extraction)
        return { kind: "notRead", message: result.errors.extraction[0] };
      const busy = reason === "extraction_busy";
      const detail = busy
        ? await openReport(reportId)
        : result.success
          ? (result.data ?? null)
          : null;
      if (!detail) return { kind: "failed" };
      setReport(detail);
      return { kind: "report", report: detail, busy };
    } catch {
      return { kind: "failed" };
    } finally {
      setReading(false);
      if (announce && saved) toast.success(announce);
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

  return {
    data,
    parameters,
    loadError,
    retry,
    reload,
    report,
    reportError,
    openReport,
    history,
    loadHistory,
    deleting,
    deleteReport,
    saving,
    reading,
    problem,
    clearProblem: () => setProblem(null),
    uploadFiles,
    readReport,
    saveNewResults,
    saveCorrection,
  };
}
