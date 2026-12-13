"use client";
import {
  startTransition,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  generateSoilReport,
  getSoilHealthReport,
  getSoilReport,
  regenerateSoilReport,
  updateSoilHealthReport,
} from "@/actions/account/farm-crop-timeline";
import type { ActionResult } from "@/types/api";
import type {
  SoilAssessmentTarget,
  SoilHealthReportTarget,
  SoilReport,
} from "@/types/account/cropTimeline";

/** What the report screen shows. */
export type SoilReportState =
  | { status: "loading" }
  | { status: "preparing" }
  | { status: "ready"; report: SoilReport }
  | { status: "loadFailed"; message: string }
  | { status: "createFailed"; message: string }
  /** The saved assessment has no report yet (404): offer Create report. */
  | { status: "missing" };

/**
 * How the screen starts: read the report, create it (Create report), or show
 * the failure that Save returned (the assessment itself is saved).
 */
export type SoilReportStart =
  { mode: "load" } | { mode: "create" } | { mode: "failed"; message: string };

/**
 * Which report: one saved assessment's, or the current one of a crop or farm
 * (saved, or built from the latest information each time it is read).
 */
export type SoilReportSource =
  | { kind: "assessment"; target: SoilAssessmentTarget; assessmentId: number }
  | { kind: "current"; target: SoilHealthReportTarget };

type Mode = "load" | "create" | "update";

/** `update` keeps the report on screen before it, to show again on failure. */
type Request =
  | { mode: "load" | "create"; attempt: number }
  | { mode: "update"; attempt: number; current: SoilReport };

/** One request's answer; `missing`: an assessment without a report (404). */
type Result = ActionResult<SoilReport> & { missing?: boolean };

/** The server action of one request. A current report is never created: reading it never fails for "no report". */
function send(source: SoilReportSource, mode: Mode): Promise<Result> {
  if (source.kind === "current")
    return mode === "update"
      ? updateSoilHealthReport(source.target)
      : getSoilHealthReport(source.target);
  const { target, assessmentId } = source;
  if (mode === "update") return regenerateSoilReport(target, assessmentId);
  return mode === "create"
    ? generateSoilReport(target, assessmentId)
    : getSoilReport(target, assessmentId);
}

/** One key per report, so a new source starts again. */
export function soilReportKey(source: SoilReportSource): string {
  const { type, id } = source.target;
  return source.kind === "current"
    ? `current:${type}:${id}`
    : `${type}:${id}:${source.assessmentId}`;
}

/**
 * Loads, creates or updates one soil report. Use one hook per report (key the
 * screen by it). Only the latest request may change the screen: a late
 * answer after Retry, Try again or closing is ignored, and clicks while a
 * request runs do nothing.
 */
export function useSoilReport({
  source,
  start,
  onCreated,
}: {
  source: SoilReportSource;
  start: SoilReportStart;
  /** A report was created or updated; summaries elsewhere may be out of date. */
  onCreated?: (report: SoilReport) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const [state, setState] = useState<SoilReportState>(() =>
    start.mode === "failed"
      ? { status: "createFailed", message: start.message }
      : { status: start.mode === "create" ? "preparing" : "loading" },
  );
  const [request, setRequest] = useState<Request | null>(() =>
    start.mode === "failed" ? null : { mode: start.mode, attempt: 0 },
  );
  // Development renders effects twice; both runs share one request so a
  // report is never created twice.
  const pending = useRef<{
    key: string;
    promise: Promise<Result>;
  } | null>(null);
  const created = useEffectEvent((report: SoilReport) => onCreated?.(report));
  const call = useEffectEvent((mode: Mode) => send(source, mode));

  /**
   * Update report: show the returned report, or keep the current one after a
   * failure. A new version has a new id; only then do summaries reload.
   */
  const updated = useEffectEvent(
    (result: ActionResult<SoilReport> | null, current: SoilReport) => {
      const next = result?.success ? result.data : undefined;
      setState({ status: "ready", report: next ?? current });
      if (!next) {
        toast.error(result?.message || t("updateFailed"));
        return;
      }
      const changed = next.id !== current.id;
      toast.success(
        result?.message || t(changed ? "reportUpdated" : "reportUpToDate"),
      );
      if (changed) created(next);
    },
  );
  const reportKey = soilReportKey(source);

  useEffect(() => {
    if (!request) return;
    let active = true;
    const { mode, attempt } = request;
    const key = `${reportKey}:${mode}:${attempt}`;
    startTransition(async () => {
      if (pending.current?.key !== key)
        pending.current = { key, promise: call(mode) };
      const result = await pending.current.promise.catch(() => null);
      if (!active) return;
      if (request.mode === "update") return updated(result, request.current);
      if (result?.success && result.data) {
        setState({ status: "ready", report: result.data });
        if (mode === "create") created(result.data);
      } else if (mode === "load" && result?.missing)
        setState({ status: "missing" });
      else
        setState({
          status: mode === "create" ? "createFailed" : "loadFailed",
          message: result?.message ?? "",
        });
    });
    return () => {
      active = false;
    };
  }, [reportKey, request]);

  const working = state.status === "loading" || state.status === "preparing";

  function begin(mode: "load" | "create") {
    if (working) return;
    setState({ status: mode === "create" ? "preparing" : "loading" });
    setRequest((current) => ({ mode, attempt: (current?.attempt ?? 0) + 1 }));
  }

  /** Update report: Preparing, then the returned report. */
  function update() {
    if (state.status !== "ready") return;
    const current = state.report;
    setState({ status: "preparing" });
    setRequest((last) => ({
      mode: "update",
      attempt: (last?.attempt ?? 0) + 1,
      current,
    }));
  }

  return {
    state:
      state.status === "loadFailed" || state.status === "createFailed"
        ? { ...state, message: state.message || t(state.status) }
        : state,
    working,
    /** Retry after a failed load, and Refresh of a live report. */
    reload: () => begin("load"),
    /** Create report (no report yet), or Try again after a failed one. */
    create: () => begin("create"),
    update,
  };
}
