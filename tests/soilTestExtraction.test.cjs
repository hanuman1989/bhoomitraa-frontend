const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

// Soil Test report reading: the loader's polling, resuming, the review form
// (the same results form in "review" mode), the failure and the summary.

const base = "src/app/[locale]/(account)/account/(protected)/";
const shared = base + "_components/smart-actions/soil-test/";
const timeline = base + "crop-timeline/_components/smart-actions/soil-test/";
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => {
  for (let i = 0; i < 8; i++) await tick();
};

/** Runs a TypeScript module in a sandbox with only the given imports and globals. */
function load(file, deps = {}, globals = {}) {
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
    File,
    URL,
    crypto,
    Date,
    ...globals,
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

/** A tiny hook runtime: state, refs, effects (cleanup on change) and effect events. */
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
    useRef(initial) {
      return (slots[cursor++] ??= { current: initial });
    },
    useEffect(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps))
        queue.push(() => {
          slots[i]?.cleanup?.();
          slots[i] = { deps, cleanup: fn() };
        });
    },
    useEffectEvent: (fn) => fn,
  };
  return {
    react,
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

/** Fake time: timers wait until fired, and Date.now() is the fake clock. */
function fakeClock() {
  let now = 0;
  let id = 0;
  const timers = new Map();
  return {
    globals: {
      Date: { now: () => now },
      setTimeout: (fn, ms) => {
        timers.set(++id, { fn, ms });
        return id;
      },
      clearTimeout: (key) => timers.delete(key),
    },
    pending: () => [...timers.values()].map((timer) => timer.ms),
    advance: (ms) => {
      now += ms;
    },
    async fire() {
      const [[key, timer]] = timers;
      timers.delete(key);
      now += timer.ms;
      timer.fn();
      await settle();
    },
  };
}

/** A browser tab that can be hidden and shown again. */
function fakePage() {
  let listeners = [];
  return {
    hidden: false,
    addEventListener: (_, fn) => listeners.push(fn),
    removeEventListener: (_, fn) => {
      listeners = listeners.filter((listener) => listener !== fn);
    },
    show() {
      this.hidden = false;
      listeners.forEach((listener) => listener());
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
const find = (tree, type) => nodes(tree).filter((node) => node.type === type);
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
const intl = { useTranslations: () => translator };
const icons = new Proxy({}, { get: (_, name) => name });
const cropUi = {
  CropNotice: "CropNotice",
  cropButton: "button",
  cropPrimary: "primary",
  cropControl: "control",
};
// Values made inside the module sandbox compare as plain JSON.
const clone = (value) => JSON.parse(JSON.stringify(value));

const units = (...codes) => codes.map((code) => ({ code, label: code }));
function parameter(code, group, extra = {}) {
  return {
    code,
    label: `${code} label`,
    other_label: `${code} (hi)`,
    short_label: code,
    other_short_label: `${code} (hi)`,
    group,
    icon: null,
    symbol: null,
    unitless: false,
    units: units("ppm", "mg_kg"),
    default_unit: "ppm",
    basis_options: [],
    method_options: [],
    max: 1000000,
    max_decimals: 6,
    ...extra,
  };
}
const parameters = [
  parameter("soil_ph", "primary", {
    unitless: true,
    units: [],
    default_unit: null,
    max: 14,
  }),
  parameter("nitrogen", "primary", {
    units: units("kg_ha", "mg_kg", "ppm"),
    default_unit: "kg_ha",
  }),
  parameter("phosphorus", "primary", {
    units: units("kg_ha", "mg_kg", "ppm"),
    default_unit: "kg_ha",
    basis_options: units("p", "p2o5"),
  }),
  parameter("potassium", "primary", {
    units: units("kg_ha", "mg_kg", "ppm"),
    default_unit: "kg_ha",
  }),
  parameter("zinc", "more"),
  parameter("boron", "more"),
];

/** A value read from the report, as the API sends it. */
function candidate(code, value, extra = {}) {
  return {
    parameter_code: code,
    reported_value: value,
    qualifier: "eq",
    unit_code: null,
    reporting_basis: null,
    test_method: null,
    reading_status: "clear",
    issues: [],
    source: { file_id: "f1", page: 1, text: `${code} ${value}` },
    ...extra,
  };
}

/** The reading state the loader polls. */
function reading(status, extra = {}) {
  return {
    soil_test_id: 41,
    status,
    status_label: status,
    attempt_id:
      status === "not_requested"
        ? null
        : "6f1c7c3e-2b4a-4a51-9a52-0b1f0f6d2a11",
    report_revision:
      status === "review_required" ? "2026-11-24T06:00:00.000000Z" : null,
    attempts: 1,
    candidate_count: 0,
    metadata: null,
    candidates: [],
    not_reported: [],
    warnings: [],
    error: null,
    error_label: null,
    can_start: false,
    can_retry: false,
    can_confirm: status === "review_required",
    ...extra,
  };
}

const extractionHook = () =>
  load(timeline + "useSoilTestExtraction.ts", {
    react: {},
    "next-intl": intl,
    "@/actions/account/farm-crop-timeline": {},
  });

test("the loader waits 3 s at first, then 5 s and 10 s; failed requests wait longer, up to 30 s", () => {
  const { pollDelay } = extractionHook();
  assert.deepEqual(
    [0, 29_999, 30_000, 179_999, 180_000].map((ms) => pollDelay(ms, 0)),
    [3000, 3000, 5000, 5000, 10000],
  );
  assert.deepEqual(
    [1, 2, 3, 6].map((failures) => pollDelay(0, failures)),
    [6000, 12000, 24000, 30000],
  );
  assert.equal(pollDelay(200_000, 2), 30000);
});

test("opening resumes backend state and starts only eligible legacy reports", () => {
  const { readingScreen, isReading } = extractionHook();
  assert.equal(readingScreen(reading("pending")), "extraction-progress");
  assert.equal(readingScreen(reading("processing")), "extraction-progress");
  assert.equal(readingScreen(reading("review_required")), "extraction-review");
  assert.equal(readingScreen(reading("failed")), "extraction-failed");
  assert.equal(readingScreen(reading("completed")), "summary");
  assert.equal(readingScreen(reading("not_requested")), "summary");
  // A crop that is no longer active never opens the review.
  assert.equal(
    readingScreen(reading("review_required", { can_confirm: false })),
    "summary",
  );
  assert.deepEqual(
    ["pending", "processing", "review_required", "failed"].map(isReading),
    [true, true, false, false],
  );

  // Upload starts on the backend; opening starts only a legacy not-requested report
  // when the backend says it is eligible.
  const dialog = fs.readFileSync(
    timeline + "SoilTestSmartActionDialog.tsx",
    "utf8",
  );
  assert.match(
    dialog,
    /const resume = useEffectEvent\(\s*\(reportId: number\) => void openReading\(reportId\),?\s*\);/,
  );
  assert.match(
    dialog,
    /if \(!data \|\| resumed\.current\) return;\s+resumed\.current = true;\s+const reportId =\s+data\.resumable_report_id \?\? data\.displayed_report\?\.id \?\? null;\s+if \(reportId\) resume\(reportId\);/,
  );
  const openReading = dialog.slice(
    dialog.indexOf("async function openReading"),
    dialog.indexOf("function showReading"),
  );
  assert.match(openReading, /reading\.load\(reportId\)/);
  assert.match(openReading, /state\.status === "not_requested" && state\.can_start/);
  assert.match(openReading, /reading\.start\(reportId\)/);
  assert.match(openReading, /state = await reading\.load\(reportId\)/);
  const afterUpload = dialog.slice(
    dialog.indexOf("async function afterUpload"),
    dialog.indexOf("async function confirmReview"),
  );
  assert.match(afterUpload, /reading\.load\(saved\.id\)/);
  assert.doesNotMatch(afterUpload, /saved\.extraction/);
  assert.doesNotMatch(afterUpload, /reading\.start/);
});

test("the loader polls one request at a time, pauses while the tab is hidden and stops when the reading ends", async () => {
  const runtime = hooks();
  const time = fakeClock();
  const page = fakePage();
  const answers = [];
  const calls = [];
  const { useSoilTestExtraction } = load(
    timeline + "useSoilTestExtraction.ts",
    {
      react: runtime.react,
      "next-intl": intl,
      "@/actions/account/farm-crop-timeline": {
        getSoilTestExtraction: (activityId, reportId) => {
          calls.push([activityId, reportId]);
          return new Promise((resolve, reject) =>
            answers.push({ resolve, reject }),
          );
        },
      },
    },
    { ...time.globals, document: page },
  );
  const settled = [];
  let watched = 41;
  const render = () =>
    runtime.render(
      () =>
        useSoilTestExtraction(8, watched, (state) =>
          settled.push(state.status),
        ),
      {},
    );

  render();
  assert.deepEqual(time.pending(), [3000]);
  assert.equal(calls.length, 0);

  await time.fire();
  assert.deepEqual(calls, [[8, 41]]);
  // Showing the tab while a request waits sends no second request.
  page.show();
  assert.equal(calls.length, 1);
  answers[0].resolve({ success: true, data: reading("pending") });
  await settle();
  assert.equal(render().state.status, "pending");
  assert.deepEqual(time.pending(), [3000]);

  // A lost connection is not a failed reading: a notice, and a longer wait.
  await time.fire();
  answers[1].reject(new Error("offline"));
  await settle();
  assert.equal(render().connectionProblem, true);
  assert.deepEqual(settled, []);
  assert.deepEqual(time.pending(), [6000]);

  await time.fire();
  answers[2].resolve({ success: true, data: reading("processing") });
  await settle();
  assert.equal(render().connectionProblem, false);
  assert.deepEqual(time.pending(), [3000]);

  // After 3 minutes: "Still reading", and a poll every 10 s.
  time.advance(190_000);
  await time.fire();
  answers[3].resolve({ success: true, data: reading("processing") });
  await settle();
  assert.equal(render().slow, true);
  assert.deepEqual(time.pending(), [10000]);

  // A hidden tab polls nothing until it is shown again.
  page.hidden = true;
  await time.fire();
  assert.equal(calls.length, 4);
  assert.deepEqual(time.pending(), []);
  page.show();
  await settle();
  assert.equal(calls.length, 5);
  answers[4].resolve({
    success: true,
    data: reading("review_required", { candidate_count: 3 }),
  });
  await settle();
  assert.deepEqual(settled, ["review_required"]);
  assert.deepEqual(time.pending(), []);

  // Leaving the loader stops polling; an answer that comes later is ignored.
  watched = 42;
  render();
  await time.fire();
  assert.deepEqual(calls.at(-1), [8, 42]);
  watched = null;
  render();
  answers[5].resolve({ success: true, data: reading("failed") });
  await settle();
  assert.deepEqual(settled, ["review_required"]);
  assert.deepEqual(time.pending(), []);
});

test("retry starts a reading and a refusal shows the API's reason", async () => {
  const runtime = hooks();
  const responses = [
    {
      success: false,
      message: "Validation failed.",
      errors: {
        extraction: [
          "This report cannot be read again. Please enter the values yourself.",
        ],
      },
    },
    { success: true, data: { soil_test_id: 41, status: "pending" } },
  ];
  const calls = [];
  const { useSoilTestExtraction } = load(
    timeline + "useSoilTestExtraction.ts",
    {
      react: runtime.react,
      "next-intl": intl,
      "@/actions/account/farm-crop-timeline": {
        startSoilTestExtraction: async (...args) => {
          calls.push(args);
          return responses.shift();
        },
      },
    },
    { document: fakePage() },
  );
  const render = () =>
    runtime.render(() => useSoilTestExtraction(8, null, () => {}), {});

  assert.equal(await render().start(41), false);
  assert.equal(
    render().error,
    "This report cannot be read again. Please enter the values yourself.",
  );
  assert.equal(await render().start(41), true);
  assert.equal(render().error, "");
  assert.deepEqual(calls, [
    [8, 41],
    [8, 41],
  ]);
});

test("the review is filled only with values that were read; the rest stay blank and nothing blank is sent", () => {
  const form = load(shared + "soilTestForm.ts");
  const drafts = form.draftsFromReading(parameters, [
    candidate("soil_ph", "8.40", { unit_code: "unitless" }),
    // The basis and method are prefilled as read, to check and edit.
    candidate("phosphorus", "35.00", {
      unit_code: "kg_ha",
      reporting_basis: "p",
      test_method: "Olsen's method",
    }),
    // A unit that was not read stays "Unit not known".
    candidate("potassium", "280"),
    // A value that could not be read stays blank.
    candidate("zinc", null, {
      reading_status: "unreadable",
      unit_code: "ppm",
    }),
  ]);
  assert.deepEqual(clone(drafts), {
    soil_ph: { value: "8.40", unit: "", basis: "", method: "" },
    nitrogen: { value: "", unit: "kg_ha", basis: "", method: "" },
    phosphorus: {
      value: "35.00",
      unit: "kg_ha",
      basis: "p",
      method: "Olsen's method",
    },
    potassium: { value: "280", unit: "", basis: "", method: "" },
    zinc: { value: "", unit: "ppm", basis: "", method: "" },
    boron: { value: "", unit: "ppm", basis: "", method: "" },
  });
  // Confirm & Save sends every filled value; a detail not written is left out.
  assert.deepEqual(clone(form.newResults(drafts)), {
    soil_ph: { reported_value: "8.40", unit_code: null },
    phosphorus: {
      reported_value: "35.00",
      unit_code: "kg_ha",
      reporting_basis: "p",
      test_method: "Olsen's method",
    },
    potassium: { reported_value: "280", unit_code: null },
  });

  // Report details: read values prefilled, blank ones sent as null, errors per field.
  const details = form.detailsFromReading({
    test_date: "2024-04-24",
    sample_collected_at: null,
    laboratory_name: "State Level Soil Testing Laboratory",
    report_number: null,
    sample_reference: null,
    sample_depth_from_cm: null,
    sample_depth_to_cm: null,
  });
  assert.deepEqual(clone(details), {
    testDate: "2024-04-24",
    sampleDate: "",
    laboratory: "State Level Soil Testing Laboratory",
    reportNumber: "",
  });
  assert.equal(
    form.detailsInput({
      testDate: "",
      sampleDate: "",
      laboratory: "",
      reportNumber: "",
    }),
    undefined,
  );
  assert.deepEqual(clone(form.detailsInput({ ...details, laboratory: "  " })), {
    test_date: "2024-04-24",
    sample_collected_at: null,
    laboratory_name: null,
    report_number: null,
  });
  assert.equal(
    form.detailsErrors({
      "metadata.sample_collected_at": ["Not after the test date."],
    }).sampleDate,
    "Not after the test date.",
  );
});

test("review mode is the same form with the review wording, a hint per read field and the review parts", () => {
  const Form = load(shared + "SoilTestResultsForm.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestParameterField": "SoilTestParameterField",
  }).default;
  const form = load(shared + "soilTestForm.ts");
  const props = {
    parameters,
    drafts: form.blankDrafts(parameters),
    errors: {},
    formError: "",
    moreOpen: false,
    shared: false,
    disabled: false,
    onChange() {},
    onToggleMore() {},
  };

  const manual = Form(props);
  assert.match(textOf(manual), /manualNotice/);
  assert.match(textOf(manual), /manualFooterNotice/);
  assert.doesNotMatch(textOf(manual), /review\./);

  const review = Form({
    ...props,
    mode: "review",
    hints: { nitrogen: "HINT" },
    beforeFields: "INTRO",
    afterFields: "DETAILS",
  });
  const text = textOf(review);
  for (const key of [
    "review.notice",
    "review.noticeOther",
    "review.bottomNotice",
    "review.bottomNoticeOther",
    "INTRO",
    "DETAILS",
  ])
    assert.match(text, new RegExp(key.replace(".", "\\.")), key);
  assert.doesNotMatch(text, /manualNotice/);
  const fields = find(review, "SoilTestParameterField");
  assert.equal(
    fields.find((field) => field.props.parameter.code === "nitrogen").props
      .hint,
    "HINT",
  );
  assert.equal(fields[0].props.hint, undefined);

  // The field shows its hint and links it, with the error, to the input.
  const Field = load(shared + "SoilTestParameterField.tsx", {
    react: { useState: (value) => [value, () => {}] },
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestParameterIcon": "SoilTestParameterIcon",
  }).default;
  const tree = Field({
    parameter: parameters[1],
    draft: form.blankDrafts(parameters).nitrogen,
    error: "Enter a number",
    hint: "From report · Page 1",
    disabled: false,
    onChange() {},
  });
  assert.equal(
    find(tree, "input")[0].props["aria-describedby"],
    "soil-test-nitrogen-hint soil-test-nitrogen-error",
  );
  assert.match(textOf(tree), /From report · Page 1/);
});

test("each read value says where it was found, or why to check it, or that it could not be read", () => {
  const Hint = load(shared + "SoilTestCandidateHint.tsx", {
    "next-intl": intl,
    "@/icons": icons,
  }).default;
  const clear = Hint({ candidate: candidate("soil_ph", "8.4") });
  assert.equal(textOf(clear), 'review.fromReport:{"page":1}');
  assert.equal(find(clear, "InfoIcon").length, 1);

  const check = Hint({
    candidate: candidate("nitrogen", "210", {
      reading_status: "ambiguous",
      issues: [
        {
          code: "unit_unrecognized",
          message: "The unit was not recognised. Please choose it.",
        },
      ],
    }),
  });
  assert.match(textOf(check), /review\.pleaseCheck/);
  assert.match(textOf(check), /The unit was not recognised/);
  // Never colour alone: a warning icon with the words.
  assert.equal(find(check, "AlertIcon").length, 1);

  const unreadable = Hint({
    candidate: candidate("zinc", null, {
      reading_status: "unreadable",
      source: { file_id: "f1", page: null, text: "Zn 0.?2" },
    }),
  });
  assert.match(textOf(unreadable), /review\.couldNotRead/);
  assert.match(
    textOf(unreadable),
    /review\.printedText:\{"text":"Zn 0\.\?2"\}/,
  );

  const repeatedIssues = Hint({
    candidate: candidate("nitrogen", "210", {
      reading_status: "ambiguous",
      issues: [
        { code: "unit_unrecognized", message: "Choose a unit." },
        { code: "unit_unrecognized", message: "Check the printed unit." },
      ],
    }),
  });
  assert.deepEqual(
    find(repeatedIssues, "span")
      .filter((node) => node.props.className === "block")
      .map((node) => node.key),
    ["unit_unrecognized-0", "unit_unrecognized-1"],
  );
});

test("the review shows View Original Report, the API's warnings and the tests the report does not have", () => {
  const Intro = load(shared + "SoilTestReviewIntro.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
  }).default;
  const opened = [];
  const props = {
    parameters,
    notReported: ["boron", "nitrogen"],
    warnings: [
      { code: "multiple_samples_detected", message: "More than one sample." },
    ],
    canViewOriginal: true,
    disabled: false,
    onViewOriginal: () => opened.push(true),
  };
  const tree = Intro(props);
  find(tree, "button")[0].props.onClick();
  assert.equal(opened.length, 1);
  const warning = find(tree, "CropNotice")[0];
  assert.equal(warning.props.warning, true);
  assert.equal(textOf(warning), "More than one sample.");
  // Registry labels, in registry order.
  assert.match(
    textOf(tree),
    /review\.notFound:\{"parameters":"nitrogen label, boron label"\}/,
  );
  assert.equal(
    find(Intro({ ...props, canViewOriginal: false }), "button").length,
    0,
  );
});

test("the upload screen explains automatic reading and notes files it cannot read", () => {
  const files = load(shared + "soilTestFiles.ts");
  const ocr = {
    enabled: true,
    max_pages: 2,
    max_images: 2,
    max_file_size_mb: 10,
    supported_mime_types: ["application/pdf", "image/jpeg", "image/png"],
    notice: "…",
  };
  const file = (type, size = 1024) => ({ type, size, name: "page" });
  assert.equal(files.canBeRead([file("application/pdf")], ocr), true);
  assert.equal(
    files.canBeRead([file("image/jpeg"), file("image/png")], ocr),
    true,
  );
  assert.equal(
    files.canBeRead(
      [file("image/jpeg"), file("image/jpeg"), file("image/jpeg")],
      ocr,
    ),
    false,
  );
  assert.equal(
    files.canBeRead([file("application/pdf"), file("image/jpeg")], ocr),
    false,
  );
  assert.equal(files.canBeRead([file("image/webp")], ocr), false);
  assert.equal(
    files.canBeRead([file("image/jpeg", 11 * 1024 * 1024)], ocr),
    false,
  );

  const Upload = load(shared + "SoilTestUploadForm.tsx", {
    "next/image": "Image",
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./soilTestFiles": files,
  }).default;
  const item = (id, type) => ({
    id,
    file: { name: `${id}.jpg`, size: 2048, type },
    previewUrl: null,
    status: "waiting",
    key: id,
  });
  const props = {
    items: [item("a", "image/jpeg")],
    limits: {
      mime_types: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
      extensions: ["jpg", "jpeg", "png", "webp", "pdf"],
      max_files: 10,
      max_file_kb: 10240,
    },
    attach: false,
    shared: false,
    details: { testDate: "", laboratory: "" },
    detailsOpen: false,
    problem: "",
    disabled: false,
    onAdd() {},
    onRemove() {},
    onDetails() {},
    onToggleDetails() {},
  };
  // Reading off (or an older payload): exactly as before.
  assert.doesNotMatch(textOf(Upload(props)), /upload\./);
  const on = Upload({ ...props, ocr });
  assert.match(textOf(on), /upload\.autoReadNotice/);
  assert.doesNotMatch(textOf(on), /upload\.manualOnlyNote/);
  const three = Upload({
    ...props,
    ocr,
    items: [
      item("a", "image/jpeg"),
      item("b", "image/jpeg"),
      item("c", "image/jpeg"),
    ],
  });
  assert.match(textOf(three), /upload\.manualOnlyNote/);
  // Adding pages to a saved report says nothing about reading.
  assert.doesNotMatch(
    textOf(Upload({ ...props, ocr, attach: true })),
    /upload\./,
  );
  // No consent checkbox, and Save Report is never blocked by it.
  const source = fs.readFileSync(shared + "SoilTestUploadForm.tsx", "utf8");
  assert.doesNotMatch(source, /checkbox/i);
  assert.equal(find(three, "button").length, 4);
});

test("the summary follows extraction status and never offers a manual start action", () => {
  const Summary = load(shared + "SoilTestReportSummary.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestParameterIcon": "SoilTestParameterIcon",
    "./SoilTestReportCard": "SoilTestReportCard",
  }).default;
  const extraction = (status, extra = {}) => ({
    status,
    status_label: status,
    attempt_id: null,
    reason: null,
    reason_label: null,
    can_start: false,
    can_retry: false,
    can_confirm: status === "review_required",
    ...extra,
  });
  const data = (report, permissions = {}) => ({
    permissions: {
      can_add_report: true,
      can_edit_results: true,
      read_only_reason: null,
      ...permissions,
    },
    banner: null,
    parameters,
    displayed_report: {
      id: 41,
      applicability: "applicable",
      results_count: 0,
      primary_results: [],
      ...report,
    },
  });
  const calls = [];
  const handlers = {
    onViewReport() {},
    onAttach() {},
    onAddResults() {},
    onOpenReading: () => calls.push("open"),
  };
  const buttonFor = (tree, label) =>
    find(tree, "button").find((button) => textOf(button).includes(label));
  // The reading banners, by their props (a small local component).
  const banners = (tree) =>
    nodes(tree)
      .filter((node) => node.type?.name === "ReadingBanner")
      .map((node) => node.props);

  let [banner] = banners(
    Summary({
      data: data({}),
      extractionState: extraction("review_required"),
      ...handlers,
    }),
  );
  assert.deepEqual(
    [banner.text, banner.otherText, banner.action, banner.warning],
    [
      "summary.pendingReview",
      "summary.pendingReviewOther",
      "summary.reviewValues",
      true,
    ],
  );
  banner.onAction();
  // A crop that is no longer active cannot review.
  assert.deepEqual(
    banners(
      Summary({
        data: data({}, { can_edit_results: false }),
        extractionState: extraction("review_required", { can_confirm: false }),
        ...handlers,
      }),
    ),
    [],
  );

  [banner] = banners(
    Summary({
      data: data({}),
      extractionState: extraction("processing"),
      ...handlers,
    }),
  );
  assert.deepEqual(
    [banner.text, banner.action],
    ["summary.readingBanner", "summary.viewProgress"],
  );
  banner.onAction();

  let tree;

  tree = Summary({
    data: data({}),
    extractionState: extraction("not_requested", {
      can_start: true,
      reason_label: null,
    }),
    ...handlers,
  });
  assert.doesNotMatch(textOf(tree), /summary\.readValues/);
  assert.deepEqual(calls, ["open", "open"]);

  tree = Summary({
    data: data({ results_count: 2, primary_results: [] }),
    extractionState: extraction("not_requested", {
      can_start: false,
      reason_label: "This report has no supported file.",
    }),
    ...handlers,
  });
  assert.equal(buttonFor(tree, "addResults"), undefined);
  assert.match(textOf(tree), /This report has no supported file/);
  assert.doesNotMatch(textOf(tree), /summary\.readValues/);

  tree = Summary({
    data: data({
      extraction: extraction("completed"),
      results_count: 1,
      primary_results: [],
    }),
    extractionState: extraction("review_required"),
    ...handlers,
  });
  assert.deepEqual(banners(tree), []);
});

test("'Checked by you' shows only for values the farmer confirmed", () => {
  const Card = load(shared + "SoilTestReportCard.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
  }).default;
  const report = {
    id: 41,
    source_label: "Current Crop Soil Test Report",
    other_source_label: "…",
    test_date_label: "24 Apr 2024",
    date_known: true,
    saved_date_label: "",
    area_label: "",
    other_area_label: "",
    laboratory_name: null,
    files: [],
    confirmation_label: null,
  };
  const props = { canAttach: false, onViewReport() {}, onAttach() {} };
  assert.doesNotMatch(textOf(Card({ ...props, report })), /Checked by you/);
  assert.match(
    textOf(
      Card({
        ...props,
        report: { ...report, confirmation_label: "Checked by you" },
      }),
    ),
    /Checked by you/,
  );
});

