"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  SoilTestParameter,
  SoilTestReportDetail,
} from "@/types/account/cropTimeline";
import {
  blankDrafts,
  changedResults,
  draftsFromReport,
  filledCount,
  hasMoreValues,
  resultErrors,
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
 * The same form enters a new report and corrects a saved one.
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

  /** Starts the form: blank for a new report, or the saved values of `report`. */
  function start(
    parameters: SoilTestParameter[],
    report: SoilTestReportDetail | null,
  ) {
    const initial = report
      ? draftsFromReport(parameters, report)
      : blankDrafts(parameters);
    setDrafts(initial);
    setSaved(initial);
    setMoreOpen(hasMoreValues(parameters, initial));
    setErrors({});
    setFormError("");
    setKey(crypto.randomUUID());
    setReady(true);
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
    change,
    failed,
    changes,
    filled: filledCount(drafts),
    dirty: Object.keys(changes.results).length > 0,
  };
}
