// Reading a saved Soil Test report (Tesseract on the backend): the read call,
// the loader, the results form filled in to check, and Confirm & Save.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

const base = "src/app/[locale]/(account)/account/(protected)/";
const shared = base + "_components/smart-actions/soil-test/";
const timeline = base + "crop-timeline/_components/smart-actions/soil-test/";
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => {
  for (let i = 0; i < 8; i++) await tick();
};
// Values made inside a module sandbox compare as plain JSON.
const clone = (value) => JSON.parse(JSON.stringify(value));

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
    ...globals,
    require: (name) => {
      if (name === "react/jsx-runtime") return jsx;
      if (Object.hasOwn(deps, name)) return deps[name];
      throw Error(`Unexpected dependency ${name} in ${file}`);
    },
  });
  return mod.exports;
}

/** A tiny hook runtime: state, refs and effects. */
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

// Parameters as the options endpoint sends them (config/soil_test.php).
const units = (...codes) =>
  codes.map((code) => ({ code, label: code, has_standard: true }));
const parameter = (code, group, extra = {}) => ({
  code,
  label: `${code} label`,
  other_label: `${code} (hi)`,
  group,
  icon: null,
  symbol: null,
  unitless: false,
  units: units("ppm", "mg_kg"),
  default_unit: "ppm",
  basis_options: [],
  method_options: [],
  ...extra,
});
const parameters = [
  parameter("soil_ph", "primary", {
    unitless: true,
    units: [],
    default_unit: null,
  }),
  parameter("nitrogen", "primary", {
    units: units("kg_ha", "mg_kg"),
    default_unit: "kg_ha",
    basis_options: units("available_n"),
    method_options: units("alkaline_permanganate"),
  }),
  parameter("phosphorus", "primary", {
    units: units("kg_ha", "mg_kg"),
    default_unit: "kg_ha",
    basis_options: units("p", "p2o5"),
  }),
  parameter("zinc", "more"),
  parameter("boron", "more"),
];

// A reading as the report GET or the read POST returns it (SoilTestDetailResource).
const candidate = (code, value, extra = {}) => ({
  parameter_code: code,
  reported_value: value,
  unit_code: null,
  reporting_basis: null,
  test_method: null,
  evidence: `${code} ${value}`,
  page: 1,
  reading_status: "clear",
  ...extra,
});
const reading = (overrides = {}) => ({
  available: false,
  status: "review_required",
  status_label: "Check the values",
  reason: "already_read",
  reason_label: "This report was already read.",
  error: null,
  error_message: null,
  attempt_id: "7b0c7b0e-5f4c-4c1f-9a51-1b2a3c4d5e6f",
  candidates: [
    candidate("soil_ph", "7.8", { unit_code: "unitless" }),
    candidate("nitrogen", "185", {
      unit_code: "kg_ha",
      reporting_basis: "available_n",
      test_method: "alkaline_permanganate",
    }),
    // A range on the report: nothing is picked.
    candidate("phosphorus", null, { reading_status: "ambiguous" }),
    candidate("zinc", "0.52", { unit_code: "mg_kg" }),
  ],
  not_reported: ["boron"],
  metadata: { test_date: null, laboratory_name: null, report_number: null },
  warnings: [
    {
      code: "value_range",
      parameter_code: "phosphorus",
      message: "The report shows a range here. Enter the measured value.",
    },
  ],
  ...overrides,
});
const notRead = (overrides = {}) =>
  reading({
    available: true,
    status: "not_requested",
    status_label: "Not read",
    reason: null,
    reason_label: null,
    attempt_id: null,
    candidates: [],
    not_reported: [],
    metadata: null,
    warnings: [],
    ...overrides,
  });
const failedReading = () =>
  notRead({
    available: false,
    status: "failed",
    reason: "already_read",
    error: "no_values_found",
    error_message:
      "We could not read the values. Enter them from the report yourself.",
  });