test("the loader and the failure say what happens, in words for screen readers too", () => {
  const Progress = load(shared + "SoilTestExtractionProgress.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
  }).default;
  let tree = Progress({ slow: false, connectionProblem: false });
  const status = nodes(tree).find((node) => node.props?.role === "status");
  assert.equal(status.props["aria-live"], "polite");
  assert.match(textOf(status), /extraction\.reading/);
  assert.doesNotMatch(textOf(tree), /%|stillReading|pollingError/);
  tree = Progress({ slow: true, connectionProblem: true });
  assert.match(textOf(tree), /extraction\.stillReading/);
  assert.match(textOf(tree), /extraction\.pollingError/);
  // The animation respects "reduce motion".
  assert.match(
    fs.readFileSync(shared + "SoilTestExtractionProgress.tsx", "utf8"),
    /motion-safe:animate-pulse/,
  );

  const Failed = load(shared + "SoilTestExtractionFailed.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
  }).default;
  tree = Failed({ message: "The report is not clear enough to read." });
  assert.equal(
    textOf(find(tree, "CropNotice")[0]),
    "The report is not clear enough to read.",
  );
  assert.match(textOf(tree), /failed\.reportSaved/);
});

test("Verify & Save sends the attempt and revision, refreshes report/history data, and keeps errors on the form", async () => {
  const runtime = hooks();
  const calls = [];
  const saved = [];
  const toasts = [];
  const confirmedData = {
    activity_id: "8",
    extraction: reading("completed"),
    report: {
      id: 41,
      extraction: { status: "completed" },
      results_count: 1,
      results: [],
    },
  };
  const responses = {
    getSoilTestSmartAction: [
      {
        success: true,
        data: {
          parameters,
          displayed_report: {
            id: 41,
            extraction: { status: "review_required" },
          },
        },
      },
    ],
    getSoilTestHistory: [
      { success: true, data: { items: [{ id: 41 }], last_page: 1 } },
      { success: true, data: { items: [{ id: 41 }], last_page: 1 } },
    ],
    confirmSoilTestExtraction: [
      {
        success: false,
        message: "This report has changed. Reload to see the latest.",
        errors: { reload: ["stale_revision"] },
      },
      {
        success: false,
        message: "Validation failed.",
        errors: { "results.soil_ph.reported_value": ["Enter a number."] },
      },
      { success: true, message: "", data: confirmedData },
    ],
  };
  const action =
    (name) =>
    async (...args) => {
      calls.push([name, ...args]);
      return responses[name].shift();
    };
  const { useSoilTest } = load(timeline + "useSoilTest.ts", {
    react: runtime.react,
    "next-intl": intl,
    "react-hot-toast": { success: (message) => toasts.push(message) },
    "@/actions/account/farm-crop-timeline": {
      getSoilTestSmartAction: action("getSoilTestSmartAction"),
      getSoilTestHistory: action("getSoilTestHistory"),
      confirmSoilTestExtraction: action("confirmSoilTestExtraction"),
    },
  });
  const render = () =>
    runtime.render(() => useSoilTest(8, (result) => saved.push(result)), {});
  render();
  await settle();
  await render().loadHistory("all");
  const input = {
    attempt_id: "6f1c7c3e-2b4a-4a51-9a52-0b1f0f6d2a11",
    report_revision: "2026-11-24T06:00:00.000000Z",
    confirmed: true,
    results: {
      soil_ph: {
        reported_value: "8.40",
        unit_code: null,
        reporting_basis: null,
        test_method: null,
      },
    },
  };

  let outcome = await render().confirmReading(41, input);
  assert.equal(outcome.saved, false);
  assert.deepEqual(clone(render().problem), {
    message: "This report has changed. Reload to see the latest.",
    reload: true,
  });

  // Field errors stay under their fields; nothing beside the buttons.
  outcome = await render().confirmReading(41, input);
  assert.deepEqual(clone(outcome.errors), {
    "results.soil_ph.reported_value": ["Enter a number."],
  });
  assert.equal(render().problem, null);

  outcome = await render().confirmReading(41, input);
  assert.equal(outcome.saved, true);
  assert.equal(saved.length, 0);
  assert.deepEqual(clone(render().report), confirmedData.report);
  assert.equal(
    render().data.displayed_report.extraction.status,
    "completed",
  );
  await settle();
  assert.equal(
    calls.filter(([name]) => name === "getSoilTestHistory").length,
    2,
  );
  assert.deepEqual(toasts, ["toast.resultsVerified"]);
  assert.deepEqual(
    calls
      .filter(([name]) => name === "confirmSoilTestExtraction")
      .map(([, ...args]) => args),
    [
      [8, 41, input],
      [8, 41, input],
      [8, 41, input],
    ],
  );
});

