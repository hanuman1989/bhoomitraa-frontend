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
import { soilConcurrency, soilSelectionIds } from "@/lib/soilAssessment";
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
  const loadRequest = useRef<{
    type: SoilAssessmentTarget["type"];
    id: number;
    attempt: number;
    translator: typeof ts;
    promise: Promise<ActionResult<SoilAssessmentSmartAction>>;
  } | null>(null);
  const { type, id } = target;

  // Loads on open, on Retry and on Reload. A late answer for an old request is ignored.
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      setLoadError("");
      try {
        let pending = loadRequest.current;
        if (
          !pending ||
          pending.type !== type ||
          pending.id !== id ||
          pending.attempt !== attempt ||
          pending.translator !== ts
        ) {
          pending = {
            type,
            id,
            attempt,
            translator: ts,
            promise: getSoilAssessmentSmartAction({ type, id }),
          };
          loadRequest.current = pending;
        }
        const result = await pending.promise;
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
    if (busyRef.current || problem?.reload) return null;
    busyRef.current = true;
    setBusy(kind);
    setProblem(null);
    try {
      let draft = draftRef.current;
      if (!draft) {
        const started = await startSoilAssessmentDraft(target);
        if (!started.success || !started.data) return report(started);
        draft = draftRef.current = started.data;
        // Another activity may have saved the shared draft after this dialog opened.
        // Do not overwrite that work with the local new-assessment selection.
        if (
          (draft.completed_step ?? draft.current_step - 1) > 0 ||
          draft.notes ||
          draft.photos.length > 0
        ) {
          setProblem({ message: ts("sharedDraftReady"), reload: true });
          return null;
        }
        dispatch({ type: "saved", draft, move: false });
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

  /** Keep returned tokens/results; the optional next step controls local navigation. */
  function remember(
    draft: SoilAssessmentDraft,
    move: boolean,
    savedStep?: number,
    nextStep?: number,
  ) {
    draftRef.current = draft;
    dispatch({ type: "saved", draft, move, savedStep, nextStep });
  }

  function stepInput(
    state: NonNullable<typeof wizard>,
    step: number,
    draft: SoilAssessmentDraft,
    skip: boolean,
  ) {
    const question = state.payload.questions.find((item) => item.step === step);
    const { value, reuse } = answerOn(state, step);
    const ids = question && !skip ? soilSelectionIds(question, value) : [];
    if (!question || ids === null) return null;
    return {
      ...soilConcurrency(draft),
      ...(skip
        ? { skip: true }
        : {
            selected_option_ids: ids,
            reused_previous: reuse.reused,
            ...(question.confirmation !== null && {
              condition_confirmed: reuse.confirmed,
            }),
          }),
    };
  }

  /** Next replaces this category; navigation is local and independent of persisted progress. */
  async function saveStep(status: "answered" | "skipped") {
    if (!wizard || !currentQuestion(wizard)) return false;
    if (
      status === "answered" &&
      !soilSelectionIds(
        currentQuestion(wizard)!,
        answerOn(wizard, wizard.step).value,
      )
    ) {
      setProblem({ message: ts("selectionUnavailable"), reload: false });
      return false;
    }
    const result = await write("step", (draft) => {
      const input = stepInput(wizard, wizard.step, draft, status === "skipped");
      return input
        ? saveSoilAssessmentStep(target, draft.id, wizard.step, input)
        : Promise.resolve({
            success: false,
            message: ts("selectionUnavailable"),
          });
    });
    if (result)
      remember(
        result.data,
        true,
        wizard.step,
        wizard.returnToReview
          ? REVIEW_STEP
          : Math.min(REVIEW_STEP, wizard.step + 1),
      );
    return result !== null;
  }

  /** Save & close persists local edits through step writes; progress alone never saves a choice. */
  async function checkpoint(): Promise<boolean> {
    if (!wizard) return false;
    if (!hasUnsavedChanges(wizard)) return true;
    const result = await write("progress", async (initial) => {
      let draft = initial;
      for (const step of Object.keys(wizard.edits)
        .map(Number)
        .sort((a, b) => a - b)) {
        const input = stepInput(wizard, step, draft, false);
        if (!input)
          return { success: false, message: ts("selectionUnavailable") };
        const saved = await saveSoilAssessmentStep(
          target,
          draft.id,
          step,
          input,
        );
        if (!saved.success || !saved.data) return saved;
        draft = saved.data;
        remember(draft, false, step);
      }
      if (hasUnsavedNotes(wizard)) {
        const saved = await saveSoilAssessmentProgress(target, draft.id, {
          ...soilConcurrency(draft),
          current_step: Math.min(
            REVIEW_STEP,
            (draft.completed_step ?? draft.current_step - 1) + 1,
          ),
          notes: wizard.notes.trim() || null,
        });
        if (!saved.success || !saved.data) return saved;
        draft = saved.data;
      }
      return { success: true, message: "", data: draft };
    });
    if (result) remember(result.data, false);
    return result !== null;
  }

  /** Previous and stepper navigation retain local choices without a persistence request. */
  async function goTo(step: number, fromReview = false) {
    if (!wizard || busyRef.current || step === wizard.step) return;
    dispatch({ type: "goTo", step, fromReview });
  }

  async function uploadPhoto(file: File): Promise<boolean> {
    const result = await write("photo", (draft) => {
      const form = new FormData();
      for (const [key, value] of Object.entries(soilConcurrency(draft)))
        form.append(key, String(value));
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
    if (hasUnsavedChanges(wizard) && !(await checkpoint())) return;
    // Reloaded in the same write, so New Assessment starts from the assessment just saved.
    let fresh = null as SoilAssessmentSmartAction | null;
    const result = await write("save", async (draft) => {
      const saved = await finalizeSoilAssessment(
        target,
        draft.id,
        soilConcurrency(draft),
      );
      if (saved.success)
        fresh =
          (await getSoilAssessmentSmartAction(target, false).catch(() => null))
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
