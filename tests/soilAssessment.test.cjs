const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

const base = "src/app/[locale]/(account)/account/(protected)/";
const shared = base + "_components/smart-actions/soil-assessment/";
const dialogFile = shared + "SoilAssessmentDialog.tsx";
const adapter =
  base +
  "crop-timeline/_components/smart-actions/soil-assessment/SoilAssessmentSmartActionDialog.tsx";
const activityTarget = { type: "activity", id: 8 };
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => {
  for (let i = 0; i < 8; i++) await tick();
};
const clone = (value) => JSON.parse(JSON.stringify(value));

function load(file, deps = {}) {
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  vm.runInNewContext(code, {
    module: mod,
    exports: mod.exports,
    Promise,
    FormData,
    Set,
    require: (name) =>
      name === "react/jsx-runtime"
        ? jsx
        : Object.hasOwn(deps, name)
          ? deps[name]
          : (() => {
              throw Error(`Unexpected dependency ${name} in ${file}`);
            })(),
  });
  return mod.exports;
}

/** A tiny hook runtime: state, refs, effects and a stable reducer dispatch. */
function hooks() {
  const slots = [];
  let cursor = 0;
  let queue = [];
  const changed = (a, b) =>
    !a || !b || a.length !== b.length || a.some((v, i) => v !== b[i]);
  const react = {
    startTransition: (fn) => fn(),
    useState(initial) {
      const i = cursor++;
      slots[i] ??= {
        value: typeof initial === "function" ? initial() : initial,
      };
      return [
        slots[i].value,
        (value) => {
          slots[i].value =
            typeof value === "function" ? value(slots[i].value) : value;
        },
      ];
    },
    useReducer(reducer, initial) {
      const i = cursor++;
      const slot = (slots[i] ??= { value: initial });
      slot.dispatch ??= (action) => {
        slot.value = reducer(slot.value, action);
      };
      return [slot.value, slot.dispatch];
    },
    useRef(initial) {
      return (slots[cursor++] ??= { current: initial });
    },
    useEffect(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps))
        queue.push(() => {
          slots[i]?.cleanup?.();
          slots[i] = { deps, fn, cleanup: fn() };
        });
    },
  };
  return {
    react,
    replayEffects() {
      for (const slot of slots) {
        if (slot?.fn) {
          slot.cleanup?.();
          slot.cleanup = slot.fn();
        }
      }
    },
    render(fn, props) {
      cursor = 0;
      const tree = fn(props);
      const current = queue;
      queue = [];
      current.forEach((effect) => effect());
      return tree;
    },
  };
}

function nodes(tree) {
  return !tree || typeof tree !== "object"
    ? []
    : Array.isArray(tree)
      ? tree.flatMap(nodes)
      : [tree, ...nodes(tree.props?.children)];
}
const find = (tree, type) => nodes(tree).find((node) => node.type === type);
const textOf = (tree) =>
  tree === null || tree === undefined || typeof tree === "boolean"
    ? ""
    : typeof tree !== "object"
      ? String(tree)
      : Array.isArray(tree)
        ? tree.map(textOf).join("")
        : textOf(tree.props?.children);
const translator = (key, params) =>
  params ? `${key}:${JSON.stringify(params)}` : key;
const translate = () => translator;
const icons = new Proxy({}, { get: (_, name) => name });

// What the API sends: the registry's six questions with 14/12/7/7/8/16
// choices (the backend's config/soil_assessment.php).
const registry = {
  soil_texture: [
    "loamy",
    "silt",
    "silty_clay_loam",
    "silty_clay",
    "loamy_sand",
    "clay_loam",
    "clayey",
    "sandy_loam",
    "sandy_clay",
    "sandy_clay_loam",
    "silt_loam",
    "sandy",
    "other",
    "unknown",
  ],
  soil_color: [
    "black",
    "dark_brown",
    "brown",
    "light_brown",
    "reddish_brown",
    "red",
    "yellowish_brown",
    "yellow",
    "gray",
    "whitish",
    "other",
    "unknown",
  ],
  water_behavior: [
    "dries_very_fast",
    "dries_quickly",
    "normal_retention",
    "retains_moisture",
    "surface_runoff",
    "water_accumulates",
    "unknown",
  ],
  crop_performance: [
    "very_good",
    "good",
    "average",
    "slow_growth",
    "poor",
    "uneven_growth",
    "unknown",
  ],
  soil_moisture: [
    "very_dry",
    "dry",
    "slightly_moist",
    "moist",
    "highly_moist",
    "wet",
    "waterlogged",
    "unknown",
  ],
  soil_problems: [
    "soil_compaction",
    "surface_white_crust",
    "waterlogging",
    "soil_erosion",
    "stony_soil",
    "surface_crusting",
    "deep_cracks",
    "excessive_stickiness",
    "hard_clods",
    "shallow_soil",
    "subsoil_hardpan",
    "excessive_dust",
    "soil_debris",
    "other",
    "no_problem",
    "unknown",
  ],
};
function questions() {
  return Object.entries(registry).map(([field, codes], index) => ({
    step: index + 1,
    field,
    mode: field === "soil_problems" ? "multiple" : "single",
    title: field,
    other_title: `${field} (hi)`,
    question: `${field}?`,
    other_question: `${field}? (hi)`,
    confirmation: index >= 4 ? "Still the same?" : null,
    other_confirmation: index >= 4 ? "Still the same? (hi)" : null,
    exclusive_codes: field === "soil_problems" ? ["no_problem", "unknown"] : [],
    options: codes.map((code, optionIndex) => ({
      id: (index + 1) * 100 + optionIndex + 1,
      slug: code,
      assessment_type: field,
      sort_order: optionIndex,
      image_url: null,
      code,
      label: code,
      other_label: `${code} (hi)`,
      image: `${field}_${code}`,
    })),
  }));
}
const answer = (value) => ({
  value,
  label: String(value),
  other_label: `${value} (hi)`,
});
function draft(overrides = {}, states = {}) {
  return {
    id: 5,
    state: "in_progress",
    revision: 1,
    completed_step:
      overrides.completed_step ??
      Math.max(0, (overrides.current_step ?? 1) - 1),
    current_step: 1,
    step_label: "Step 1 of 7",
    started_on_label: "Started on 24 Nov 2026",
    context_changed: false,
    context_changed_message: null,
    steps: questions().map((question) => {
      const saved = states[question.field];
      return {
        step: question.step,
        field: question.field,
        title: question.title,
        state:
          saved === undefined
            ? "not_visited"
            : saved === null
              ? "skipped"
              : "answered",
        state_label: "",
        answer: saved === undefined || saved === null ? null : answer(saved),
        reused_previous: false,
        condition_confirmed: null,
      };
    }),
    selection: null,
    notes: null,
    photos: [],
    can_review: false,
    can_finalize: false,
    ...overrides,
  };
}
/** Every question answered "unknown": ready for Review & Save. */
const settled = () =>
  Object.fromEntries(Object.keys(registry).map((field) => [field, "unknown"]));
