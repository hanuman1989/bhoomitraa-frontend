import type {
  SoilAnswer,
  SoilAnswerValue,
  SoilAssessmentDraft,
  SoilAssessmentRecord,
  SoilAssessmentSmartAction,
  SoilQuestion,
  SoilStepState,
} from "@/types/account/cropTimeline";

/*
 * The Soil Assessment wizard state, with no server calls (see useSoilAssessment).
 * Steps 1–6 are the questions and step 7 is Review & Save; after saving, the
 * dialog shows the saved summary. The server draft holds every saved answer;
 * this state only adds what is on screen and not saved yet.
 */

export const REVIEW_STEP = 7;

/** How an answer relates to the previous assessment. */
export interface Reuse {
  reused: boolean;
  /** Steps 5–6: the farmer said the old condition is still the same (true) or has changed (false). */
  confirmed: boolean | null;
}

/** One question's answer with its reuse flags. */
export interface Answer {
  value: SoilAnswerValue;
  reuse: Reuse;
}

export interface WizardState {
  payload: SoilAssessmentSmartAction;
  /** The server draft; `null` until the first save of a new assessment. */
  draft: SoilAssessmentDraft | null;
  view: "question" | "review" | "summary";
  /** 1–6 on a question, 7 on Review & Save. */
  step: number;
  /** Answers chosen on screen and not saved with Next yet, by step. */
  edits: Partial<Record<number, Answer>>;
  /** Steps 5–6: the "is it still the same?" panel is open. */
  confirming: boolean;
  /** The question was opened from Review, so saving it goes back to Review. */
  returnToReview: boolean;
  /** The notes as typed; saved by a checkpoint or by Save. */
  notes: string;
  /** An unfinished assessment was reopened; the notice hides after the next save. */
  restored: boolean;
}

export type WizardAction =
  | { type: "loaded"; payload: SoilAssessmentSmartAction; restored: boolean }
  /** Keep the returned header/results; optionally navigate after Next or Skip. */
  | {
      type: "saved";
      draft: SoilAssessmentDraft;
      move: boolean;
      savedStep?: number;
      nextStep?: number;
    }
  | { type: "goTo"; step: number; fromReview?: boolean }
  | { type: "select"; code: string }
  | { type: "usePrevious" }
  | { type: "confirm"; same: boolean }
  | { type: "notes"; value: string }
  | { type: "newAssessment" }
  | { type: "finalized"; record: SoilAssessmentRecord };

const notReused: Reuse = { reused: false, confirmed: null };

const viewOf = (step: number) =>
  step >= REVIEW_STEP ? ("review" as const) : ("question" as const);

/** The saved answer derived from normalized results, without unsaved checkpoint selections. */
function serverAnswer(draft: SoilAssessmentDraft | null, step: number): Answer {
  const saved = draft?.steps.find((item) => item.step === step);
  if (saved?.state !== "answered") return { value: null, reuse: notReused };
  return {
    value: saved.answer?.value ?? null,
    reuse: {
      reused: saved.reused_previous,
      confirmed: saved.condition_confirmed,
    },
  };
}

function fromPayload(
  payload: SoilAssessmentSmartAction,
  restored: boolean,
): WizardState {
  const { draft } = payload;
  const step = draft
    ? Math.min(
        REVIEW_STEP,
        (draft.completed_step ?? draft.current_step - 1) + 1,
      )
    : 1;
  // An open draft resumes where it stopped; a new assessment starts on step 1;
  // otherwise (saved, or a read-only crop) the summary is shown.
  const startsNew = payload.state === "new" && payload.permissions.can_edit;
  return {
    payload,
    draft,
    view: draft || startsNew ? viewOf(step) : "summary",
    step,
    edits: {},
    confirming: false,
    returnToReview: false,
    notes: draft?.notes ?? "",
    restored: restored && draft !== null,
  };
}

/** The wizard on another step, with the "still the same?" panel closed. */
function showStep(
  state: WizardState,
  step: number,
  returnToReview = false,
): WizardState {
  return {
    ...state,
    step,
    view: viewOf(step),
    confirming: false,
    returnToReview,
  };
}

/** Sets the answer of the question on screen. */
function setAnswer(state: WizardState, answer: Answer): WizardState {
  return {
    ...state,
    edits: { ...state.edits, [state.step]: answer },
    confirming: false,
  };
}

function reduce(state: WizardState, action: WizardAction): WizardState {
  const question = currentQuestion(state);
  const previous = question && previousAnswer(state, question);
  const current = answerOn(state, state.step);
  switch (action.type) {
    case "loaded":
      return fromPayload(action.payload, action.restored);
    case "saved": {
      const edits = { ...state.edits };
      if (action.savedStep !== undefined) delete edits[action.savedStep];
      if (!action.move)
        return { ...state, draft: action.draft, edits, restored: false };
      delete edits[state.step];
      const step = action.nextStep ?? action.draft.current_step;
      return {
        ...showStep(state, step, step < REVIEW_STEP && state.returnToReview),
        draft: action.draft,
        edits,
        restored: false,
      };
    }
    case "goTo":
      return showStep(state, action.step, action.fromReview);
    case "select":
      if (!question) return state;
      return setAnswer(state, {
        value: toggleOption(question, current.value, action.code),
        // Once the farmer said the condition changed, it stays "changed".
        reuse: {
          reused: false,
          confirmed: current.reuse.confirmed === false ? false : null,
        },
      });
    case "usePrevious":
      if (!question || !previous) return state;
      // Steps 5–6 first ask whether the condition is still the same.
      if (question.confirmation !== null) return { ...state, confirming: true };
      return setAnswer(state, {
        value: previous.value,
        reuse: { reused: true, confirmed: null },
      });
    case "confirm":
      if (!previous) return state;
      return setAnswer(
        state,
        action.same
          ? { value: previous.value, reuse: { reused: true, confirmed: true } }
          : { value: null, reuse: { reused: false, confirmed: false } },
      );
    case "notes":
      return { ...state, notes: action.value };
    case "newAssessment":
      // No draft yet: the first Next creates it, so closing now leaves nothing behind.
      return {
        ...showStep(state, 1),
        draft: null,
        edits: {},
        notes: "",
        restored: false,
      };
    case "finalized":
      return fromPayload(
        {
          ...state.payload,
          state: "saved",
          draft: null,
          saved: action.record,
          history: {
            available: true,
            count: state.payload.history.count + 1,
          },
        },
        false,
      );
  }
}

