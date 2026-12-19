"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  SoilTestParameter,
  SoilTestReportDetail,
} from "@/types/account/cropTimeline";
import {
  blankDrafts,
  draftsFromExtraction,
  draftsFromReport,
  extractionWarnings,
  filledCount,
  hasChanges,
  hasMoreValues,
  resultErrors,
  reviewedResults,
  type ResultDraft,
  type ResultDrafts,
} from "../../../../_components/smart-actions/soil-test/soilTestForm";
import {
  fileProblem,
  uploadItem,
  type UploadItem,
  type UploadLimits,
} from "../../../../_components/smart-actions/soil-test/soilTestFiles";
import type { ResultsBanner } from "../../../../_components/smart-actions/soil-test/SoilTestResultsForm";
import type { UploadDetails } from "../../../../_components/smart-actions/soil-test/SoilTestUploadForm";

const noDetails: UploadDetails = { testDate: "", laboratory: "" };

const revoke = (items: UploadItem[]) =>
  items.forEach(
    (item) => item.previewUrl && URL.revokeObjectURL(item.previewUrl),
  );

/**
 * The Upload form: the one chosen report file (with its preview and upload
 * state), the optional details, and the report it goes to (`reportId`, set
 * once the file created it). Local previews are released when the file is
 * removed or replaced and when the dialog closes.
 */
export function useUploadForm() {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const [items, setItems] = useState<UploadItem[]>([]);
  const [details, setDetails] = useState<UploadDetails>(noDetails);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [reportId, setReportId] = useState<number | null>(null);
  const [problem, setProblem] = useState("");
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => () => revoke(itemsRef.current), []);

  /** A fresh form for a new report (`target` null) or for attaching a file to `target`. */
  function reset(target: number | null) {
    revoke(items);
    setItems([]);
    setDetails(noDetails);
    setDetailsOpen(false);
    setReportId(target);
    setProblem("");
  }

  /**
   * Chooses the report file after checking its type and size. A report has
   * one file (a photo or a PDF), so a new choice replaces the one waiting.
   */
  function add(files: File[], limits: UploadLimits) {
    const file = files[0];
    if (!file) return;
    const reason = fileProblem(file, limits);
    if (reason) {
      setProblem(
        reason === "type"
          ? t("fileType")
          : t("fileSize", { max: Math.round(limits.max_file_kb / 1024) }),
      );
      return;
    }
    setProblem("");
    revoke(items);
    setItems([uploadItem(file)]);
  }

  function remove(id: string) {
    revoke(items.filter((item) => item.id === id));
    setItems((current) => current.filter((item) => item.id !== id));
  }

  function setStatus(id: string, status: UploadItem["status"]) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, status } : item)),
    );
  }

  /** Pages not saved yet: something to save, and something to lose on close. */
  const pending = items.filter((item) => item.status !== "done").length;
  return {
    items,
    details,
    setDetails,
    detailsOpen,
    toggleDetails: () => setDetailsOpen((open) => !open),
    reportId,
    setReportId,
    problem,
    reset,
    add,
    remove,
    setStatus,
    pending,
  };
}

/**
 * The results form: the values being typed (`drafts`), the saved values
 * (`saved`), what Confirm & Save sends for a saved report (`review`), and the
 * 422 errors per parameter. The same form enters a new report, corrects a
 * saved one and checks values read from the report file: those start as
 * drafts over the saved values, with the API's warnings and `attemptId`.
 */
export function useResultsForm() {
  const [drafts, setDrafts] = useState<ResultDrafts>({});
  const [saved, setSaved] = useState<ResultDrafts>({});
  const [ready, setReady] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  // The Idempotency-Key of a new manual report, kept for retries of the same form.
  const [key, setKey] = useState("");
  const [warnings, setWarnings] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<ResultsBanner | null>(null);
  // The reading being checked; Confirm & Save sends it.
  const [attemptId, setAttemptId] = useState<string | null>(null);

  /**
   * Starts the form: blank for a new report, or the saved values of `report`.
   * With `reading`, the values read from its file are filled in to check.
   */
  function start(
    parameters: SoilTestParameter[],
    report: SoilTestReportDetail | null,
    options: { reading?: boolean; banner?: ResultsBanner | null } = {},
  ) {
    const initial = report
      ? draftsFromReport(parameters, report)
      : blankDrafts(parameters);
    const reading = Boolean(options.reading && report);
    const filled =
      reading && report ? draftsFromExtraction(parameters, report) : initial;
    setDrafts(filled);
    setSaved(initial);
    setMoreOpen(hasMoreValues(parameters, filled));
    setErrors({});
    setFormError("");
    setKey(crypto.randomUUID());
    setWarnings(reading && report ? extractionWarnings(report.extraction) : {});
    setAttemptId(reading ? (report?.extraction.attempt_id ?? null) : null);
    setBanner(options.banner ?? null);
    setReady(true);
  }

  /** A changed field loses the warning about what was read. */
  function change(code: string, draft: ResultDraft) {
    setDrafts((current) => ({ ...current, [code]: draft }));
    setWarnings((current) => {
      if (!(code in current)) return current;
      const rest = { ...current };
      delete rest[code];
      return rest;
    });
  }

  /** Shows a failed save's errors: under each parameter, and a general one (e.g. "keep one result"). */
  function failed(fieldErrors?: Record<string, string[]>) {
    setErrors(resultErrors(fieldErrors));
    setFormError(fieldErrors?.results?.[0] ?? "");
  }

  return {
    drafts,
    ready,
    setReady,
    moreOpen,
    toggleMore: () => setMoreOpen((open) => !open),
    errors,
    warnings,
    banner,
    attemptId,
    formError,
    key,
    start,
    change,
    failed,
    review: reviewedResults(saved, drafts),
    filled: filledCount(drafts),
    dirty: hasChanges(saved, drafts),
  };
}