function record(id = 9) {
  return {
    id,
    profile_id: 3,
    assessed_at: "2026-11-24T06:00:00+00:00",
    assessed_on_label: "Assessed on 24 Nov 2026",
    origin: "current_crop",
    source_label: "Wheat crop assessment",
    area_scope: "crop_area",
    area_label: "Crop area",
    applicability: "applicable",
    applicability_label: "Same area",
    is_applicable: true,
    photo_count: 0,
    answers: Object.fromEntries(
      Object.keys(registry).map((field) => [field, answer(null)]),
    ),
    notes: null,
    photos: [],
  };
}
/** A previous assessment that can be reused for every question. */
function previous() {
  return {
    assessment_id: 31,
    profile_id: 3,
    assessed_at: "2026-11-15T06:00:00+00:00",
    assessed_on_label: "15 Nov 2026",
    origin: "farm",
    source_label: "Farm Assessment",
    area_scope: "farm",
    area_label: "Entire farm",
    answers: {
      soil_texture: answer("loamy"),
      soil_color: answer("black"),
      water_behavior: answer("retains_moisture"),
      crop_performance: answer("good"),
      soil_moisture: answer("moist"),
      soil_problems: answer(["no_problem"]),
    },
  };
}
function payload(overrides = {}) {
  return {
    state: "new",
    activity: { id: 8, title: "Soil and Field Assessment" },
    subtitle: "For Soil and Field Assessment · Wheat · Mall 9 Bigha",
    context: {
      farm: { id: 1, name: "Mall" },
      crop: {
        cycle_id: 41,
        name: "Wheat",
        variety: null,
        status: "active",
        status_label: "Active",
      },
      area: { scope: "crop_area", label: "Crop area", size_label: "9 Bigha" },
    },
    permissions: { can_edit: true, read_only_message: null },
    steps_total: 7,
    review_title: "Review & Save",
    questions: questions(),
    draft: null,
    saved: null,
    previous: null,
    history: { available: false, count: 0 },
    photo_rules: {
      max_files: 5,
      max_size_kb: 5120,
      extensions: ["jpg", "jpeg", "png", "webp"],
    },
    notes_max_length: 1000,
    ...overrides,
  };
}
const ok = (data, message = "") => ({ success: true, message, data });

/** The wizard state module: a reducer and helpers, no React. */
const wizardModule = () => load(shared + "soilAssessmentWizard.ts");