/** The reducer behind useSoilAssessment; `null` until the payload has loaded. */
export function soilAssessmentReducer(
  state: WizardState | null,
  action: WizardAction,
): WizardState | null {
  if (action.type === "loaded")
    return fromPayload(action.payload, action.restored);
  return state && reduce(state, action);
}

/* What the dialog reads from the state. */

/** The question on screen, or `null` on Review and the summary. */
export function currentQuestion(state: WizardState): SoilQuestion | null {
  return state.view === "question"
    ? (state.payload.questions[state.step - 1] ?? null)
    : null;
}

/** The answer shown on a step: the farmer's unsaved choice, else the server's. */
export function answerOn(state: WizardState, step: number): Answer {
  return state.edits[step] ?? serverAnswer(state.draft, step);
}

/**
 * The previous assessment's answer to a question, when it can be reused: it
 * has an answer and every code in it is still offered. An option retired since
 * then (Soil Type "Other", say) shows only in History.
 */
export function previousAnswer(
  state: WizardState,
  question: SoilQuestion,
): SoilAnswer | null {
  const answer = state.payload.previous?.answers[question.field];
  if (!answer || !hasAnswer(answer.value)) return null;
  const codes = [answer.value].flat();
  const offered = codes.every((code) =>
    question.options.some((option) => option.code === code),
  );
  return offered ? answer : null;
}

const sameValue = (a: SoilAnswerValue, b: SoilAnswerValue) => {
  const key = (value: SoilAnswerValue) =>
    JSON.stringify(Array.isArray(value) ? [...value].sort() : value);
  return key(a) === key(b);
};

/** The question on screen has a choice the server does not have. */
export function hasUnsavedChoice(state: WizardState) {
  const edit = state.edits[state.step];
  return (
    state.view === "question" &&
    edit !== undefined &&
    !sameValue(edit.value, serverAnswer(state.draft, state.step).value)
  );
}

/** Notes typed on Review that the server does not have. */
export function hasUnsavedNotes(state: WizardState) {
  return (
    state.view !== "summary" &&
    state.notes.trim() !== (state.draft?.notes ?? "")
  );
}

export function hasUnsavedChanges(state: WizardState) {
  return (
    Object.entries(state.edits).some(
      ([step, answer]) =>
        answer !== undefined &&
        !sameValue(answer.value, serverAnswer(state.draft, Number(step)).value),
    ) || hasUnsavedNotes(state)
  );
}

/** Save on Review: every question answered or skipped, and something to save. */
export function canSave(state: WizardState) {
  const { draft } = state;
  return (
    draft !== null &&
    draft.can_review &&
    !draft.context_changed &&
    (draft.can_finalize || state.notes.trim() !== "")
  );
}

/** Pill state per step 1–6, from the server draft. */
export function stepStates(state: WizardState): SoilStepState[] {
  return state.payload.questions.map(
    (question) =>
      state.draft?.steps.find((step) => step.field === question.field)?.state ??
      "not_visited",
  );
}

/** Steps already reached can be opened; Review only once every question is answered or skipped. */
export function canVisit(state: WizardState, step: number) {
  if (step === state.step) return true;
  if (step >= REVIEW_STEP)
    return (
      (state.draft?.can_review ?? false) &&
      Object.entries(state.edits).every(
        ([key, answer]) =>
          !answer ||
          sameValue(answer.value, serverAnswer(state.draft, Number(key)).value),
      )
    );
  const reached = state.draft
    ? (state.draft.completed_step ?? state.draft.current_step - 1) + 1
    : 1;
  return step <= reached || stepStates(state)[step - 1] !== "not_visited";
}

/* Answer helpers. */

/** A choice exists: a code, or at least one Soil Problems code. */
export function hasAnswer(value: SoilAnswerValue | undefined) {
  return Array.isArray(value)
    ? value.length > 0
    : value !== null && value !== undefined;
}

/** The option code whose picture stands for an answer (the first, for Soil Problems). */
export function firstCode(value: SoilAnswerValue | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? null;
}

export function isUnknown(value: SoilAnswerValue | undefined) {
  return Array.isArray(value)
    ? value.length === 1 && value[0] === "unknown"
    : value === "unknown";
}

/**
 * The choice after tapping an option. Multiple choice keeps the API's
 * exclusive codes (No Problem, Don't Know) alone; tapping a problem clears them.
 */
export function toggleOption(
  question: SoilQuestion,
  current: SoilAnswerValue | undefined,
  code: string,
): SoilAnswerValue {
  if (question.mode === "single") return code;
  const selected = Array.isArray(current) ? current : [];
  if (question.exclusive_codes.includes(code))
    return selected.includes(code) ? null : [code];
  const problems = selected.filter(
    (item) => !question.exclusive_codes.includes(item),
  );
  const next = problems.includes(code)
    ? problems.filter((item) => item !== code)
    : [...problems, code];
  return next.length > 0 ? next : null;
}