const report = (extraction, overrides = {}) => ({
  id: 7,
  is_shared: false,
  files: [{ id: "f1", name: "card.pdf", kind: "pdf" }],
  results: [],
  updated_at: "2026-12-19T06:00:00.000000Z",
  can_edit_results: true,
  extraction,
  ...overrides,
});

const formModule = () => load(shared + "soilTestForm.ts");

test("prefill: values, units, method and basis come from the candidates; unclear and not reported stay blank", () => {
  const form = formModule();
  const drafts = clone(
    form.draftsFromExtraction(parameters, report(reading())),
  );
  assert.deepEqual(drafts, {
    soil_ph: { value: "7.8", unit: "", basis: "", method: "" },
    nitrogen: {
      value: "185",
      unit: "kg_ha",
      basis: "available_n",
      method: "alkaline_permanganate",
    },
    // Ambiguous: no value read, so the default unit stays as on a blank form.
    phosphorus: { value: "", unit: "kg_ha", basis: "", method: "" },
    zinc: { value: "0.52", unit: "mg_kg", basis: "", method: "" },
    boron: { value: "", unit: "ppm", basis: "", method: "" },
  });
  assert.equal(form.readCount(reading()), 3);
  assert.deepEqual(clone(form.extractionWarnings(reading())), {
    phosphorus: "The report shows a range here. Enter the measured value.",
  });
  assert.equal(form.hasReading(reading()), true);
  assert.equal(form.hasReading(notRead()), false);
  assert.equal(form.hasReading(reading({ candidates: [] })), false);
  assert.equal(form.hasReading(reading({ status: "completed" })), false);
});

function resultsForm() {
  const runtime = hooks();
  const { useResultsForm } = load(timeline + "useSoilTestForms.ts", {
    react: runtime.react,
    "next-intl": intl,
    "../../../../_components/smart-actions/soil-test/soilTestForm":
      formModule(),
    "../../../../_components/smart-actions/soil-test/soilTestFiles": {},
  });
  return () => runtime.render(() => useResultsForm(), {});
}

test("the filled form keeps the API warnings and attempt, opens More Parameters, and a changed field loses its warning", () => {
  const render = resultsForm();
  let form = render();
  const banner = { tone: "read", text: "readBanner" };
  form.start(parameters, report(reading()), { reading: true, banner });
  form = render();
  assert.equal(form.ready, true);
  assert.equal(form.drafts.nitrogen.value, "185");
  // Zinc is a "more" parameter with a value read.
  assert.equal(form.moreOpen, true);
  assert.deepEqual(clone(form.warnings), {
    phosphorus: "The report shows a range here. Enter the measured value.",
  });
  assert.deepEqual(clone(form.banner), banner);
  assert.equal(form.attemptId, "7b0c7b0e-5f4c-4c1f-9a51-1b2a3c4d5e6f");
  // Nothing is saved yet: clearing a value read is never a removal.
  form.change("zinc", { value: "", unit: "mg_kg", basis: "", method: "" });
  form = render();
  assert.deepEqual(clone(form.review.removed), []);
  assert.deepEqual(Object.keys(form.review.results).sort(), [
    "nitrogen",
    "soil_ph",
  ]);
  form.change("phosphorus", {
    value: "18",
    unit: "kg_ha",
    basis: "",
    method: "",
  });
  form = render();
  assert.deepEqual(clone(form.warnings), {});

  // Correcting saved values (no reading) is as before: no warnings, no attempt.
  form.start(
    parameters,
    report(reading(), {
      results: [
        { code: "nitrogen", reported_value: "210", unit_code: "kg_ha" },
      ],
    }),
  );
  form = render();
  assert.equal(form.drafts.nitrogen.value, "210");
  assert.equal(form.drafts.zinc.value, "");
  assert.equal(form.attemptId, null);
  assert.equal(form.banner, null);
  assert.deepEqual(clone(form.warnings), {});
});