test("Soil Assessment is a lazily loaded built dialog in the shared and timeline folders, with no language switch", () => {
  const map = fs.readFileSync(
    base + "crop-timeline/_components/smart-actions/smartActionDialogs.ts",
    "utf8",
  );
  assert.match(map, /soil_assessment: lazy\(/);
  for (const dir of [
    shared,
    base + "crop-timeline/_components/smart-actions/soil-assessment/",
  ])
    for (const file of fs.readdirSync(dir)) {
      const source = fs.readFileSync(dir + file, "utf8");
      assert.doesNotMatch(source, /LanguageSwitch|setLocale|useLocale/, file);
      // Theme tokens only; never hex colours.
      assert.doesNotMatch(source, /#[0-9a-fA-F]{3,6}\b/, file);
    }
});

test("opening resumes a draft, shows the saved summary, starts a new assessment, and keeps read-only crops on the summary", () => {
  const { soilAssessmentReducer: reduce, answerOn } = wizardModule();
  const fresh = reduce(null, {
    type: "loaded",
    payload: payload(),
    restored: true,
  });
  assert.equal(fresh.view, "question");
  assert.equal(fresh.step, 1);
  assert.equal(answerOn(fresh, 1).value, null);
  assert.equal(fresh.restored, false);

  const resumed = reduce(null, {
    type: "loaded",
    restored: true,
    payload: payload({
      state: "draft",
      draft: draft(
        {
          current_step: 3,
          revision: 4,
          notes: "Wet corner",
          selection: { step: 3, answer: "dries_quickly" },
        },
        { soil_texture: "loamy", soil_color: null },
      ),
    }),
  });
  assert.equal(resumed.view, "question");
  assert.equal(resumed.step, 3);
  assert.equal(resumed.restored, true);
  assert.equal(resumed.notes, "Wet corner");
  // Saved answers, a skipped step, and the checkpointed choice on step 3.
  assert.equal(answerOn(resumed, 1).value, "loamy");
  assert.equal(answerOn(resumed, 2).value, null);
  assert.equal(answerOn(resumed, 3).value, null); // Unsaved checkpoint choices are no longer persisted.

  const atReview = reduce(null, {
    type: "loaded",
    restored: false,
    payload: payload({
      state: "draft",
      draft: draft({ current_step: 7, can_review: true }),
    }),
  });
  assert.equal(atReview.view, "review");

  const saved = reduce(null, {
    type: "loaded",
    restored: true,
    payload: payload({ state: "saved", saved: record() }),
  });
  assert.equal(saved.view, "summary");
  const readOnly = reduce(null, {
    type: "loaded",
    restored: true,
    payload: payload({
      permissions: { can_edit: false, read_only_message: "Read only" },
    }),
  });
  assert.equal(readOnly.view, "summary");

  const restarted = reduce(saved, { type: "newAssessment" });
  assert.equal(restarted.view, "question");
  assert.equal(restarted.step, 1);
  assert.equal(restarted.draft, null);
  assert.deepEqual(clone(restarted.edits), {});
});

test("choices: one per question, Soil Problems keeps No Problem and Don't Know alone, nothing preselected", () => {
  const { toggleOption, hasAnswer, isUnknown, firstCode } = wizardModule();
  const [texture, , , , , problems] = questions();
  assert.equal(toggleOption(texture, "sandy", "loamy"), "loamy");
  let value = toggleOption(problems, undefined, "waterlogging");
  value = toggleOption(problems, value, "stony_soil");
  assert.deepEqual(clone(value), ["waterlogging", "stony_soil"]);
  assert.deepEqual(clone(toggleOption(problems, value, "no_problem")), [
    "no_problem",
  ]);
  assert.deepEqual(
    clone(toggleOption(problems, ["no_problem"], "soil_erosion")),
    ["soil_erosion"],
  );
  assert.deepEqual(clone(toggleOption(problems, ["soil_erosion"], "unknown")), [
    "unknown",
  ]);
  assert.equal(toggleOption(problems, ["soil_erosion"], "soil_erosion"), null);
  assert.equal(toggleOption(problems, ["unknown"], "unknown"), null);
  assert.equal(hasAnswer(undefined), false);
  assert.equal(hasAnswer(null), false);
  assert.equal(hasAnswer([]), false);
  assert.equal(hasAnswer(["no_problem"]), true);
  assert.equal(isUnknown(["unknown"]), true);
  assert.equal(isUnknown("unknown"), true);
  assert.equal(isUnknown(["no_problem"]), false);
  assert.equal(firstCode(["no_problem"]), "no_problem");
  assert.equal(firstCode(null), null);
});

test("reuse: steps 1–4 select the previous answer, steps 5–6 confirm or change, and saving moves to the server's step", () => {
  const {
    soilAssessmentReducer: reduce,
    answerOn,
    canVisit,
    stepStates,
    hasUnsavedChoice,
  } = wizardModule();
  let state = reduce(null, {
    type: "loaded",
    restored: false,
    payload: payload({ previous: previous() }),
  });
  state = reduce(state, { type: "usePrevious" });
  assert.deepEqual(clone(answerOn(state, 1)), {
    value: "loamy",
    reuse: { reused: true, confirmed: null },
  });
  assert.equal(hasUnsavedChoice(state), true);
  state = reduce(state, { type: "select", code: "sandy" });
  assert.deepEqual(clone(answerOn(state, 1)), {
    value: "sandy",
    reuse: { reused: false, confirmed: null },
  });

  // Next on step 1: the server saved it and returns step 2.
  state = reduce(state, {
    type: "saved",
    move: true,
    draft: draft({ revision: 2, current_step: 2 }, { soil_texture: "sandy" }),
  });
  assert.equal(state.step, 2);
  assert.equal(hasUnsavedChoice(state), false);
  assert.equal(answerOn(state, 1).value, "sandy");
  assert.deepEqual(clone(stepStates(state)).slice(0, 2), [
    "answered",
    "not_visited",
  ]);
  assert.equal(canVisit(state, 1), true);
  assert.equal(canVisit(state, 7), false);

  // Step 5 asks first; "still the same" reuses, "changed" clears the choice.
  state = reduce(state, { type: "goTo", step: 5 });
  state = reduce(state, { type: "usePrevious" });
  assert.equal(state.confirming, true);
  assert.equal(answerOn(state, 5).value, null);
  state = reduce(state, { type: "confirm", same: true });
  assert.equal(state.confirming, false);
  assert.deepEqual(clone(answerOn(state, 5)), {
    value: "moist",
    reuse: { reused: true, confirmed: true },
  });
  state = reduce(state, { type: "confirm", same: false });
  assert.deepEqual(clone(answerOn(state, 5)), {
    value: null,
    reuse: { reused: false, confirmed: false },
  });
  // A new choice after "changed" still says the condition changed.
  state = reduce(state, { type: "select", code: "wet" });
  assert.deepEqual(clone(answerOn(state, 5).reuse), {
    reused: false,
    confirmed: false,
  });

  // An answer edited from Review returns to Review after it is saved.
  const all = Object.fromEntries(
    Object.keys(registry).map((field) => [field, null]),
  );
  state = reduce(state, {
    type: "saved",
    move: true,
    draft: draft({ revision: 3, current_step: 7, can_review: true }, all),
  });
  assert.equal(state.view, "review");
  state = reduce(state, { type: "goTo", step: 2, fromReview: true });
  assert.equal(state.view, "question");
  assert.equal(state.returnToReview, true);
  state = reduce(state, {
    type: "saved",
    move: true,
    draft: draft(
      { revision: 4, current_step: 7, can_review: true },
      { ...all, soil_color: "red" },
    ),
  });
  assert.equal(state.view, "review");
  assert.equal(state.returnToReview, false);

  state = reduce(state, { type: "finalized", record: record(12) });
  assert.equal(state.view, "summary");
  assert.equal(state.payload.saved.id, 12);
  assert.deepEqual(clone(state.payload.history), { available: true, count: 1 });
});

/** The real dialog and hook over stubbed server actions. */
function dialog(
  responses,
  payloadValue = payload(),
  target = activityTarget,
  extra = {},
) {
  const runtime = hooks();
  const calls = [];
  const toasts = [];
  const saved = [];
  let closed = 0;
  const respond =
    (name) =>
    async (...args) => {
      calls.push([name, ...args]);
      const queue = responses[name] ?? [];
      return queue.length
        ? queue.shift()
        : { success: false, message: `${name} failed` };
    };
  const actions = Object.fromEntries(
    [
      "getSoilAssessmentSmartAction",
      "startSoilAssessmentDraft",
      "saveSoilAssessmentStep",
      "saveSoilAssessmentProgress",
      "uploadSoilAssessmentPhoto",
      "removeSoilAssessmentPhoto",
      "finalizeSoilAssessment",
      "discardSoilAssessmentDraft",
    ].map((name) => [name, respond(name)]),
  );
  responses.getSoilAssessmentSmartAction ??= [ok(payloadValue)];
  const wizard = wizardModule();
  const hook = load(shared + "useSoilAssessment.ts", {
    react: runtime.react,
    "next-intl": { useTranslations: translate },
    "react-hot-toast": {
      success: (message) => toasts.push(["success", message]),
      error: (message) => toasts.push(["error", message]),
    },
    "@/actions/account/farm-crop-timeline": actions,
    "./soilAssessmentWizard": wizard,
    "@/lib/soilAssessment": load("src/lib/soilAssessment.ts"),
  });
  const Component = load(dialogFile, {
    react: runtime.react,
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "../../../crops/_components/CropConfirmDialog": "CropConfirmDialog",
    "../../../crops/_components/CropUi": {
      CropNotice: "CropNotice",
      cropButton: "button",
      cropPrimary: "primary",
    },
    "./SoilAssessmentContent": "SoilAssessmentContent",
    "./SoilAssessmentHistory": "SoilAssessmentHistory",
    "./SoilAssessmentSkeleton": "SoilAssessmentSkeleton",
    "./soilAssessmentWizard": wizard,
    "./useSoilAssessment": hook,
    "../../../crop-timeline/_components/TimelineDialogShell":
      "TimelineDialogShell",
  }).default;
  const props = {
    target,
    title: "Soil Assessment",
    icon: "Icon",
    fallbackSubtitle: "For Soil and Field Assessment · Wheat · Mall",
    onClose: () => (closed += 1),
    onSaved: (result) => saved.push(result),
    ...extra,
  };
  return {
    calls,
    toasts,
    saved,
    wizard,
    closed: () => closed,
    replayEffects: runtime.replayEffects,
    render: () => runtime.render(Component, props),
  };
}
const content = (tree) => find(tree, "SoilAssessmentContent");
const footerButton = (tree, key) =>
  nodes(tree.props.footer).find(
    (node) => node.type === "button" && textOf(node).includes(key),
  );
/** The save error, shown in the footer beside the buttons. */
const footerNotice = (tree) => find(tree.props.footer, "CropNotice");
const names = (calls) => calls.map((call) => call[0]);
const opened = async (view) => {
  view.render();
  await settle();
  return view.render();
};

test("loading shows the skeleton, an error offers Retry, and the payload's subtitle heads the dialog", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [
      { success: false, message: "Could not load." },
      ok(payload()),
    ],
  });
  let tree = view.render();
  assert.equal(tree.type, "TimelineDialogShell");
  assert.equal(tree.props.title, "Soil Assessment");
  // Until the payload loads, the caller's subtitle is shown.
  assert.equal(
    tree.props.subtitle,
    "For Soil and Field Assessment · Wheat · Mall",
  );
  assert.equal(tree.props.size, "xl");
  assert.ok(find(tree, "SoilAssessmentSkeleton"));
  await settle();
  tree = view.render();
  const notice = find(tree, "CropNotice");
  assert.ok(textOf(notice).includes("Could not load."));
  nodes(notice)
    .find((node) => node.type === "button")
    .props.onClick();
  view.render();
  await settle();
  tree = view.render();
  assert.equal(
    tree.props.subtitle,
    "For Soil and Field Assessment · Wheat · Mall 9 Bigha",
  );
  assert.equal(content(tree).props.wizard.view, "question");
  assert.deepEqual(names(view.calls), [
    "getSoilAssessmentSmartAction",
    "getSoilAssessmentSmartAction",
  ]);
});

