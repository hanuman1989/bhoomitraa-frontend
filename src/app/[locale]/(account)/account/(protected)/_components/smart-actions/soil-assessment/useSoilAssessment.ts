"use client";
import {
  startTransition,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  discardSoilAssessmentDraft,
  finalizeSoilAssessment,
  getSoilAssessmentSmartAction,
  removeSoilAssessmentPhoto,
  saveSoilAssessmentProgress,
  saveSoilAssessmentStep,
  startSoilAssessmentDraft,
  uploadSoilAssessmentPhoto,
} from "@/actions/account/farm-crop-timeline";
import type { ActionResult } from "@/types/api";
import type {
  SoilAssessmentDraft,
  SoilAssessmentFinalizeData,
  SoilAssessmentSaved,
  SoilAssessmentSmartAction,
  SoilAssessmentTarget,
  SoilPhoto,
} from "@/types/account/cropTimeline";
import {
  REVIEW_STEP,
  answerOn,
  currentQuestion,
  hasUnsavedChanges,
  hasUnsavedChoice,
  hasUnsavedNotes,
  soilAssessmentReducer,
} from "./soilAssessmentWizard";

/** The write in progress; buttons are disabled meanwhile. */
type Busy = "step" | "progress" | "photo" | "save" | "discard";

/** A failed write, shown above the footer buttons. `reload`: the draft changed elsewhere (409). */
export interface SoilProblem {
  message: string;
  reload: boolean;
}

export type SoilAssessmentActions = ReturnType<
  typeof useSoilAssessment
>["actions"];

/**
 * Loads the Soil Assessment of an activity or a whole farm and saves it step
 * by step to the server draft, so closing and reopening resumes where the
 * farmer stopped. One write runs at a time. A failed write keeps the step and
 * the choice on screen and reports the problem; nothing is claimed as saved.
 */