test("a field to check shows the API message under it, linked to the value", () => {
  const Field = load(shared + "SoilTestParameterField.tsx", {
    react: { useState: (initial) => [initial, () => {}] },
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestParameterIcon": "Icon",
  }).default;
  const props = {
    parameter: parameters[2],
    draft: { value: "", unit: "kg_ha", basis: "", method: "" },
    error: undefined,
    disabled: false,
    onChange() {},
  };
  const message = "The report shows a range here. Enter the measured value.";
  const tree = Field({ ...props, warning: message });
  const note = nodes(tree).find((node) => node.props?.id?.endsWith("-warning"));
  assert.equal(textOf(note), message);
  const input = find(tree, "input")[0];
  assert.equal(input.props["aria-describedby"], note.props.id);
  // Words, not only a colour.
  assert.match(note.props.className, /text-warning-800/);
  const plain = Field(props);
  assert.equal(
    nodes(plain).some((node) => node.props?.id?.endsWith("-warning")),
    false,
  );
  assert.equal(find(plain, "input")[0].props["aria-describedby"], undefined);
});

test("the results form shows the banner at the top and passes each warning to its field", () => {
  const Form = load(shared + "SoilTestResultsForm.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestParameterField": "Field",
  }).default;
  const drafts = clone(formModule().blankDrafts(parameters));
  const props = {
    parameters,
    drafts,
    errors: {},
    formError: "",
    moreOpen: true,
    shared: false,
    disabled: false,
    onChange() {},
    onToggleMore() {},
  };
  const tree = Form({
    ...props,
    warnings: { phosphorus: "Check it" },
    banner: { tone: "read", text: "We read 3 values", otherText: "3 मान" },
  });
  const notice = find(tree, "CropNotice")[0];
  assert.equal(notice.props.warning, true);
  assert.equal(textOf(notice), "We read 3 values3 मान");
  const fields = find(tree, "Field");
  assert.deepEqual(
    fields.map((field) => [field.props.parameter.code, field.props.warning]),
    [
      ["soil_ph", undefined],
      ["nitrogen", undefined],
      ["phosphorus", "Check it"],
      ["zinc", undefined],
      ["boron", undefined],
    ],
  );
  // A failed reading's reason is an info note, not an error.
  const failed = find(
    Form({ ...props, banner: { tone: "info", text: "Could not read" } }),
    "CropNotice",
  )[0];
  assert.deepEqual(
    [failed.props.warning, failed.props.error],
    [false, undefined],
  );
  // Manual entry is unchanged: no banner.
  assert.equal(find(Form(props), "CropNotice").length, 0);
});

function soilTestHook(responses) {
  const runtime = hooks();
  const calls = [];
  const action =
    (name) =>
    async (...args) => {
      calls.push([name, ...args]);
      const next = responses[name].shift();
      if (next instanceof Error) throw next;
      return next;
    };
  const { useSoilTest } = load(timeline + "useSoilTest.ts", {
    react: runtime.react,
    "next-intl": intl,
    "react-hot-toast": { success() {} },
    "@/actions/account/farm-crop-timeline": Object.fromEntries(
      [
        "loadSoilTest",
        "getSoilTestReport",
        "getSoilTestHistory",
        "createSoilTestReport",
        "addSoilTestFiles",
        "saveSoilTestResults",
        "readSoilTestReport",
      ].map((name) => [name, action(name)]),
    ),
  });
  return {
    calls,
    render: () => runtime.render(() => useSoilTest(8, 12, () => {}), {}),
  };
}
const loaded = () => ({
  payload: { success: true, data: { permissions: {} } },
  options: { success: true, data: { parameters } },
});
const conflict = (reason) => ({
  success: false,
  message: "Conflict",
  errors: { reload: [reason] },
});