test("Next saves the answer before moving on; a failure stays on the step, keeps the choice and shows the error beside the buttons", async () => {
  const view = dialog({
    startSoilAssessmentDraft: [ok(draft())],
    saveSoilAssessmentStep: [
      {
        success: false,
        message: "Validation failed.",
        errors: { answer: ["Choose one of the listed options."] },
      },
      ok(draft({ revision: 2, current_step: 2 }, { soil_texture: "loamy" })),
    ],
  });
  let tree = await opened(view);
  // Nothing is preselected, so Next waits for a choice.
  assert.equal(footerButton(tree, "next").props.disabled, true);
  content(tree).props.actions.select("loamy");
  tree = view.render();
  assert.equal(footerButton(tree, "next").props.disabled, false);

  footerButton(tree, "next").props.onClick();
  await settle();
  tree = view.render();
  const { answerOn } = view.wizard;
  assert.equal(content(tree).props.wizard.step, 1);
  assert.equal(answerOn(content(tree).props.wizard, 1).value, "loamy");
  // The error is in the footer, where the farmer just clicked.
  assert.ok(
    textOf(footerNotice(tree)).includes("Choose one of the listed options."),
  );

  footerButton(tree, "next").props.onClick();
  await settle();
  tree = view.render();
  assert.equal(content(tree).props.wizard.step, 2);
  assert.equal(footerNotice(tree), undefined);
  assert.deepEqual(names(view.calls), [
    "getSoilAssessmentSmartAction",
    "startSoilAssessmentDraft",
    "saveSoilAssessmentStep",
    "saveSoilAssessmentStep",
  ]);
  // The draft is created once, then each save sends its revision.
  assert.deepEqual(clone(view.calls[3].slice(1)), [
    activityTarget,
    5,
    1,
    {
      revision: 1,
      selected_option_ids: [101],
      reused_previous: false,
    },
  ]);
});

test("a server error that is not a validation error still shows beside the buttons", async () => {
  const view = dialog({
    startSoilAssessmentDraft: [
      { success: false, message: "Could not save. Please try again." },
    ],
  });
  let tree = await opened(view);
  footerButton(tree, "skip").props.onClick();
  await settle();
  tree = view.render();
  assert.equal(content(tree).props.wizard.step, 1);
  assert.ok(
    textOf(footerNotice(tree)).includes("Could not save. Please try again."),
  );
  // Never claimed as saved.
  assert.deepEqual(view.toasts, []);
});

test("Skip saves the step as skipped; a 409 asks to reload and Reload loads the latest draft", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(
        payload({
          state: "draft",
          draft: draft(
            { revision: 3, current_step: 2 },
            { soil_texture: "loamy" },
          ),
        }),
      ),
      ok(
        payload({
          state: "draft",
          draft: draft(
            { revision: 6, current_step: 4 },
            { soil_texture: "loamy" },
          ),
        }),
      ),
    ],
    saveSoilAssessmentStep: [
      {
        success: false,
        message: "This assessment was changed in another window.",
        errors: { reload: ["stale_revision"] },
      },
    ],
  });
  let tree = await opened(view);
  assert.ok(
    textOf(nodes(tree).filter((node) => node.type === "CropNotice")).includes(
      "restored",
    ),
  );
  footerButton(tree, "skip").props.onClick();
  await settle();
  tree = view.render();
  assert.deepEqual(clone(view.calls[1].slice(1)), [
    activityTarget,
    5,
    2,
    { revision: 3, skip: true },
  ]);
  const conflict = footerNotice(tree);
  assert.ok(textOf(conflict).includes("conflict"));
  // The reason code is never shown.
  assert.ok(!textOf(conflict).includes("stale_revision"));
  nodes(conflict)
    .find((node) => node.type === "button")
    .props.onClick();
  view.render();
  await settle();
  tree = view.render();
  assert.equal(content(tree).props.wizard.step, 4);
  assert.equal(content(tree).props.wizard.draft.revision, 6);
  assert.equal(footerNotice(tree), undefined);
});

test("Previous keeps a changed choice locally without writing a checkpoint", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(
        payload({
          state: "draft",
          draft: draft(
            { revision: 2, current_step: 2 },
            { soil_texture: "loamy" },
          ),
        }),
      ),
    ],
    saveSoilAssessmentProgress: [
      ok(
        draft(
          {
            revision: 3,
            current_step: 2,
            selection: { step: 2, answer: "red" },
          },
          { soil_texture: "loamy" },
        ),
      ),
    ],
  });
  let tree = await opened(view);
  content(tree).props.actions.select("red");
  tree = view.render();
  footerButton(tree, "previous").props.onClick();
  await settle();
  tree = view.render();
  assert.equal(content(tree).props.wizard.step, 1);
  assert.equal(view.calls.length, 1);
  // The checkpointed choice is still there when the farmer returns.
  assert.equal(
    view.wizard.answerOn(content(tree).props.wizard, 2).value,
    "red",
  );

  // Nothing changed on step 1: back is free and makes no call.
  content(tree).props.actions.goTo(2);
  await settle();
  tree = view.render();
  assert.equal(content(tree).props.wizard.step, 2);
  assert.equal(view.calls.length, 1);
});

test("Save on Review finalizes once, updates the timeline through onSaved and shows the saved summary", async () => {
  const review = draft(
    { revision: 8, current_step: 7, can_review: true, can_finalize: true },
    settled(),
  );
  const result = {
    activity: { id: 8, status: "in_progress", tools_remaining: 0 },
    stats: {},
    current_stage_id: null,
    section: { key: "before_sowing:8", done_count: 0, total_count: 1 },
    soil_assessment: record(31),
  };
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(payload({ state: "draft", draft: review })),
      ok(
        payload({
          state: "saved",
          saved: record(31),
          history: { available: true, count: 1 },
        }),
      ),
    ],
    finalizeSoilAssessment: [ok(result, "Soil assessment saved.")],
  });
  let tree = await opened(view);
  assert.equal(content(tree).props.wizard.view, "review");
  footerButton(tree, "save").props.onClick();
  await settle();
  tree = view.render();
  assert.deepEqual(clone(view.calls[1]), [
    "finalizeSoilAssessment",
    activityTarget,
    5,
    { revision: 8 },
  ]);
  assert.equal(view.saved.length, 1);
  assert.equal(view.saved[0].soil_assessment.id, 31);
  assert.deepEqual(view.toasts, [["success", "Soil assessment saved."]]);
  assert.equal(content(tree).props.wizard.view, "summary");
  // No usage call exists; the timeline is updated from the finalize response only.
  assert.deepEqual(names(view.calls), [
    "getSoilAssessmentSmartAction",
    "finalizeSoilAssessment",
    "getSoilAssessmentSmartAction",
  ]);
  assert.ok(footerButton(tree, "newAssessment"));
});