export function useSoilAssessment(
  target: SoilAssessmentTarget,
  onSaved?: (result: SoilAssessmentFinalizeData | SoilAssessmentSaved) => void,
) {
  const ts = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const [wizard, dispatch] = useReducer(soilAssessmentReducer, null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [problem, setProblem] = useState<SoilProblem | null>(null);
  const busyRef = useRef(false);
  // The draft as the server last returned it. Writes read it rather than the
  // rendered state: several photos upload back to back before React re-renders.
  const draftRef = useRef<SoilAssessmentDraft | null>(null);
  // Only the first load says that an unfinished assessment was restored.
  const opened = useRef(false);
  const { type, id } = target;

  // Loads on open, on Retry and on Reload. A late answer for an old request is ignored.
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      setLoadError("");
      try {
        const result = await getSoilAssessmentSmartAction({ type, id });
        if (!active) return;
        if (result.success && result.data) {
          draftRef.current = result.data.draft;
          dispatch({
            type: "loaded",
            payload: result.data,
            restored: !opened.current,
          });
          opened.current = true;
        } else setLoadError(result.message || ts("loadFailed"));
      } catch {
        if (active) setLoadError(ts("loadFailed"));
      }
    });
    return () => {
      active = false;
    };
  }, [type, id, attempt, ts]);

  function reload() {
    setProblem(null);
    setAttempt((count) => count + 1);
  }

  function report(result: ActionResult<unknown>): null {
    const reload = Boolean(result.errors?.reload);
    // Validation messages say what to fix; a 409 names only a reason code.
    const details = reload
      ? []
      : [...new Set(Object.values(result.errors ?? {}).flat())];
    setProblem({
      message: details.join(" ") || result.message || ts("saveFailed"),
      reload,
    });
    return null;
  }

  /** Runs one write on the open draft, creating the draft first for a new assessment. */
  async function write<T>(
    kind: Busy,
    request: (draft: SoilAssessmentDraft) => Promise<ActionResult<T>>,
  ): Promise<{ data: T; message: string } | null> {
    if (busyRef.current) return null;
    busyRef.current = true;
    setBusy(kind);
    setProblem(null);
    try {
      let draft = draftRef.current;
      if (!draft) {
        const started = await startSoilAssessmentDraft(target);
        if (!started.success || !started.data) return report(started);
        draft = draftRef.current = started.data;
      }
      const result = await request(draft);
      if (!result.success || !result.data) return report(result);
      return { data: result.data, message: result.message };
    } catch {
      setProblem({ message: ts("saveFailed"), reload: false });
      return null;
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  /** Keeps the draft a write returned; `move` goes to the step the server returns. */
  function remember(draft: SoilAssessmentDraft, move: boolean) {
    draftRef.current = draft;
    dispatch({ type: "saved", draft, move });
  }

  /** Next and Skip: saves the question, then shows the step the server returns. */
  async function saveStep(status: "answered" | "skipped") {
    const question = wizard && currentQuestion(wizard);
    if (!wizard || !question) return;
    const { value, reuse } = answerOn(wizard, wizard.step);
    const result = await write("step", (draft) =>
      saveSoilAssessmentStep(target, draft.id, question.step, {
        revision: draft.revision,
        status,
        ...(status === "answered" && {
          answer: value,
          reused_previous: reuse.reused,
          // Steps 5–6: whether the farmer confirmed or changed the previous condition.
          ...(question.confirmation !== null && {
            condition_confirmed: reuse.confirmed,
          }),
        }),
        // A question opened from Review goes back to Review.
        ...(wizard.returnToReview && { next_step: REVIEW_STEP }),
      }),
    );
    if (result) remember(result.data, true);
  }

  /** Saves the step on screen with its unsaved choice and notes. Nothing is marked answered. */
  async function checkpoint(): Promise<boolean> {
    if (!wizard) return false;
    const state = wizard;
    const result = await write("progress", (draft) =>
      saveSoilAssessmentProgress(target, draft.id, {
        revision: draft.revision,
        current_step: state.step,
        ...(hasUnsavedChoice(state) && {
          selection: answerOn(state, state.step).value,
        }),
        ...(hasUnsavedNotes(state) && { notes: state.notes.trim() || null }),
      }),
    );
    if (result) remember(result.data, false);
    return result !== null;
  }

  /** Previous, the stepper and Edit on Review. Unsaved changes are checkpointed first. */
  async function goTo(step: number, fromReview = false) {
    if (!wizard || busyRef.current || step === wizard.step) return;
    if (hasUnsavedChanges(wizard) && !(await checkpoint())) return;
    dispatch({ type: "goTo", step, fromReview });
  }

  async function uploadPhoto(file: File): Promise<boolean> {
    const result = await write("photo", (draft) => {
      const form = new FormData();
      form.append("revision", String(draft.revision));
      form.append("photo", file);
      return uploadSoilAssessmentPhoto(target, draft.id, form);
    });
    if (result) remember(result.data, false);
    return result !== null;
  }

  async function removePhoto(photo: SoilPhoto) {
    if (!draftRef.current) return;
    const result = await write("photo", (draft) =>
      removeSoilAssessmentPhoto(target, draft.id, photo.id),
    );
    if (result) remember(result.data, false);
  }

  /** Save on Review: saves typed notes, finalizes, then shows the saved summary. */
  async function save() {
    if (!wizard || !draftRef.current) return;
    if (hasUnsavedNotes(wizard) && !(await checkpoint())) return;
    // Reloaded in the same write, so New Assessment starts from the assessment just saved.
    let fresh = null as SoilAssessmentSmartAction | null;
    const result = await write("save", async (draft) => {
      const saved = await finalizeSoilAssessment(
        target,
        draft.id,
        draft.revision,
      );
      if (saved.success)
        fresh =
          (await getSoilAssessmentSmartAction(target).catch(() => null))
            ?.data ?? null;
      return saved;
    });
    if (!result) return;
    onSaved?.(result.data);
    toast.success(result.message || ts("savedToast"));
    draftRef.current = null;
    dispatch(
      fresh
        ? { type: "loaded", payload: fresh, restored: false }
        : { type: "finalized", record: result.data.soil_assessment },
    );
  }

  /** Discards the unfinished assessment; saved assessments stay. */
  async function discard() {
    if (!draftRef.current) return;
    const result = await write("discard", (draft) =>
      discardSoilAssessmentDraft(target, draft.id),
    );
    if (!result) return;
    draftRef.current = result.data.draft;
    dispatch({ type: "loaded", payload: result.data, restored: false });
    toast.success(result.message || ts("discarded"));
  }

  function newAssessment() {
    draftRef.current = null;
    dispatch({ type: "newAssessment" });
  }

  return {
    wizard,
    loadError,
    busy,
    problem,
    actions: {
      reload,
      select: (code: string) => dispatch({ type: "select", code }),
      usePrevious: () => dispatch({ type: "usePrevious" }),
      confirm: (same: boolean) => dispatch({ type: "confirm", same }),
      setNotes: (value: string) => dispatch({ type: "notes", value }),
      next: () => saveStep("answered"),
      skip: () => saveStep("skipped"),
      goTo,
      checkpoint,
      uploadPhoto,
      removePhoto,
      save,
      discard,
      newAssessment,
    },
  };
}