test("reading a report: the loader flag is on during the call, and each answer becomes an outcome", async () => {
  const read = report(reading());
  const view = soilTestHook({
    loadSoilTest: [loaded()],
    readSoilTestReport: [
      { success: true, data: read, message: "Values read." },
      { success: true, data: report(failedReading()) },
      conflict("read_only"),
      {
        success: false,
        message: "Invalid",
        errors: {
          extraction: ["Only a JPG or PNG photo or a PDF can be read."],
        },
      },
      // A timeout or a lost connection: the action has no answer from the API.
      { success: false, message: "Backend service unavailable" },
      new Error("network"),
    ],
  });
  view.render();
  await settle();
  let hook = view.render();
  assert.equal(hook.reading, false);
  const pending = hook.readReport(7);
  assert.equal(view.render().reading, true);
  assert.deepEqual(clone(await pending), {
    kind: "report",
    report: read,
    busy: false,
  });
  hook = view.render();
  assert.equal(hook.reading, false);
  assert.equal(hook.report.id, 7);
  assert.equal((await hook.readReport(7)).report.extraction.status, "failed");
  assert.deepEqual(clone(await hook.readReport(7)), { kind: "readOnly" });
  assert.deepEqual(clone(await hook.readReport(7)), {
    kind: "notRead",
    message: "Only a JPG or PNG photo or a PDF can be read.",
  });
  assert.deepEqual(clone(await hook.readReport(7)), { kind: "failed" });
  assert.deepEqual(clone(await hook.readReport(7)), { kind: "failed" });
  assert.equal(view.render().reading, false);
  assert.deepEqual(
    clone(view.calls.filter(([name]) => name === "readSoilTestReport")).map(
      ([, ...args]) => args,
    ),
    Array(6).fill([8, 7]),
  );
});

test("409 extraction_busy: the report GET is used once instead of reading again", async () => {
  const stored = report(reading());
  const view = soilTestHook({
    loadSoilTest: [loaded()],
    readSoilTestReport: [
      conflict("extraction_busy"),
      conflict("extraction_busy"),
    ],
    getSoilTestReport: [
      { success: true, data: stored },
      { success: false, message: "Failed" },
    ],
  });
  view.render();
  await settle();
  const hook = view.render();
  assert.deepEqual(clone(await hook.readReport(7)), {
    kind: "report",
    report: stored,
    busy: true,
  });
  // The fetch failed too: the same as a failed reading.
  assert.deepEqual(clone(await hook.readReport(7)), { kind: "failed" });
  assert.deepEqual(
    clone(
      view.calls
        .map(([name]) => name)
        .filter((name) => name !== "loadSoilTest"),
    ),
    [
      "readSoilTestReport",
      "getSoilTestReport",
      "readSoilTestReport",
      "getSoilTestReport",
    ],
  );
});

/**
 * The dialog with a stand-in Soil Test hook (server calls recorded) and the
 * real results form. Components render as their names, so props can be read.
 */