test("notes typed on Review are saved before finalizing; a failed save keeps everything open for Retry", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(
        payload({
          state: "draft",
          draft: draft(
            {
              revision: 8,
              current_step: 7,
              can_review: true,
              can_finalize: true,
            },
            settled(),
          ),
        }),
      ),
    ],
    saveSoilAssessmentProgress: [
      ok(
        draft(
          {
            revision: 9,
            current_step: 7,
            can_review: true,
            can_finalize: true,
            notes: "Hard after rain",
          },
          settled(),
        ),
      ),
    ],
    finalizeSoilAssessment: [{ success: false, message: "Could not save." }],
  });
  let tree = await opened(view);
  content(tree).props.actions.setNotes("  Hard after rain ");
  tree = view.render();
  footerButton(tree, "save").props.onClick();
  await settle();
  tree = view.render();
  assert.deepEqual(clone(view.calls.slice(1)), [
    [
      "saveSoilAssessmentProgress",
      activityTarget,
      5,
      { revision: 8, current_step: 7, notes: "Hard after rain" },
    ],
    // Finalize sends the revision the notes save returned.
    ["finalizeSoilAssessment", activityTarget, 5, { revision: 9 }],
  ]);
  assert.equal(content(tree).props.wizard.view, "review");
  assert.equal(view.saved.length, 0);
  assert.equal(footerButton(tree, "save").props.disabled, false);
  assert.ok(textOf(footerNotice(tree)).includes("Could not save."));
});

test("photos chosen together upload one after another with the latest revision", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(
        payload({
          state: "draft",
          draft: draft(
            { revision: 8, current_step: 7, can_review: true },
            settled(),
          ),
        }),
      ),
    ],
    uploadSoilAssessmentPhoto: [
      ok(draft({ revision: 9, current_step: 7, can_review: true }, settled())),
      ok(draft({ revision: 10, current_step: 7, can_review: true }, settled())),
    ],
  });
  const tree = await opened(view);
  const { actions } = content(tree).props;
  // No re-render between the two uploads, as when several files are chosen.
  assert.equal(await actions.uploadPhoto("one.jpg"), true);
  assert.equal(await actions.uploadPhoto("two.jpg"), true);
  const revisions = view.calls
    .filter((call) => call[0] === "uploadSoilAssessmentPhoto")
    .map((call) => call[3].get("revision"));
  assert.deepEqual(revisions, ["8", "9"]);
  assert.equal(content(view.render()).props.wizard.draft.revision, 10);
});

test("closing with an unsaved choice asks first; Save progress & close persists the category without finalizing", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(
        payload({
          state: "draft",
          draft: draft(
            { revision: 2, current_step: 2 },
            { soil_texture: "loamy" },
          ),
        }),
      ),
    ],
    saveSoilAssessmentStep: [
      ok(
        draft(
          { revision: 3, current_step: 3 },
          { soil_texture: "loamy", soil_color: "red" },
        ),
      ),
    ],
  });
  let tree = await opened(view);
  // Nothing changed yet: Close just closes.
  tree.props.onClose();
  assert.equal(view.closed(), 1);
  content(tree).props.actions.select("red");
  tree = view.render();
  tree.props.onClose();
  tree = view.render();
  const confirm = find(tree, "CropConfirmDialog");
  assert.ok(confirm);
  assert.equal(confirm.props.confirmLabel, "saveAndClose");
  await confirm.props.onConfirm();
  assert.equal(view.closed(), 2);
  assert.deepEqual(clone(view.calls[1]), [
    "saveSoilAssessmentStep",
    activityTarget,
    5,
    2,
    { revision: 2, selected_option_ids: [206], reused_previous: false },
  ]);
  assert.ok(!names(view.calls).includes("finalizeSoilAssessment"));
  assert.ok(!names(view.calls).includes("discardSoilAssessmentDraft"));
});

test("Discard removes the unfinished assessment after confirming", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(
        payload({
          state: "draft",
          draft: draft({ revision: 2, current_step: 2 }),
        }),
      ),
    ],
    discardSoilAssessmentDraft: [ok(payload(), "Soil assessment discarded.")],
  });
  let tree = await opened(view);
  nodes(tree)
    .find((node) => node.type === "button" && textOf(node) === "discard")
    .props.onClick();
  tree = view.render();
  const confirm = find(tree, "CropConfirmDialog");
  assert.equal(confirm.props.danger, true);
  await confirm.props.onConfirm();
  tree = view.render();
  assert.deepEqual(clone(view.calls[1]), [
    "discardSoilAssessmentDraft",
    activityTarget,
    5,
  ]);
  assert.equal(content(tree).props.wizard.draft, null);
  assert.equal(content(tree).props.wizard.step, 1);
  assert.deepEqual(view.toasts, [["success", "Soil assessment discarded."]]);
  assert.equal(find(tree, "CropConfirmDialog"), undefined);
});

test("history opens over the wizard for one question, and closing it keeps the wizard as it was", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(
        payload({
          history: { available: true, count: 2 },
          previous: previous(),
        }),
      ),
    ],
  });
  let tree = await opened(view);
  content(tree).props.actions.select("clayey");
  tree = view.render();
  assert.equal(find(tree, "SoilAssessmentHistory"), undefined);
  content(tree).props.onHistory("soil_texture");
  tree = view.render();
  const history = find(tree, "SoilAssessmentHistory");
  assert.equal(history.props.field, "soil_texture");
  assert.equal(history.props.referenceId, 31);
  assert.deepEqual(clone(history.props.target), activityTarget);
  history.props.onClose();
  tree = view.render();
  assert.equal(find(tree, "SoilAssessmentHistory"), undefined);
  assert.equal(
    view.wizard.answerOn(content(tree).props.wizard, 1).value,
    "clayey",
  );
  // All History from the summary footer is `null`: every assessment.
  assert.ok(!names(view.calls).includes("getSoilAssessmentHistory"));
});