test("the dialog has the three reading screens, mobile-sized footers, and nothing names a provider", () => {
  const dialog = fs.readFileSync(
    timeline + "SoilTestSmartActionDialog.tsx",
    "utf8",
  );
  for (const view of [
    "extraction-progress",
    "extraction-review",
    "extraction-failed",
  ])
    assert.match(dialog, new RegExp(`case "${view}"`), view);
  // One Confirm & Save for the review, with the check-all line above it.
  assert.match(
    dialog,
    /case "extraction-review":\s+return \(\s+<div[^>]*>\s+\{checkLine\}/,
  );
  assert.match(dialog, /t\("confirmAndSave"\)/);
  assert.doesNotMatch(dialog, /verifyAndSave|t\("saveResults"\)/);
  assert.match(dialog, /mode="review"/);
  // Try again and Enter Manually follow the API's permissions.
  assert.match(dialog, /state\?\.can_retry &&/);
  assert.match(dialog, /data\.permissions\.can_edit_results &&/);
  assert.match(dialog, /!state\?\.can_confirm/);
  assert.match(dialog, /reading\.state\?\.error_label \?\? null/);
  assert.match(dialog, /confirm_shared_correction: true as const/);
  assert.match(dialog, /\.\.\.\(metadata \? \{ metadata \} : \{\}\)/);
  // Focus moves to the title on each screen.
  assert.match(dialog, /focusKey=\{view\.name\}/);
  // New footer buttons use the shared touch-size classes.
  assert.ok((dialog.match(/\$\{footerButton\}/g) ?? []).length >= 14);

  const files = [
    ...fs.readdirSync(shared).map((file) => shared + file),
    ...fs.readdirSync(timeline).map((file) => timeline + file),
    "src/actions/account/farm-crop-timeline.ts",
    "src/lib/apis/account/farm-crop-timeline.ts",
  ];
  for (const file of files)
    assert.doesNotMatch(
      fs.readFileSync(file, "utf8"),
      /gemini|mistral|openai|anthropic|claude|gpt-/i,
      file,
    );
});