function soilTestDialog({ saved, readOutcome, opened } = {}) {
  const runtime = hooks();
  const calls = [];
  let finishRead;
  const soil = {
    data: {
      subtitle: "Soil Test",
      permissions: {
        can_add_report: true,
        can_edit_results: true,
        read_only_reason: null,
      },
      history_available: false,
      displayed_report: { id: 7, files: [], is_shared: false },
      upload_limits: {},
    },
    parameters,
    report: null,
    saving: false,
    reading: false,
    problem: null,
    loadError: "",
    reportError: "",
    clearProblem() {},
    retry() {},
    reload: () => calls.push(["reload"]),
    async uploadFiles() {
      calls.push(["uploadFiles"]);
      return { saved: true, reportId: 7, report: saved };
    },
    readReport(id) {
      calls.push(["readReport", id]);
      soil.reading = true;
      return new Promise((resolve) => {
        finishRead = () => {
          soil.reading = false;
          if (readOutcome.kind === "report") soil.report = readOutcome.report;
          resolve(readOutcome);
        };
      });
    },
    async openReport(id) {
      calls.push(["openReport", id]);
      soil.report = opened;
      return opened;
    },
    async saveCorrection(id, input) {
      calls.push(["saveCorrection", id, input]);
      return soil.nextSave ?? { saved: true };
    },
  };
  const upload = {
    items: [{ id: "u1", status: "waiting" }],
    pending: 1,
    reportId: null,
    details: { testDate: "", laboratory: "" },
    reset() {},
    setReportId() {},
    setStatus() {},
  };
  const form = formModule();
  const { useResultsForm } = load(timeline + "useSoilTestForms.ts", {
    react: runtime.react,
    "next-intl": intl,
    "../../../../_components/smart-actions/soil-test/soilTestForm": form,
    "../../../../_components/smart-actions/soil-test/soilTestFiles": {},
  });
  const sharedPart = (name) => [
    `../../../../_components/smart-actions/soil-test/${name}`,
    { __esModule: true, default: name },
  ];
  const Dialog = load(timeline + "SoilTestSmartActionDialog.tsx", {
    react: runtime.react,
    "next-intl": intl,
    "@/icons": icons,
    "../../../../crops/_components/CropConfirmDialog": {
      __esModule: true,
      default: "CropConfirmDialog",
    },
    "../../../../crops/_components/CropUi": cropUi,
    ...Object.fromEntries(
      [
        "SoilTestEntryOptions",
        "SoilTestHistory",
        "SoilTestNoReport",
        "SoilTestReportCard",
        "SoilTestReportPreview",
        "SoilTestReportSummary",
        "SoilTestResults",
        "SoilTestResultsForm",
        "SoilTestSkeleton",
        "SoilTestUploadForm",
      ].map(sharedPart),
    ),
    "../../../../_components/smart-actions/soil-test/soilTestFiles": {
      soilTestFileUrl: () => "",
    },
    "../../../../_components/smart-actions/soil-test/soilTestForm": form,
    "../../CategoryIcon": { IconTile: "IconTile" },
    "../../TimelineDialogShell": { __esModule: true, default: "Shell" },
    "../../TimelineGeneratingLoader": { __esModule: true, default: "Loader" },
    "./useSoilTest": { useSoilTest: () => soil },
    "./useSoilTestForms": {
      useResultsForm,
      useUploadForm: () => upload,
    },
  }).default;
  const props = {
    action: { icon: null, tone: "green" },
    activity: { id: 8, title: "Arrange soil testing" },
    timeline: { crop: { state_id: 12, name: "Wheat", farm: "Mall" } },
    onClose() {},
    onSaved() {},
  };
  const render = () => runtime.render(Dialog, props);
  return {
    calls,
    soil,
    render,
    finishRead: () => finishRead(),
    /** Summary → Add New → Upload → Save Report. */
    async saveReport() {
      let tree = render();
      nodes(tree.props.footer)
        .find((node) => node.props?.label === "addNew")
        .props.onClick();
      tree = render();
      find(tree, "SoilTestEntryOptions")[0].props.onUpload();
      return footerButton(render(), "saveReport");
    },
  };
}
const formIn = (tree) => find(tree, "SoilTestResultsForm")[0];
const footerButton = (tree, label) =>
  nodes(tree.props.footer).find(
    (node) => node.type === "button" && textOf(node).includes(label),
  );