test("the history panel loads its first page, appends Load more, and retries a failed page", async () => {
  const runtime = hooks();
  const calls = [];
  const pages = [
    {
      success: true,
      data: { items: [record(31)], current_page: 1, last_page: 2, total: 2 },
    },
    { success: false, message: "Network down." },
    {
      success: true,
      data: { items: [record(20)], current_page: 2, last_page: 2, total: 2 },
    },
  ];
  const History = load(shared + "SoilAssessmentHistory.tsx", {
    react: runtime.react,
    "next/image": "Image",
    "next-intl": { useTranslations: translate },
    "@/actions/account/farm-crop-timeline": {
      getSoilAssessmentHistory: async (...args) => {
        calls.push(args);
        return pages.shift();
      },
    },
    "@/icons": icons,
    "../../../crop-timeline/_components/TimelineDialogShell":
      "TimelineDialogShell",
    "../../../crops/_components/CropUi": {
      CropNotice: "CropNotice",
      cropButton: "button",
    },
    "./SoilAssessmentImage": "SoilAssessmentImage",
    "./soilAssessmentImages": { soilPhotoUrl: () => "/photo" },
    "./soilAssessmentWizard": wizardModule(),
    "../soil-report/SoilReportSummaryCard": "SoilReportSummaryCard",
  }).default;
  let closed = 0;
  const props = {
    target: { type: "farm", id: 4 },
    field: null,
    questions: questions(),
    referenceId: 31,
    onClose: () => (closed += 1),
  };
  const render = () => runtime.render(History, props);
  render();
  await settle();
  let tree = render();
  assert.equal(tree.type, "TimelineDialogShell");
  assert.equal(tree.props.title, "soilAssessment.allHistoryTitle");
  const loadMore = () =>
    nodes(tree).find(
      (node) =>
        node.type === "button" &&
        textOf(node).includes("soilAssessment.loadMore"),
    );
  loadMore().props.onClick();
  render();
  await settle();
  tree = render();
  assert.ok(textOf(find(tree, "CropNotice")).includes("Network down."));
  nodes(find(tree, "CropNotice"))
    .find((node) => node.type === "button")
    .props.onClick();
  render();
  await settle();
  tree = render();
  assert.deepEqual(clone(calls), [
    [{ type: "farm", id: 4 }, null, 1],
    [{ type: "farm", id: 4 }, null, 2],
    [{ type: "farm", id: 4 }, null, 2],
  ]);
  // Two assessments listed, no more pages, and Close closes.
  assert.equal(
    nodes(tree).filter(
      (node) =>
        node.type === "button" && node.props["aria-expanded"] !== undefined,
    ).length,
    2,
  );
  assert.equal(loadMore(), undefined);
  tree.props.onClose();
  assert.equal(closed, 1);
});

test("every assessment's history rows have no soil report, the newest is Latest, and nothing opens over it", async () => {
  const runtime = hooks();
  const calls = [];
  const pages = [[record(31), record(25)], [record(20)]].map(
    (items, index) => ({
      success: true,
      data: { items, current_page: index + 1, last_page: 2, total: 3 },
    }),
  );
  const History = load(shared + "SoilAssessmentHistory.tsx", {
    react: runtime.react,
    "next/image": "Image",
    "next-intl": { useTranslations: translate },
    "@/actions/account/farm-crop-timeline": {
      getSoilAssessmentHistory: async (...args) => {
        calls.push(args.slice(1));
        return pages.shift();
      },
    },
    "@/icons": icons,
    "../../../crop-timeline/_components/TimelineDialogShell":
      "TimelineDialogShell",
    "../../../crops/_components/CropUi": {
      CropNotice: "CropNotice",
      cropButton: "button",
    },
    "./SoilAssessmentImage": "SoilAssessmentImage",
    "./soilAssessmentImages": { soilPhotoUrl: () => "/photo" },
    "./soilAssessmentWizard": wizardModule(),
  }).default;
  const props = {
    target: activityTarget,
    field: null,
    questions: questions(),
    referenceId: null,
    onClose() {},
  };
  const render = () => runtime.render(History, props);
  render();
  await settle();
  let tree = render();
  nodes(tree)
    .find((node) => node.type === "button" && textOf(node).includes("loadMore"))
    .props.onClick();
  render();
  await settle();
  tree = render();
  // One request per page; no page loads twice.
  assert.deepEqual(clone(calls), [
    [null, 1],
    [null, 2],
  ]);
  // Nothing opens over the history: no slot for another screen.
  assert.equal(
    fs
      .readFileSync(shared + "SoilAssessmentHistory.tsx", "utf8")
      .includes("children"),
    false,
  );
  assert.equal(
    nodes(tree).filter((node) => node.type === "SoilReportSummaryCard").length,
    0,
  );
  const sources = nodes(tree).filter((node) => node.type?.name === "Source");
  assert.deepEqual(
    sources.map((source) => source.props.latest),
    [true, false, false],
  );
});

test("a completed crop shows only its summary and history, with no New Assessment or editing", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(
        payload({
          state: "saved",
          saved: record(),
          history: { available: true, count: 1 },
          permissions: {
            can_edit: false,
            read_only_message: "This crop is no longer active.",
          },
        }),
      ),
    ],
  });
  const tree = await opened(view);
  assert.equal(content(tree).props.wizard.view, "summary");
  assert.equal(content(tree).props.disabled, true);
  assert.equal(footerButton(tree, "newAssessment"), undefined);
  assert.ok(footerButton(tree, "history"));
  assert.ok(
    textOf(nodes(tree).filter((node) => node.type === "CropNotice")).includes(
      "no longer active",
    ),
  );
});

const savedPayload = () =>
  payload({
    state: "saved",
    saved: record(31),
    history: { available: true, count: 2 },
  });

test("the saved summary has History, New Assessment and Close, and no soil report", async () => {
  const view = dialog({
    getSoilAssessmentSmartAction: [ok(savedPayload())],
  });
  let tree = await opened(view);
  assert.equal("reportBanner" in content(tree).props, false);
  const labels = nodes(tree.props.footer)
    .filter((node) => node.type === "button")
    .map((node) => textOf(node));
  assert.deepEqual(labels, ["history", "newAssessment", "close"]);
  assert.match(footerButton(tree, "close").props.className, /^primary/);

  // History opens over the summary; closing it returns there.
  footerButton(tree, "history").props.onClick();
  tree = view.render();
  const history = find(tree, "SoilAssessmentHistory");
  assert.equal(history.props.field, null);
  history.props.onClose();
  tree = view.render();
  assert.equal(find(tree, "SoilAssessmentHistory"), undefined);
  assert.equal(content(tree).props.wizard.view, "summary");
  footerButton(tree, "close").props.onClick();
  assert.equal(view.closed(), 1);
});

test("Save applies the timeline change and shows the saved summary; no report opens", async () => {
  const review = draft(
    { revision: 8, current_step: 7, can_review: true, can_finalize: true },
    settled(),
  );
  const view = dialog({
    getSoilAssessmentSmartAction: [
      ok(payload({ state: "draft", draft: review })),
      ok(savedPayload()),
    ],
    finalizeSoilAssessment: [
      ok(
        {
          activity: { id: 8, status: "in_progress", tools_remaining: 0 },
          stats: {},
          current_stage_id: null,
          section: { key: "before_sowing:8", done_count: 1, total_count: 1 },
          soil_assessment: record(31),
        },
        "Soil assessment saved.",
      ),
    ],
  });
  footerButton(await opened(view), "save").props.onClick();
  await settle();
  const tree = view.render();
  assert.equal(view.saved.length, 1);
  assert.equal(view.saved[0].activity.id, 8);
  assert.equal(content(tree).props.wizard.view, "summary");
  assert.equal(find(tree, "SoilAssessmentHistory"), undefined);
  assert.deepEqual(view.toasts, [["success", "Soil assessment saved."]]);
});

test("opened on the history there is no wizard below, and closing the history closes the dialog", async () => {
  const list = dialog({}, savedPayload(), activityTarget, {
    initialView: { screen: "history" },
  });
  const tree = await opened(list);
  assert.equal(tree.type, "SoilAssessmentHistory");
  assert.equal(tree.props.field, null);
  assert.equal(tree.props.questions.length, 6);
  tree.props.onClose();
  assert.equal(list.closed(), 1);
});

