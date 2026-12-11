"use client";
import { useEffect, useEffectEvent, useState } from "react";
import { useTranslations } from "next-intl";
import {
  getSoilTestExtraction,
  startSoilTestExtraction,
} from "@/actions/account/farm-crop-timeline";
import type {
  SoilTestExtractionState,
  SoilTestExtractionStatus,
} from "@/types/account/cropTimeline";

/** After this long the loader says reading goes on without the farmer. */
const SLOW_AFTER_MS = 3 * 60_000;
/** The longest wait between two polls, also after failed requests. */
const MAX_WAIT_MS = 30_000;

/** The reading is still running, so the loader keeps polling. */
export function isReading(status: SoilTestExtractionStatus) {
  return status === "pending" || status === "processing";
}

/**
 * The screen for a reading's state: the loader while it runs, the review once
 * values wait for the farmer (and the crop may change), the failure, or the
 * summary when the reading ended without values to check.
 */
export function readingScreen(
  state: SoilTestExtractionState,
):
  | "extraction-progress"
  | "extraction-review"
  | "extraction-failed"
  | "summary" {
  if (isReading(state.status)) return "extraction-progress";
  if (state.status === "review_required" && state.can_confirm)
    return "extraction-review";
  if (state.status === "failed") return "extraction-failed";
  return "summary";
}

/**
 * How long the loader waits before the next poll: every 3 s for the first
 * 30 s, then every 5 s, and every 10 s after 3 minutes. Each failed request
 * in a row (no connection) doubles the wait, up to 30 s.
 */
export function pollDelay(elapsedMs: number, failures: number): number {
  const base =
    elapsedMs < 30_000 ? 3_000 : elapsedMs < SLOW_AFTER_MS ? 5_000 : 10_000;
  return Math.min(base * 2 ** failures, MAX_WAIT_MS);
}

/**
 * The reading of Soil Test reports for one activity: loading a reading (to
 * resume it), starting an eligible legacy attempt or retrying a failed one,
 * and polling the report in `watchedReportId` while the loader shows it.
 *
 * Polling sends one request at a time, pauses while the browser tab is hidden,
 * ignores answers that arrive after it stopped, and stops when the reading
 * ends: `onSettled` gets that state. A failed request is not a failed reading:
 * it shows `connectionProblem` and polls again after a longer wait.
 */
export function useSoilTestExtraction(
  activityId: number,
  watchedReportId: number | null,
  onSettled: (state: SoilTestExtractionState) => void,
) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const [state, setState] = useState<SoilTestExtractionState | null>(null);
  const [slow, setSlow] = useState(false);
  const [connectionProblem, setConnectionProblem] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const settled = useEffectEvent(onSettled);

  useEffect(() => {
    if (watchedReportId === null) return;
    const reportId = watchedReportId;
    const startedAt = Date.now();
    let stopped = false;
    let inFlight = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function schedule() {
      const delay = pollDelay(Date.now() - startedAt, failures);
      timer = setTimeout(() => void poll(), delay);
    }

    async function poll() {
      // A hidden tab waits; it polls again as soon as it is shown.
      if (stopped || inFlight || document.hidden) return;
      inFlight = true;
      const result = await getSoilTestExtraction(activityId, reportId).catch(
        () => null,
      );
      inFlight = false;
      if (stopped) return;
      const next = result?.success ? result.data : undefined;
      failures = next ? 0 : failures + 1;
      setConnectionProblem(!next);
      setSlow(Date.now() - startedAt >= SLOW_AFTER_MS);
      if (next) setState(next);
      if (next && !isReading(next.status)) settled(next);
      else schedule();
    }

    function onVisibility() {
      if (document.hidden) return;
      clearTimeout(timer);
      void poll();
    }

    document.addEventListener("visibilitychange", onVisibility);
    schedule();
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [activityId, watchedReportId]);

  /** One report's reading as the backend has it now; null when it could not be loaded. */
  async function load(
    reportId: number,
  ): Promise<SoilTestExtractionState | null> {
    setBusy(true);
    setError("");
    try {
      const result = await getSoilTestExtraction(activityId, reportId);
      if (result.success && result.data) {
        setState(result.data);
        return result.data;
      }
      setError(result.message || t("loadFailed"));
    } catch {
      setError(t("loadFailed"));
    } finally {
      setBusy(false);
    }
    return null;
  }

  /** Starts an eligible attempt or retries a failure. Refusals keep the API's reason. */
  async function start(reportId: number): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      const result = await startSoilTestExtraction(activityId, reportId);
      if (result.success) return true;
      setError(
        result.errors?.extraction?.[0] ?? (result.message || t("saveFailed")),
      );
    } catch {
      setError(t("saveFailed"));
    } finally {
      setBusy(false);
    }
    return false;
  }

  return {
    state,
    slow,
    connectionProblem,
    busy,
    error,
    clearError: () => setError(""),
    load,
    start,
  };
}