test("Save Report with available: true reads at once behind the loader, then opens the form filled in", async () => {
  const saved = report(notRead());
  const read = report(reading());
  const view = soilTestDialog({
    saved,
    readOutcome: { kind: "report", report: read, busy: false },
  });
  const save = await view.saveReport();
  save.props.onClick();
  await settle();
  assert.deepEqual(clone(view.calls), [["uploadFiles"], ["readReport", 7]]);
  let tree = view.render();
  // The full-screen loader with the reading text; the dialog cannot close.
  const loader = find(tree, "Loader")[0];
  assert.deepEqual(
    [loader.props.title, loader.props.description],
    ["readingReport", "readingReportOther"],
  );
  assert.equal(tree.props.busy, true);
  view.finishRead();
  await settle();
  tree = view.render();
  assert.equal(find(tree, "Loader").length, 0);
  assert.equal(tree.props.title, "titles.update");
  const form = formIn(tree);
  assert.equal(form.props.drafts.nitrogen.value, "185");
  assert.equal(form.props.drafts.nitrogen.method, "alkaline_permanganate");
  assert.equal(form.props.drafts.boron.value, "");
  assert.equal(form.props.moreOpen, true);
  assert.deepEqual(clone(form.props.banner), {
    tone: "read",
    text: 'readBanner:{"count":3}',
    otherText: 'readBannerOther:{"count":3}',
  });
  assert.deepEqual(clone(form.props.warnings), {
    phosphorus: "The report shows a range here. Enter the measured value.",
  });

  // Confirm & Save: the existing results save, plus the attempt.
  footerButton(tree, "confirmAndSave").props.onClick();
  await settle();
  const [, id, input] = view.calls.at(-1);
  assert.equal(id, 7);
  assert.deepEqual(clone(input), {
    results: {
      soil_ph: { reported_value: "7.8", unit_code: null },
      nitrogen: {
        reported_value: "185",
        unit_code: "kg_ha",
        reporting_basis: "available_n",
        test_method: "alkaline_permanganate",
      },
      zinc: { reported_value: "0.52", unit_code: "mg_kg" },
    },
    expected_updated_at: "2026-12-19T06:00:00.000000Z",
    confirm_shared_correction: false,
    extraction_attempt_id: "7b0c7b0e-5f4c-4c1f-9a51-1b2a3c4d5e6f",
  });
  // Saved: back to the summary, as today.
  assert.equal(view.render().props.title, "titles.summary");
});

test("Save Report with available: false never reads; a reason other than disabled shows once on the summary", async () => {
  for (const [reason, notice] of [
    ["unsupported_file", "Only a JPG or PNG photo or a PDF can be read."],
    ["disabled", null],
  ]) {
    const view = soilTestDialog({
      saved: report(
        notRead({ available: false, reason, reason_label: `${reason} label` }),
      ),
    });
    const save = await view.saveReport();
    save.props.onClick();
    await settle();
    let tree = view.render();
    assert.deepEqual(clone(view.calls), [["uploadFiles"]], reason);
    assert.equal(tree.props.title, "titles.summary");
    const notices = find(tree, "CropNotice").map(textOf);
    assert.deepEqual(notices, notice ? [`${reason} label`] : [], reason);
    // Once: after leaving the summary and coming back, it is gone.
    if (notice) {
      nodes(tree.props.footer)
        .find((node) => node.props?.label === "addNew")
        .props.onClick();
      footerButton(view.render(), "cancel").props.onClick();
      tree = view.render();
      assert.equal(tree.props.title, "titles.summary");
      assert.deepEqual(find(tree, "CropNotice").map(textOf), []);
    }
  }
});

test("a failed reading, a network error or a timeout opens the same form empty with the right banner; the report stays saved", async () => {
  const saved = report(notRead());
  const failed = report(failedReading());
  for (const [outcome, banner] of [
    [
      { kind: "report", report: failed, busy: false },
      {
        tone: "info",
        text: "We could not read the values. Enter them from the report yourself.",
      },
    ],
    [
      { kind: "failed" },
      { tone: "info", text: "readFailed", otherText: "readFailedOther" },
    ],
    // Busy, and the stored report has nothing to check: treated as failed.
    [
      { kind: "report", report: report(notRead()), busy: true },
      { tone: "info", text: "readFailed", otherText: "readFailedOther" },
    ],
  ]) {
    const view = soilTestDialog({ saved, readOutcome: outcome });
    const save = await view.saveReport();
    save.props.onClick();
    await settle();
    view.finishRead();
    await settle();
    const tree = view.render();
    assert.equal(tree.props.title, "titles.update");
    const form = formIn(tree);
    assert.deepEqual(clone(form.props.banner), banner);
    assert.equal(
      Object.values(form.props.drafts).every((draft) => draft.value === ""),
      true,
    );
    assert.deepEqual(clone(form.props.warnings), {});
    // Only the upload saved; nothing was undone.
    assert.deepEqual(clone(view.calls.map(([name]) => name)), [
      "uploadFiles",
      "readReport",
    ]);
  }
});