test("the question screen renders every option from the API: 14/12/7/7/8/16 cards, radios or checkboxes", () => {
  const Question = load(shared + "SoilAssessmentQuestion.tsx", {
    react: { useRef: () => ({ current: [] }) },
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "../../../crops/_components/CropUi": { cropButton: "button" },
    "./SoilAssessmentConditionConfirm": "SoilAssessmentConditionConfirm",
    "./SoilAssessmentOptionCard": "SoilAssessmentOptionCard",
  }).default;
  const counts = questions().map((question) => {
    const tree = Question({
      question,
      selection: undefined,
      reuse: undefined,
      previous: null,
      previousSource: "",
      confirming: false,
      disabled: false,
      historyAvailable: false,
      onSelect() {},
      onUsePrevious() {},
      onConfirmSame() {},
      onConfirmChanged() {},
      onHistory() {},
    });
    const cards = nodes(tree).filter(
      (node) => node.type === "SoilAssessmentOptionCard",
    );
    assert.ok(
      cards.every((card) => card.props.selected === false),
      question.field,
    );
    assert.equal(cards[0].props.multiple, question.mode === "multiple");
    const group = nodes(tree).find(
      (node) =>
        node.props?.role === "radiogroup" || node.props?.role === "group",
    );
    // Two columns on phones.
    assert.match(group.props.className, /grid-cols-2 .*sm:grid-cols-3/);
    // No Use Previous Answer without a reusable previous answer.
    assert.ok(!textOf(tree).includes("usePrevious"));
    return cards.length;
  });
  assert.deepEqual(counts, [14, 12, 7, 7, 8, 16]);
});

test("reserved choices keep their icons and option image paths are supplied by the API", () => {
  const { soilVisual } = load(shared + "soilAssessmentImages.ts", {
    "@/icons": icons,
  });
  assert.equal(soilVisual("soil_texture_other").icon, "MapLayersIcon");
  assert.equal(soilVisual("soil_texture_unknown").icon, "CircleHelpIcon");
  assert.equal(soilVisual("soil_problems_no_problem").icon, "CheckCircleIcon");
  assert.equal(soilVisual("soil_texture_new_option").icon, "AlertIcon");
  assert.doesNotMatch(
    fs.readFileSync(shared + "soilAssessmentImages.ts", "utf8"),
    /soil_texture_loamy|loamy-soil-field/,
  );
});

test("an option card shows its whole photo in a 4:3 frame, or the small icon tile, as decorative lazy next/image", () => {
  const images = load(shared + "soilAssessmentImages.ts", {
    "@/icons": icons,
  });
  const SoilImage = load(shared + "SoilAssessmentImage.tsx", {
    "next/image": "Image",
    react: { useState: () => [null, () => {}] },
    "./soilAssessmentImages": images,
  }).default;
  const Card = load(shared + "SoilAssessmentOptionCard.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "./SoilAssessmentImage": "SoilAssessmentImage",
    "./soilAssessmentImages": images,
  }).default;
  const card = Card({
    option: {
      code: "loamy",
      label: "Loam",
      other_label: "दोमट मिट्टी",
      image: "soil_texture_loamy",
      image_url: "/images/soil-assessment/soil-types/loamy-soil-field.png",
    },
    multiple: false,
    selected: true,
    disabled: false,
    onToggle() {},
  });
  // The whole card is the radio; the picture fills its width.
  assert.deepEqual(
    [find(card, "button").type, find(card, "button").props["aria-checked"]],
    ["button", true],
  );
  const picture = find(card, "SoilAssessmentImage").props;
  assert.deepEqual([picture.fit, picture.className], ["contain", "size-full"]);
  const pictureFrame = nodes(card).find(
    (node) => node.props?.children?.type === "SoilAssessmentImage",
  );
  assert.match(pictureFrame.props.className, /aspect-4\/3 w-full/);
  assert.match(textOf(card), /Loamदोमट मिट्टी/);
  // Don't Know keeps the small icon tile of the earlier cards.
  const unknown = Card({
    option: {
      code: "unknown",
      label: "Don't Know",
      other_label: "पता नहीं",
      image: "soil_texture_unknown",
    },
    multiple: false,
    selected: false,
    disabled: false,
    onToggle() {},
  });
  assert.equal(find(unknown, "SoilAssessmentImage").props.className, "size-16");

  const frame = SoilImage(picture);
  assert.equal(frame.props["aria-hidden"], "true");
  const image = find(frame, "Image").props;
  assert.deepEqual(
    [image.src, image.alt, image.fill, image.className, image.loading],
    [
      "/images/soil-assessment/soil-types/loamy-soil-field.png",
      "",
      true,
      "object-contain",
      undefined,
    ],
  );
  assert.match(image.sizes, /45vw$/);
  // Thumbnails fill their square; icons stay icons.
  assert.equal(
    find(
      SoilImage({
        imageKey: "soil_color_black",
        imageUrl: "/images/soil-assessment/soil-colors/black-soil.png",
      }),
      "Image",
    ).props.className,
    "object-cover",
  );
  assert.equal(
    find(SoilImage({ imageKey: "soil_problems_other" }), "Image"),
    undefined,
  );
});

test("a previous answer is offered for reuse only while all its options are still offered", () => {
  const {
    soilAssessmentReducer: reduce,
    previousAnswer,
    answerOn,
  } = wizardModule();
  const old = previous();
  old.answers.soil_texture = answer("retired_texture");
  old.answers.soil_color = answer("white_gray");
  old.answers.soil_problems = answer(["waterlogging", "retired_problem"]);
  let state = reduce(null, {
    type: "loaded",
    restored: false,
    payload: payload({ previous: old }),
  });
  const [texture, color, water, , , problems] = state.payload.questions;
  assert.equal(previousAnswer(state, texture), null);
  assert.equal(previousAnswer(state, color), null);
  assert.equal(previousAnswer(state, problems), null);
  assert.equal(previousAnswer(state, water).value, "retains_moisture");
  // Use Previous Answer does nothing on a retired answer.
  state = reduce(state, { type: "usePrevious" });
  assert.equal(answerOn(state, 1).value, null);
});

test("soil photos are streamed by the signed-in proxy route for an activity or a farm", () => {
  const { soilPhotoUrl } = load(shared + "soilAssessmentImages.ts", {
    "@/icons": icons,
  });
  assert.equal(
    soilPhotoUrl(activityTarget, "drafts", 5, "abc"),
    "/account/smart-actions/soil-assessment/photos/activity/8/drafts/5/abc",
  );
  assert.equal(
    soilPhotoUrl({ type: "farm", id: 4 }, "history", 31, "def"),
    "/account/smart-actions/soil-assessment/photos/farm/4/history/31/def",
  );
  assert.ok(
    fs.existsSync(
      base +
        "smart-actions/soil-assessment/photos/[target]/[id]/[source]/[record]/[photo]/route.ts",
    ),
  );
});

