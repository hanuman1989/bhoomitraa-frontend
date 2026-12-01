"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  SoilTestExtractionCandidate,
  SoilTestExtractionMetadata,
  SoilTestParameter,
  SoilTestReportDetail,
} from "@/types/account/cropTimeline";
import {
  blankDrafts,
  changedResults,
  detailsErrors,
  detailsFromReading,
  draftsFromReading,
  draftsFromReport,
  filledCount,
  hasMoreValues,
  resultErrors,
  type ReportDetailsDraft,
  type ResultDraft,
  type ResultDrafts,
} from "../../../../_components/smart-actions/soil-test/soilTestForm";
import {
  fileProblem,
  uploadItem,
  type UploadItem,
  type UploadLimits,
} from "../../../../_components/smart-actions/soil-test/soilTestFiles";
import type { UploadDetails } from "../../../../_components/smart-actions/soil-test/SoilTestUploadForm";

const noDetails: UploadDetails = { testDate: "", laboratory: "" };

const revoke = (items: UploadItem[]) =>
  items.forEach(
    (item) => item.previewUrl && URL.revokeObjectURL(item.previewUrl),
  );

/**
 * The Upload form: the chosen pages (with their previews and upload state),
 * the optional details, and the report the pages go to (`reportId`, set after
 * the first page created it). Local previews are released when pages are
 * removed and when the dialog closes.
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

  /** A fresh form for a new report (`target` null) or for adding pages to `target`. */
  function reset(target: number | null) {
    revoke(items);
    setItems([]);
    setDetails(noDetails);
    setDetailsOpen(false);
    setReportId(target);
    setProblem("");
  }

  /** Adds chosen files after checking type, size and the page limit (`saved` pages already on the report). */
  function add(files: File[], limits: UploadLimits, saved: number) {
    setProblem("");
    const accepted: UploadItem[] = [];
    let count = saved + items.filter((item) => item.status !== "done").length;
    for (const file of files) {
      if (count >= limits.max_files) {
        setProblem(t("fileLimit", { max: limits.max_files }));
        break;
      }
      const reason = fileProblem(file, limits);
      if (reason) {
        setProblem(
          reason === "type"
            ? t("fileType")
            : t("fileSize", { max: Math.round(limits.max_file_kb / 1024) }),
        );
        continue;
      }
      accepted.push(uploadItem(file));
      count += 1;
    }
    setItems((current) => [...current, ...accepted]);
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
 * The results form: the values being typed (`drafts`), the values it started
 * from (`saved`), what Save would change, and the 422 errors per parameter.
 * The same form enters a new report, corrects a saved one and reviews the
 * values read from a report.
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

  function begin(initial: ResultDrafts, moreOpen: boolean) {
    setDrafts(initial);
    setSaved(initial);
    setMoreOpen(moreOpen);
    setErrors({});
    setFormError("");
    setKey(crypto.randomUUID());
    setReady(true);
  }

  /** Starts the form: blank for a new report, or the saved values of `report`. */
  function start(
    parameters: SoilTestParameter[],
    report: SoilTestReportDetail | null,
  ) {
    const initial = report
      ? draftsFromReport(parameters, report)
      : blankDrafts(parameters);
    begin(initial, hasMoreValues(parameters, initial));
  }

  /**
   * Starts the review: the values read from the report. More Parameters opens
   * when anything was read there, even a value that could not be read clearly.
   */
  function startReading(
    parameters: SoilTestParameter[],
    candidates: SoilTestExtractionCandidate[],
  ) {
    const read = new Set(candidates.map((item) => item.parameter_code));
    begin(
      draftsFromReading(parameters, candidates),
      parameters.some(
        (parameter) => parameter.group === "more" && read.has(parameter.code),
      ),
    );
  }

  function change(code: string, draft: ResultDraft) {
    setDrafts((current) => ({ ...current, [code]: draft }));
  }

  /** Shows a failed save's errors: under each parameter, and a general one (e.g. "keep one result"). */
  function failed(fieldErrors?: Record<string, string[]>) {
    setErrors(resultErrors(fieldErrors));
    setFormError(fieldErrors?.results?.[0] ?? "");
  }

  const changes = changedResults(saved, drafts);
  return {
    drafts,
    ready,
    setReady,
    moreOpen,
    toggleMore: () => setMoreOpen((open) => !open),
    errors,
    formError,
    key,
    start,
    startReading,
    change,
    failed,
    changes,
    filled: filledCount(drafts),
    dirty: Object.keys(changes.results).length > 0,
  };
}

/**
 * The report details of the review form: what the reading found, folded away
 * and editable, with 422 errors per detail. A failed save opens the fold so
 * its errors are seen.
 */
export function useReviewDetails() {
  const [details, setDetails] = useState(() => detailsFromReading(null));
  const [initial, setInitial] = useState(details);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<keyof ReportDetailsDraft, string>>
  >({});

  function start(metadata: SoilTestExtractionMetadata | null) {
    const read = detailsFromReading(metadata);
    setDetails(read);
    setInitial(read);
    setOpen(false);
    setErrors({});
  }

  function failed(fieldErrors?: Record<string, string[]>) {
    const next = detailsErrors(fieldErrors);
    setErrors(next);
    if (Object.values(next).some(Boolean)) setOpen(true);
  }

  return {
    details,
    setDetails,
    open,
    toggle: () => setOpen((value) => !value),
    errors,
    start,
    failed,
    /** The reading found at least one detail. */
    fromReport: Object.values(initial).some(Boolean),
    dirty: (Object.keys(details) as (keyof ReportDetailsDraft)[]).some(
      (key) => details[key] !== initial[key],
    ),
  };
}