test("409 read_only on reading: back to the summary and the payload reloads with the read-only message", async () => {
  const view = soilTestDialog({
    saved: report(notRead()),
    readOutcome: { kind: "readOnly" },
  });
  const save = await view.saveReport();
  save.props.onClick();
  await settle();
  view.finishRead();
  await settle();
  assert.equal(view.render().props.title, "titles.summary");
  assert.deepEqual(clone(view.calls.at(-1)), ["reload"]);
});

test("reopening a report waiting for review fills the form and never reads again", async () => {
  const waiting = report(reading());
  const view = soilTestDialog({ opened: waiting });
  let tree = view.render();
  find(tree, "SoilTestReportSummary")[0].props.onAddResults();
  await settle();
  tree = view.render();
  const form = formIn(tree);
  assert.equal(form.props.drafts.soil_ph.value, "7.8");
  assert.equal(form.props.banner.text, 'readBanner:{"count":3}');
  assert.deepEqual(clone(view.calls), [["openReport", 7]]);

  // A report without a reading opens with its saved values, as before.
  const plain = soilTestDialog({
    opened: report(notRead(), {
      results: [
        { code: "nitrogen", reported_value: "210", unit_code: "kg_ha" },
      ],
    }),
  });
  tree = plain.render();
  find(tree, "SoilTestReportSummary")[0].props.onAddResults();
  await settle();
  const before = formIn(plain.render());
  assert.equal(before.props.drafts.nitrogen.value, "210");
  assert.equal(before.props.banner, null);
});

test("409 stale_extraction on Confirm & Save: Reload fetches the report again and reopens the form with it", async () => {
  const view = soilTestDialog({ opened: report(reading()) });
  find(view.render(), "SoilTestReportSummary")[0].props.onAddResults();
  await settle();
  view.soil.nextSave = {
    saved: false,
    errors: { reload: ["stale_extraction"] },
  };
  footerButton(view.render(), "confirmAndSave").props.onClick();
  await settle();
  view.soil.problem = { message: "Reload and check them again.", reload: true };
  // The report was read again by then: new values and a new attempt.
  const newer = reading({
    attempt_id: "11111111-1111-4111-8111-111111111111",
    candidates: [candidate("nitrogen", "190", { unit_code: "kg_ha" })],
    warnings: [],
  });
  view.soil.openReport = async (id) => {
    view.calls.push(["openReport", id]);
    view.soil.report = report(newer);
    return view.soil.report;
  };
  const reloadButton = nodes(view.render().props.footer).find(
    (node) => node.type === "button" && textOf(node) === "reload",
  );
  reloadButton.props.onClick();
  await settle();
  const tree = view.render();
  assert.equal(tree.props.title, "titles.update");
  assert.equal(formIn(tree).props.drafts.nitrogen.value, "190");
  assert.deepEqual(clone(view.calls.map(([name]) => name)), [
    "openReport",
    "saveCorrection",
    "openReport",
  ]);
  // Any other 409 still goes back to the summary and reloads, as before.
  view.soil.nextSave = { saved: false, errors: { reload: ["stale_revision"] } };
  footerButton(tree, "confirmAndSave").props.onClick();
  await settle();
  nodes(view.render().props.footer)
    .find((node) => node.type === "button" && textOf(node) === "reload")
    .props.onClick();
  assert.equal(view.render().props.title, "titles.summary");
  assert.deepEqual(clone(view.calls.at(-1)), ["reload"]);
});