test("English and Hindi Soil Assessment messages have the same keys and placeholders", () => {
  const en = JSON.parse(fs.readFileSync("src/messages/en.json", "utf8"))
    .farmerCropTimeline.smartActions.soilAssessment;
  const hi = JSON.parse(fs.readFileSync("src/messages/hi.json", "utf8"))
    .farmerCropTimeline.smartActions.soilAssessment;
  assert.deepEqual(Object.keys(hi).sort(), Object.keys(en).sort());
  const placeholders = (text) =>
    [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const key of Object.keys(en))
    assert.deepEqual(placeholders(hi[key]), placeholders(en[key]), key);
  // Every key the shared components use exists (the dialog lives there too).
  const used = new Set();
  for (const file of fs.readdirSync(shared).map((name) => shared + name)) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/\bts?\(\s*"([a-zA-Z]+)"/g))
      used.add(match[1]);
    for (const match of source.matchAll(/\bt\(\s*"soilAssessment\.(\w+)"/g))
      used.add(match[1]);
  }
  for (const key of used)
    if (!["close", "retry", "loading"].includes(key))
      assert.ok(Object.hasOwn(en, key), key);
});

test("the Crop Timeline opens the shared dialog for its activity and applies only activity results", () => {
  const Wrapper = load(adapter, {
    "next-intl": { useTranslations: translate },
    "../../../../_components/smart-actions/soil-assessment/SoilAssessmentDialog":
      "SoilAssessmentDialog",
    "../../CategoryIcon": { IconTile: "IconTile" },
  }).default;
  const applied = [];
  let closed = 0;
  const props = {
    action: {
      key: "soil_assessment",
      label: "Soil Assessment",
      icon: "ShovelIcon",
      tone: "amber",
    },
    activity: {
      id: 8,
      title: "Soil and Field Assessment",
      smart_actions: [{ key: "soil_assessment" }, { key: "soil_test" }],
    },
    timeline: { id: 5, crop: { name: "Wheat", farm: "Mall" } },
    onClose: () => (closed += 1),
    onEditCrop() {},
    onSaved: (result) => applied.push(result.activity.id),
    onOpenAction() {},
  };
  const tree = Wrapper(props);
  assert.equal(tree.type, "SoilAssessmentDialog");
  assert.deepEqual(clone(tree.props.target), { type: "activity", id: 8 });
  assert.equal(tree.props.title, "Soil Assessment");
  assert.equal(tree.props.icon.type, "IconTile");
  assert.equal(tree.props.initialView, undefined);
  tree.props.onSaved({ activity: { id: 8 }, soil_assessment: record() });
  tree.props.onSaved({ soil_assessment: record() });
  assert.deepEqual(applied, [8]);
  tree.props.onClose();
  assert.equal(closed, 1);
  // No report wiring is left: no current report, no Soil Test drawn over one.
  for (const removed of ["currentReport", "onReportCreated", "renderSoilTest"])
    assert.equal(removed in tree.props, false, removed);

  // Opened on the history, the view passes straight through.
  const history = Wrapper({ ...props, initialView: { screen: "history" } });
  assert.deepEqual(clone(history.props.initialView), { screen: "history" });
});

test("the Farm Manager opens the same dialog for the whole farm, with no timeline update", () => {
  const Wrapper = load(
    base + "farms/_components/FarmSoilAssessmentDialog.tsx",
    {
      "next-intl": { useTranslations: translate },
      "../../_components/smart-actions/soil-assessment/SoilAssessmentDialog":
        "SoilAssessmentDialog",
      "../../crop-timeline/_components/CategoryIcon": { IconTile: "IconTile" },
    },
  ).default;
  let closed = 0;
  const tree = Wrapper({
    farm: { id: 4, name: "Aadi Likha" },
    onClose: () => (closed += 1),
  });
  assert.equal(tree.type, "SoilAssessmentDialog");
  assert.deepEqual(clone(tree.props.target), { type: "farm", id: 4 });
  assert.equal(tree.props.title, "soilAssessment");
  assert.equal(tree.props.fallbackSubtitle, "Aadi Likha");
  assert.equal(tree.props.onSaved, undefined);
  tree.props.onClose();
  assert.equal(closed, 1);
});

test("effect replay coalesces initialization without creating an assessment", async () => {
  const view = dialog({});
  view.render();
  view.replayEffects();
  await settle();
  assert.equal(
    view.calls.filter(([name]) => name === "getSoilAssessmentSmartAction")
      .length,
    1,
  );
  assert.equal(
    view.calls.some(([name]) => name === "startSoilAssessmentDraft"),
    false,
  );
  assert.ok(content(view.render()).props.wizard);
});

test("launch activities use the returned shared draft ID and exact timestamp while direct farms keep their own draft", async () => {
  const timestamp = "2026-12-03T12:00:00.123456Z";
  for (const target of [
    { type: "activity", id: 8 },
    { type: "activity", id: 9 },
    { type: "farm", id: 6 },
  ]) {
    const id = target.type === "activity" ? 45 : 46;
    const serverDraft = draft({
      id,
      expected_updated_at: timestamp,
      farm_id: 6,
      crop_id: target.type === "farm" ? null : 3,
      farm_crop_cycle_id: target.type === "farm" ? null : 101,
      completed_step: 0,
    });
    const view = dialog(
      {
        saveSoilAssessmentStep: [
          ok({ ...serverDraft, completed_step: 1, current_step: 2 }),
        ],
      },
      payload({ state: "draft", draft: serverDraft }),
      target,
    );
    let tree = await opened(view);
    assert.equal(content(tree).props.wizard.draft.id, id);
    content(tree).props.actions.select("loamy");
    tree = view.render();
    footerButton(tree, "next").props.onClick();
    await settle();
    assert.deepEqual(clone(view.calls[1]), [
      "saveSoilAssessmentStep",
      target,
      id,
      1,
      {
        expected_updated_at: timestamp,
        selected_option_ids: [101],
        reused_previous: false,
      },
    ]);
    assert.equal(
      view.calls.some(([name]) => name === "startSoilAssessmentDraft"),
      false,
    );
  }
});

test("a shared draft created elsewhere is reviewed before the local new answer can overwrite it", async () => {
  const view = dialog({
    startSoilAssessmentDraft: [
      ok(
        draft(
          { id: 45, completed_step: 2, current_step: 3 },
          { soil_texture: "sandy", soil_color: "black" },
        ),
      ),
    ],
  });
  let tree = await opened(view);
  content(tree).props.actions.select("loamy");
  tree = view.render();
  footerButton(tree, "next").props.onClick();
  await settle();
  tree = view.render();
  assert.equal(
    view.calls.some(([name]) => name === "saveSoilAssessmentStep"),
    false,
  );
  assert.equal(
    view.wizard.answerOn(content(tree).props.wizard, 1).value,
    "loamy",
  );
  assert.ok(textOf(footerNotice(tree)).includes("sharedDraftReady"));
  footerButton(tree, "next").props.onClick();
  await settle();
  assert.equal(
    view.calls.filter(([name]) => name === "startSoilAssessmentDraft").length,
    1,
  );
  assert.equal(
    view.calls.some(([name]) => name === "saveSoilAssessmentStep"),
    false,
  );
});
