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
  getSoilReport,
  regenerateSoilReport,
} from "@/actions/account/farm-crop-timeline";
import type { ActionResult } from "@/types/api";
import type {
  SoilAssessmentTarget,
  SoilReport,
} from "@/types/account/cropTimeline";

/** What the report screen shows. */
export type SoilReportState =
  | { status: "loading" }
  | { status: "preparing" }
  | { status: "ready"; report: SoilReport }
  | { status: "loadFailed"; message: string }
  | { status: "createFailed"; message: string };

/**
 * How the screen starts: read the report, create it (Create report), or show
 * the failure that Save returned (the assessment itself is saved).
 */
export type SoilReportStart =
  { mode: "load" } | { mode: "create" } | { mode: "failed"; message: string };

/** `update` keeps the report on screen before it, to show again on failure. */
type Request =
  | { mode: "load" | "create"; attempt: number }
  | { mode: "update"; attempt: number; current: SoilReport };

const calls = {
  load: getSoilReport,
  create: generateSoilReport,
  update: regenerateSoilReport,
};

/**
 * Loads, creates or updates the soil report of one saved assessment. Use one
 * hook per assessment (key the screen by it). Only the latest request may
 * change the screen: a late answer after Retry, Try again or closing is
 * ignored, and clicks while a request runs do nothing.
 */
export function useSoilReport({
  target,
  assessmentId,
  start,
  onCreated,
}: {
  target: SoilAssessmentTarget;
  assessmentId: number;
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
    promise: Promise<ActionResult<SoilReport>>;
  } | null>(null);
  const created = useEffectEvent((report: SoilReport) => onCreated?.(report));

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
  const { type, id } = target;

  useEffect(() => {
    if (!request) return;
    let active = true;
    const { mode, attempt } = request;
    const key = `${type}:${id}:${assessmentId}:${mode}:${attempt}`;
    startTransition(async () => {
      if (pending.current?.key !== key)
        pending.current = {
          key,
          promise: calls[mode]({ type, id }, assessmentId),
        };
      const result = await pending.current.promise.catch(() => null);
      if (!active) return;
      if (request.mode === "update") return updated(result, request.current);
      if (result?.success && result.data) {
        setState({ status: "ready", report: result.data });
        if (mode === "create") created(result.data);
      } else
        setState({
          status: mode === "create" ? "createFailed" : "loadFailed",
          message: result?.message ?? "",
        });
    });
    return () => {
      active = false;
    };
  }, [type, id, assessmentId, request]);

  const working = state.status === "loading" || state.status === "preparing";

  function send(mode: "load" | "create") {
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
    /** Retry after a failed load. */
    reload: () => send("load"),
    /** Create report, or Try again after a failed one. */
    create: () => send("create"),
    update,
  };
}