test("the read call waits up to 100 s; every other request keeps the 30 s default", async () => {
  const apiCalls = [];
  const { accountCropTimelineAPI } = load(
    "src/lib/apis/account/farm-crop-timeline.ts",
    {
      "server-only": {},
      "@/lib/api/request": {
        apiRequest: async (path, options) => apiCalls.push([path, options]),
      },
    },
  );
  await accountCropTimelineAPI.readSoilTestReport(8, 7);
  await accountCropTimelineAPI.soilTestReport(8, 7);
  assert.deepEqual(clone(apiCalls), [
    [
      "/account/crop-activities/8/smart-actions/soil-test/reports/7/extraction",
      { audience: "web", method: "POST", timeoutMs: 100000 },
    ],
    [
      "/account/crop-activities/8/smart-actions/soil-test/reports/7",
      { audience: "web" },
    ],
  ]);

  // apiRequest itself: the timeout given, else 30 s.
  const timeouts = [];
  const { apiRequest } = load(
    "src/lib/api/request.ts",
    {
      "server-only": {},
      "next/headers": {
        cookies: async () => ({ get: () => ({ value: "token" }) }),
      },
      "next-intl/server": {
        getLocale: async () => "en",
        getTranslations: async () => (key) => key,
      },
      "./ApiError": { ApiError: class ApiError extends Error {} },
    },
    {
      process: { env: { API_BASE_URL: "http://api.test" } },
      Headers,
      AbortSignal: {
        timeout: (ms) => {
          timeouts.push(ms);
          return undefined;
        },
      },
      fetch: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ status: true }),
      }),
    },
  );
  await apiRequest("/account/x", { audience: "web" });
  await apiRequest("/account/x", { audience: "web", timeoutMs: 100_000 });
  assert.deepEqual(timeouts, [30_000, 100_000]);
});

test("the loader shows the reading text when given, and the timeline's own text otherwise", () => {
  const Loader = load(
    base + "crop-timeline/_components/TimelineGeneratingLoader.tsx",
    {
      "next-intl": { useTranslations: () => (key) => `generating.${key}` },
      "@/icons": icons,
    },
  ).default;
  const texts = (tree) => find(tree, "p").map(textOf);
  assert.deepEqual(texts(Loader({})), [
    "generating.title",
    "generating.description",
  ]);
  assert.deepEqual(
    texts(
      Loader({ title: "Reading your report…", description: "पढ़ी जा रही है…" }),
    ),
    ["Reading your report…", "पढ़ी जा रही है…"],
  );
  // The timeline still renders it without props.
  for (const file of ["CropTimeline.tsx", "CropTimelineDialog.tsx"])
    assert.match(
      fs.readFileSync(base + "crop-timeline/_components/" + file, "utf8"),
      /\{generating && <TimelineGeneratingLoader \/>\}/,
      file,
    );
});

test("the new messages exist in English and Hindi as pairs, with the same placeholders", () => {
  const read = (locale) =>
    JSON.parse(fs.readFileSync(`src/messages/${locale}.json`, "utf8"))
      .farmerCropTimeline.smartActions.soilTest;
  const en = read("en");
  const hi = read("hi");
  for (const key of ["readingReport", "readBanner", "readFailed"]) {
    // Each pair shows both languages: the "Other" text is the other file's own.
    assert.equal(en[`${key}Other`], hi[key], key);
    assert.equal(hi[`${key}Other`], en[key], key);
  }
  // No plural form: the count stands alone after a colon.
  assert.equal(
    en.readBanner,
    "Values read from your report: {count}. Check each one with your report before saving.",
  );
  assert.equal(
    hi.readBanner,
    "रिपोर्ट से पढ़े गए मान: {count}। सहेजने से पहले हर मान अपनी रिपोर्ट से मिलाएँ।",
  );
  // The "fill the values yourself" line was dropped.
  assert.equal(
    Object.keys(en).some((key) => /fillYourself/i.test(key)),
    false,
  );
});
