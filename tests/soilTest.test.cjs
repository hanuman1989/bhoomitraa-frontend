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
    File,
    URL,
    crypto,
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

// What the options endpoint sends: the backend registry's 12 parameters (config/soil_test.php).
const units = (...codes) =>
  codes.map((code) => ({ code, label: code, has_standard: true }));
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
    icon: "FlaskConicalIcon",
  }),
  parameter("electrical_conductivity", "primary", {
    units: units("ds_m", "ms_cm", "us_cm"),
    default_unit: "ds_m",
  }),
  parameter("organic_carbon", "primary", {
    units: units("percent", "g_kg"),
    default_unit: "percent",
  }),
  parameter("nitrogen", "primary", {
    symbol: "N",
    units: units("kg_ha", "mg_kg", "ppm"),
    default_unit: "kg_ha",
    basis_options: units("available_n"),
    method_options: [
      {
        code: "alkaline_permanganate",
        label: "Alkaline permanganate",
        has_standard: true,
      },
    ],
  }),
  parameter("phosphorus", "primary", {
    symbol: "P",
    units: units("kg_ha", "mg_kg", "ppm"),
    default_unit: "kg_ha",
    basis_options: units("p", "p2o5"),
  }),
  parameter("potassium", "primary", {
    symbol: "K",
    units: units("kg_ha", "mg_kg", "ppm"),
    default_unit: "kg_ha",
    basis_options: units("k", "k2o"),
  }),
  ...["sulphur", "zinc", "iron", "copper", "manganese", "boron"].map((code) =>
    parameter(code, "more"),
  ),
];
const result = (code, value, unit = "kg_ha") => ({
  code,
  label: `${code} label`,
  other_label: `${code} (hi)`,
  short_label: code,
  other_short_label: `${code} (hi)`,
  group: ["sulphur", "zinc", "iron", "copper", "manganese", "boron"].includes(
    code,
  )
    ? "more"
    : "primary",
  reported_value: value,
  display_value: value,
  numeric_value: null,
  qualifier: "eq",
  unit_code: unit,
  unit_label: unit,
  reporting_basis: null,
  basis_label: null,
  test_method: null,
});
function summary(overrides = {}) {
  return {
    id: 7,
    source_key: "current_crop",
    source_label: "Current Crop Soil Test Report",
    other_source_label: "वर्तमान फसल की मिट्टी जांच रिपोर्ट",
    crop_label: "Wheat",
    test_date: "2026-11-15",
    test_date_label: "15 Nov 2026",
    date_known: true,
    saved_date_label: "Saved on 24 Nov 2026",
    area_scope: "unknown",
    area_label: "Sample area not known",
    other_area_label: "नमूने का क्षेत्र पता नहीं",
    laboratory_name: "Lab",
    applicability: "uncertain",
    applicability_note: "The sample area of this report is not known.",
    is_shared: false,
    is_displayed: true,
    files: [
      {
        id: "f1",
        name: "report.pdf",
        mime_type: "application/pdf",
        size: 2000,
        kind: "pdf",
      },
    ],
    files_count: 1,
    results_count: 2,
    primary_results: [
      result("soil_ph", "7.4", "unitless"),
      result("nitrogen", "210"),
    ],
    has_more_results: false,
    ...overrides,
  };
}
function payload(overrides = {}) {
  return {
    activity: { id: 8, title: "Arrange soil testing" },
    subtitle: "For Arrange soil testing · Wheat · Mall 1.81 Kaccha Bigha",
    context: {
      activity_title: "Arrange soil testing",
      crop_label: "Wheat",
      farm_label: "Mall",
      area_label: "1.81 Kaccha Bigha",
    },
    permissions: {
      can_add_report: true,
      can_edit_results: true,
      read_only_reason: null,
    },
    has_reports: true,
    history_available: true,
    displayed_report: summary(),
    banner: {
      tone: "success",
      text: "A soil test report is saved for this crop.",
      other_text: "इस फसल की…",
    },
    upload_limits: {
      mime_types: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
      extensions: ["jpg", "jpeg", "png", "webp", "pdf"],
      max_files: 10,
      max_file_kb: 10240,
    },
    ...overrides,
  };
}
const detail = (overrides = {}) => ({
  ...summary(),
  report_number: null,
  sample_reference: null,
  sample_collected_at: null,
  sample_collected_label: null,
  sample_depth_from_cm: null,
  sample_depth_to_cm: null,
  notes: null,
  results: [
    result("soil_ph", "7.4", "unitless"),
    result("nitrogen", "210"),
    result("zinc", "0.6", null),
  ],
  updated_at: "2026-11-24T06:00:00.000000Z",
  can_edit_results: true,
  needs_shared_confirmation: false,
  ...overrides,
});
const formModule = () => load(shared + "soilTestForm.ts");
// Values made inside the module sandbox compare as plain JSON.
const clone = (value) => JSON.parse(JSON.stringify(value));

test("Soil Test is a lazily loaded built dialog; shared content never fetches or knows the timeline", () => {
  const map = fs.readFileSync(
    base + "crop-timeline/_components/smart-actions/smartActionDialogs.ts",
    "utf8",
  );
  assert.match(
    map,
    /soil_test: lazy\(\(\) => import\("\.\/soil-test\/SoilTestSmartActionDialog"\)\)/,
  );
  // Actions not built yet keep the heading-only placeholder.
  assert.doesNotMatch(map, /seed_record:/);
  for (const file of fs.readdirSync(shared)) {
    const code = fs.readFileSync(shared + file, "utf8");
    assert.doesNotMatch(
      code,
      /@\/actions|TimelineActivity|CropTimelineData|TimelineDialogShell/,
      file,
    );
  }
  assert.ok(
    fs.existsSync(
      base +
        "smart-actions/soil-test/files/[activity]/[report]/[file]/route.ts",
    ),
  );
});

test("the results form starts blank with visible default units, sends only filled values and never a zero", () => {
  const { blankDrafts, newResults, filledCount, hasMoreValues } = formModule();
  const drafts = blankDrafts(parameters);
  assert.deepEqual(
    { ...drafts.nitrogen },
    { value: "", unit: "kg_ha", basis: "", method: "" },
  );
  // pH has no unit to choose.
  assert.equal(drafts.soil_ph.unit, "");
  assert.equal(filledCount(drafts), 0);
  assert.deepEqual({ ...newResults(drafts) }, {});

  drafts.soil_ph = { ...drafts.soil_ph, value: " 7.4 " };
  drafts.zinc = { ...drafts.zinc, value: "Trace", unit: "" };
  drafts.phosphorus = { ...drafts.phosphorus, value: "< 5", basis: "p2o5" };
  // A method typed as the report writes it is sent trimmed.
  drafts.nitrogen = { ...drafts.nitrogen, value: "210", method: " Kjeldahl " };
  assert.equal(filledCount(drafts), 4);
  assert.equal(hasMoreValues(parameters, drafts), true);
  // "Not written on report" (blank) sends no basis or method at all.
  assert.deepEqual(JSON.parse(JSON.stringify(newResults(drafts))), {
    soil_ph: { reported_value: "7.4", unit_code: null },
    nitrogen: {
      reported_value: "210",
      unit_code: "kg_ha",
      test_method: "Kjeldahl",
    },
    phosphorus: {
      reported_value: "< 5",
      unit_code: "kg_ha",
      reporting_basis: "p2o5",
    },
    zinc: { reported_value: "Trace", unit_code: null },
  });
});

test("Confirm & Save of a saved report sends the whole reviewed form with its details, removes cleared values, and keeps a saved unit not known", () => {
  const { draftsFromReport, reviewedResults, hasChanges, resultErrors } =
    formModule();
  const saved = draftsFromReport(
    parameters,
    detail({
      results: [
        result("soil_ph", "7.4", "unitless"),
        {
          ...result("nitrogen", "210"),
          reporting_basis: "available_n",
          test_method: "alkaline_permanganate",
        },
        result("zinc", "0.6", null),
      ],
    }),
  );
  // The saved basis and method are prefilled, to check and edit.
  assert.deepEqual(
    { ...saved.nitrogen },
    {
      value: "210",
      unit: "kg_ha",
      basis: "available_n",
      method: "alkaline_permanganate",
    },
  );
  // A saved result without a unit stays "Unit not known", never the default.
  assert.equal(saved.zinc.unit, "");
  assert.equal(saved.soil_ph.unit, "");

  // Nothing changed: Confirm & Save still confirms every saved value.
  assert.equal(hasChanges(saved, saved), false);
  assert.deepEqual(clone(reviewedResults(saved, saved).results), {
    soil_ph: { reported_value: "7.4", unit_code: null },
    nitrogen: {
      reported_value: "210",
      unit_code: "kg_ha",
      reporting_basis: "available_n",
      test_method: "alkaline_permanganate",
    },
    zinc: { reported_value: "0.6", unit_code: null },
  });

  const drafts = {
    ...saved,
    nitrogen: { ...saved.nitrogen, value: "215", basis: "" },
    zinc: { ...saved.zinc, value: " " },
    boron: { ...saved.boron, value: "0.4" },
  };
  assert.equal(hasChanges(saved, drafts), true);
  // A changed detail alone is a change too.
  assert.equal(
    hasChanges(saved, {
      ...saved,
      nitrogen: { ...saved.nitrogen, method: "Kjeldahl" },
    }),
    true,
  );
  const { results, removed } = reviewedResults(saved, drafts);
  assert.deepEqual(clone(results), {
    // Untouched values are sent too: the whole reviewed form is confirmed.
    soil_ph: { reported_value: "7.4", unit_code: null },
    // A basis changed to "Not written on report" is left out.
    nitrogen: {
      reported_value: "215",
      unit_code: "kg_ha",
      test_method: "alkaline_permanganate",
    },
    zinc: { remove: true },
    boron: { reported_value: "0.4", unit_code: "ppm" },
  });
  assert.deepEqual([...removed], ["zinc"]);

  // Both details set to "Not written on report" and the unit to "Unit not
  // known": none is sent or guessed. The backend saves what is left out as
  // empty, so the old saved basis and method do not stay on the value.
  const cleared = {
    ...saved,
    nitrogen: { ...saved.nitrogen, unit: "", basis: "", method: "  " },
  };
  assert.equal(hasChanges(saved, cleared), true);
  assert.deepEqual(clone(reviewedResults(saved, cleared).results.nitrogen), {
    reported_value: "210",
    unit_code: null,
  });

  assert.deepEqual(
    {
      ...resultErrors({
        "results.nitrogen.reported_value": ["Enter a number"],
        "results.nitrogen.unit_code": ["Unit"],
        results: ["Keep one"],
      }),
    },
    { nitrogen: "Enter a number" },
  );
});

test("options show in the received order; a new entry uses default_unit and a saved result keeps its own values", () => {
  const { blankDrafts, draftsFromReport, newResults } = formModule();
  const option = (code, has_standard) => ({ code, label: code, has_standard });
  const phosphorus = parameter("phosphorus", "primary", {
    // Neither alphabetical nor default-first, so any sorting would show.
    units: [option("ppm", true), option("kg_ha", false), option("mg_kg", true)],
    default_unit: "mg_kg",
    basis_options: [option("p2o5", true), option("p", false)],
    method_options: [option("olsen", true), option("bray", true)],
  });
  assert.deepEqual(clone(blankDrafts([phosphorus]).phosphorus), {
    value: "",
    unit: "mg_kg",
    basis: "",
    method: "",
  });
  // kg_ha has no standard; it is still shown and saved as reported.
  const drafts = draftsFromReport(
    [phosphorus],
    detail({
      results: [
        {
          ...result("phosphorus", "12", "kg_ha"),
          reporting_basis: "p",
          test_method: "bray",
        },
      ],
    }),
  );
  assert.deepEqual(clone(newResults(drafts)), {
    phosphorus: {
      reported_value: "12",
      unit_code: "kg_ha",
      reporting_basis: "p",
      test_method: "bray",
    },
  });
  const Field = load(shared + "SoilTestParameterField.tsx", {
    react: hooks().react,
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestParameterIcon": "SoilTestParameterIcon",
  }).default;
  const selects = find(
    Field({
      parameter: phosphorus,
      draft: drafts.phosphorus,
      error: undefined,
      disabled: false,
      onChange: () => {},
    }),
    "select",
  );
  assert.deepEqual(
    selects.map((select) => select.props.value),
    ["kg_ha", "p", "bray"],
  );
  assert.deepEqual(
    selects.map((select) =>
      find(select, "option").map((item) => item.props.value),
    ),
    [
      ["ppm", "kg_ha", "mg_kg", ""],
      ["", "p2o5", "p"],
      ["", "olsen", "bray", "written_other"],
    ],
  );
});

test("file checks follow the API limits, and pages are read through the signed-in route", () => {
  const { fileProblem, soilTestFileUrl, fileSize } = load(
    shared + "soilTestFiles.ts",
  );
  const limits = payload().upload_limits;
  const file = (name, type, size) => ({ name, type, size });
  assert.equal(fileProblem(file("page.jpg", "image/jpeg", 1000), limits), null);
  assert.equal(
    fileProblem(file("report.pdf", "application/pdf", 1000), limits),
    null,
  );
  assert.equal(
    fileProblem(file("notes.txt", "text/plain", 10), limits),
    "type",
  );
  assert.equal(
    fileProblem(file("scan.heic", "image/heic", 10), limits),
    "type",
  );
  assert.equal(
    fileProblem(file("big.pdf", "application/pdf", 10241 * 1024), limits),
    "size",
  );
  assert.equal(
    soilTestFileUrl(8, 7, "f1"),
    "/account/smart-actions/soil-test/files/8/7/f1",
  );
  assert.equal(fileSize(2048), "2 KB");
  assert.equal(fileSize(1.5 * 1024 * 1024), "1.5 MB");
});

test("Add New Soil Test offers exactly two cards that open upload or manual entry", () => {
  const Options = load(shared + "SoilTestEntryOptions.tsx", {
    "next-intl": intl,
    "@/icons": icons,
  }).default;
  const calls = [];
  const tree = Options({
    onUpload: () => calls.push("upload"),
    onManual: () => calls.push("manual"),
  });
  const cards = nodes(tree).filter((node) => typeof node.type === "function");
  assert.equal(cards.length, 2);
  cards.forEach((card) => card.props.onClick());
  assert.deepEqual(calls, ["upload", "manual"]);
  assert.match(textOf(tree), /question/);
});

test("the upload screen has a camera and a file picker for one file, with its upload state", () => {
  const Upload = load(shared + "SoilTestUploadForm.tsx", {
    "next/image": "Image",
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./soilTestFiles": load(shared + "soilTestFiles.ts"),
  }).default;
  const props = {
    items: [
      {
        id: "a",
        file: { name: "page-1.jpg", size: 2048 },
        previewUrl: "blob:1",
        status: "done",
        key: "k1",
      },
      {
        id: "b",
        file: { name: "report.pdf", size: 4096 },
        previewUrl: null,
        status: "failed",
        key: "k2",
      },
    ],
    limits: payload().upload_limits,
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
  const tree = Upload(props);
  const pickers = nodes(tree).filter((node) => typeof node.type === "function");
  assert.equal(pickers.length, 2);
  assert.deepEqual(
    [pickers[0].props.camera, pickers[0].props.accept],
    [true, "image/*"],
  );
  assert.match(pickers[1].props.accept, /application\/pdf/);
  assert.equal(pickers[0].props.onFiles, props.onAdd);
  assert.equal(pickers[1].props.onFiles, props.onAdd);
  const text = textOf(tree);
  assert.match(text, /fileStatus\.done/);
  assert.match(text, /fileStatus\.failed/);
  // The photo tip comes right after the one-file note, in both languages.
  assert.match(text, /uploadInfouploadInfoOtherphotoTipphotoTipOther/);
  // Only a page not saved yet can be removed; the optional details stay folded away.
  assert.equal(
    nodes(tree).filter((node) =>
      node.props?.["aria-label"]?.startsWith("removeFile"),
    ).length,
    1,
  );
  assert.ok(!nodes(tree).some((node) => node.props?.type === "date"));

  // The picker itself: the rear camera on phones; neither picker takes several files.
  const pickerTree = pickers[0].type({
    ...pickers[0].props,
    icon: null,
    label: "Camera",
    otherLabel: "कैमरा",
  });
  const input = find(pickerTree, "input")[0];
  assert.deepEqual(
    [input.props.type, input.props.capture, input.props.multiple],
    ["file", "environment", undefined],
  );
  const fileInput = find(
    pickers[1].type({
      ...pickers[1].props,
      icon: null,
      label: "",
      otherLabel: "",
    }),
    "input",
  )[0];
  assert.deepEqual(
    [fileInput.props.capture, fileInput.props.multiple],
    [undefined, undefined],
  );
});

test("the upload form keeps one report file: a new choice replaces it and a rejected file keeps it", () => {
  const runtime = hooks();
  const { useUploadForm } = load(timeline + "useSoilTestForms.ts", {
    react: runtime.react,
    "next-intl": intl,
    "../../../../_components/smart-actions/soil-test/soilTestForm": {},
    "../../../../_components/smart-actions/soil-test/soilTestFiles": load(
      shared + "soilTestFiles.ts",
    ),
  });
  const limits = payload().upload_limits;
  const render = () => runtime.render(() => useUploadForm(), {});
  // Copied out of the sandbox so arrays compare by value.
  const names = (form) => [...form.items].map((item) => item.file.name);
  const photo = new File(["x"], "page.jpg", { type: "image/jpeg" });
  const pdf = new File(["x"], "report.pdf", { type: "application/pdf" });
  let form = render();
  // Only the first of several files is taken.
  form.add([photo, pdf], limits);
  form = render();
  assert.deepEqual(names(form), ["page.jpg"]);
  form.add([pdf], limits);
  form = render();
  assert.deepEqual(names(form), ["report.pdf"]);
  assert.equal(form.pending, 1);
  form.add([new File(["x"], "notes.txt", { type: "text/plain" })], limits);
  form = render();
  assert.deepEqual(names(form), ["report.pdf"]);
  assert.equal(form.problem, "fileType");
  form.add([photo], limits);
  form = render();
  assert.deepEqual([names(form), form.problem], [["page.jpg"], ""]);
});

test("manual entry shows 6 main fields, 6 more on request, blank with no example numbers; pH has no unit", () => {
  const Form = load(shared + "SoilTestResultsForm.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestParameterField": "SoilTestParameterField",
    "./SoilTestReadAlert": "SoilTestReadAlert",
  }).default;
  const { blankDrafts } = formModule();
  const props = {
    parameters,
    drafts: blankDrafts(parameters),
    errors: { nitrogen: "Enter a number" },
    formError: "",
    moreOpen: false,
    shared: false,
    disabled: false,
    onChange() {},
    onToggleMore() {},
  };
  let fields = find(Form(props), "SoilTestParameterField");
  assert.deepEqual(
    fields.map((field) => field.props.parameter.code),
    [
      "soil_ph",
      "electrical_conductivity",
      "organic_carbon",
      "nitrogen",
      "phosphorus",
      "potassium",
    ],
  );
  assert.equal(fields[3].props.error, "Enter a number");
  fields = find(Form({ ...props, moreOpen: true }), "SoilTestParameterField");
  assert.equal(fields.length, 12);

  const Field = load(shared + "SoilTestParameterField.tsx", {
    react: { useState: (value) => [value, () => {}] },
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestParameterIcon": "SoilTestParameterIcon",
  }).default;
  const drafts = blankDrafts(parameters);
  const changes = [];
  const field = (code, draft = drafts[code]) =>
    Field({
      parameter: parameters.find((item) => item.code === code),
      draft,
      error: undefined,
      disabled: false,
      onChange: (next) => changes.push(next),
    });
  const ph = field("soil_ph");
  assert.equal(find(ph, "select").length, 0);
  const input = find(ph, "input")[0];
  assert.deepEqual(
    [input.props.value, input.props.inputMode, input.props.placeholder],
    ["", "decimal", "enterValue"],
  );
  const nitrogen = field("nitrogen");
  const select = find(nitrogen, "select")[0];
  assert.equal(select.props.value, "kg_ha");
  assert.deepEqual(
    find(select, "option").map((option) => option.props.value),
    ["kg_ha", "mg_kg", "ppm", ""],
  );
  assert.match(select.props["aria-label"], /nitrogen label/);
  // More details from your report is closed while no detail is set.
  const toggle = find(nitrogen, "button")[0];
  assert.equal(textOf(toggle).startsWith("moreDetailsFromReport"), true);
  assert.equal(toggle.props["aria-expanded"], false);
  assert.equal(find(nitrogen, "select").length, 1);

  // A set detail opens it: the basis and method with the API's labels,
  // "Not written on report" first, and the help line.
  const open = field("nitrogen", {
    ...drafts.nitrogen,
    value: "210",
    basis: "available_n",
  });
  const [, basis, method] = find(open, "select");
  assert.equal(basis.props.value, "available_n");
  assert.deepEqual(
    find(basis, "option").map((option) => textOf(option)),
    ["notWritten", "available_n"],
  );
  assert.equal(method.props.value, "");
  assert.deepEqual(
    find(method, "option").map((option) => [
      option.props.value,
      textOf(option),
    ]),
    [
      ["", "notWritten"],
      ["alkaline_permanganate", "Alkaline permanganate"],
      ["written_other", "methodWrittenOther"],
    ],
  );
  assert.match(textOf(open), /detailsHelp/);
  // "Not written on report" clears the detail; nothing is guessed.
  basis.props.onChange({ target: { value: "" } });
  assert.equal(changes.at(-1).basis, "");
  // Only parameters with basis options have the basis choice.
  const ec = field("electrical_conductivity", {
    ...drafts.electrical_conductivity,
    method: "Conductivity meter",
  });
  assert.equal(find(ec, "select").length, 2);
  // A method the list does not have is shown as written, up to 150 characters.
  const [, ecMethod] = find(ec, "select");
  assert.equal(ecMethod.props.value, "written_other");
  const written = find(ec, "input")[1];
  assert.deepEqual(
    [written.props.value, written.props.maxLength],
    ["Conductivity meter", 150],
  );
  ecMethod.props.onChange({ target: { value: "written_other" } });
  assert.equal(changes.at(-1).method, "");

  // The value box takes three fifths of a 5-column row and the unit two
  // fifths; pH's value takes the whole row. The grid sets the widths.
  const row = (tree) =>
    nodes(tree).find(
      (node) => node.props?.className === "grid grid-cols-5 gap-2",
    );
  const nitrogenInput = find(row(nitrogen), "input")[0];
  assert.match(nitrogenInput.props.className, /\bcol-span-3\b/);
  assert.match(select.props.className, /\bcol-span-2\b/);
  assert.match(find(row(ph), "input")[0].props.className, /\bcol-span-5\b/);
});

test("shared control styles are never combined with a class that fights them", () => {
  // `cropControl` is `w-full h-10 text-sm`; `cropButton` / `cropPrimary` are
  // `inline-flex justify-center gap-2 text-sm`. Two classes for the same CSS
  // property on one element make the result depend on stylesheet order: a
  // `w-32` on a `cropControl` select squeezed its value box to nothing.
  const files = [shared, timeline].flatMap((folder) =>
    fs
      .readdirSync(folder)
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => folder + file),
  );
  for (const file of files) {
    const code = fs.readFileSync(file, "utf8");
    for (const [, extra] of code.matchAll(/\$\{cropControl\}([^`]*)`/g))
      assert.doesNotMatch(
        extra,
        // Also with a prefix such as `sm:w-40`; `min-w-0` and `min-h-11` are fine.
        /(^|\s)([a-z0-9]+:)*(w-|h-\d|text-(xs|sm|base|lg))/,
        `${file}: cropControl${extra}`,
      );
    for (const [, extra] of code.matchAll(
      /\$\{crop(?:Button|Primary)\}([^`]*)`/g,
    ))
      assert.doesNotMatch(
        extra,
        /(^|\s)([a-z0-9]+:)*(text-(xs|sm|base|lg)|gap-|justify-|flex-col)/,
        `${file}: button${extra}`,
      );
  }
});

test("the summary shows the API banner, the report card and saved primary results; nothing is rated", () => {
  const Summary = load(shared + "SoilTestReportSummary.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestParameterIcon": "SoilTestParameterIcon",
    "./SoilTestReportCard": "SoilTestReportCard",
  }).default;
  const calls = [];
  const handlers = {
    onViewReport: () => calls.push("view"),
    onAttach: () => calls.push("attach"),
    onAddResults: () => calls.push("add"),
  };
  let tree = Summary({ data: payload(), parameters, ...handlers });
  assert.match(textOf(tree), /A soil test report is saved for this crop\./);
  assert.equal(find(tree, "SoilTestReportCard").length, 1);
  const tiles = nodes(tree).filter((node) => node.type?.name === "ResultTile");
  assert.deepEqual(
    tiles.map((tile) => tile.props.result.code),
    ["soil_ph", "nitrogen"],
  );
  // Each tile's badge comes from the loaded parameters.
  assert.deepEqual(
    tiles.map((tile) => tile.props.parameter),
    [parameters[0], parameters[3]],
  );
  assert.doesNotMatch(JSON.stringify(payload()), /Low|Medium|High/);

  // A file-only report: results not entered, and Add Test Results when allowed.
  tree = Summary({
    data: payload({
      displayed_report: summary({ results_count: 0, primary_results: [] }),
    }),
    parameters,
    ...handlers,
  });
  assert.match(textOf(tree), /noResults/);
  find(tree, "button")[0].props.onClick();
  assert.deepEqual(calls, ["add"]);
  tree = Summary({
    data: payload({
      displayed_report: summary({ results_count: 0, primary_results: [] }),
      permissions: {
        can_add_report: false,
        can_edit_results: false,
        read_only_reason: "Read only",
      },
    }),
    parameters,
    ...handlers,
  });
  assert.equal(find(tree, "button").length, 0);
});

test("the report card offers View Report with files, Attach Report without, and shows Not available for no date", () => {
  const Card = load(shared + "SoilTestReportCard.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
  }).default;
  const props = { canAttach: true, onViewReport() {}, onAttach() {} };
  assert.match(textOf(Card({ ...props, report: summary() })), /viewReport/);
  const manual = Card({
    ...props,
    report: summary({
      files: [],
      files_count: 0,
      test_date: null,
      test_date_label: null,
      date_known: false,
    }),
  });
  assert.match(textOf(manual), /attachReport/);
  // No test date: Not available, with the day it was saved (never the upload date as test date).
  const date = nodes(manual).find((node) => node.type?.name === "Fact").props;
  assert.deepEqual(
    [date.value, date.label],
    ["unavailable", "Saved on 24 Nov 2026"],
  );
  assert.doesNotMatch(
    textOf(
      Card({
        ...props,
        canAttach: false,
        report: summary({ files: [], files_count: 0 }),
      }),
    ),
    /attachReport/,
  );
});

test("with no report the farmer sees the two options; a read-only crop sees the message only", () => {
  const NoReport = load(shared + "SoilTestNoReport.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestEntryOptions": "SoilTestEntryOptions",
  }).default;
  const handlers = { onUpload() {}, onManual() {} };
  assert.equal(
    find(
      NoReport({ permissions: payload().permissions, ...handlers }),
      "SoilTestEntryOptions",
    ).length,
    1,
  );
  const readOnly = NoReport({
    permissions: {
      can_add_report: false,
      can_edit_results: false,
      read_only_reason: "This crop is no longer active.",
    },
    ...handlers,
  });
  assert.equal(find(readOnly, "SoilTestEntryOptions").length, 0);
  assert.match(textOf(readOnly), /This crop is no longer active\./);
});

function soilTestHook(responses, stateId = 12) {
  const runtime = hooks();
  const calls = [];
  const saved = [];
  const action =
    (name) =>
    async (...args) => {
      calls.push([name, ...args]);
      return responses[name].shift();
    };
  const toasts = [];
  const { useSoilTest } = load(timeline + "useSoilTest.ts", {
    react: runtime.react,
    "next-intl": intl,
    // A plain object: the default import wraps a module without `__esModule`.
    "react-hot-toast": { success: (message) => toasts.push(message) },
    "@/actions/account/farm-crop-timeline": Object.fromEntries(
      [
        "loadSoilTest",
        "getSoilTestReport",
        "getSoilTestHistory",
        "createSoilTestReport",
        "addSoilTestFiles",
        "saveSoilTestResults",
      ].map((name) => [name, action(name)]),
    ),
  });
  const view = {
    calls,
    saved,
    toasts,
    render: () =>
      runtime.render(
        () => useSoilTest(8, stateId, (result) => saved.push(result)),
        {},
      ),
  };
  return view;
}
const loadedPayload = () => ({ success: true, data: payload() });
const loadedOptions = (list = parameters) => ({
  success: true,
  data: { parameters: list },
});
const loadedBoth = () => ({
  payload: loadedPayload(),
  options: loadedOptions(),
});
const saveData = (reportId) => ({
  activity: { id: 8 },
  stats: {},
  current_stage_id: null,
  section: {},
  soil_test: payload(),
  report: detail({ id: reportId }),
});

test("uploading saves every page into one report, one request each; a failed page is retried into the same report", async () => {
  const view = soilTestHook({
    loadSoilTest: [loadedBoth()],
    createSoilTestReport: [
      { success: true, data: saveData(40), message: "Saved" },
    ],
    addSoilTestFiles: [
      { success: false, message: "Network down." },
      { success: true, data: saveData(40), message: "Added" },
    ],
  });
  view.render();
  await settle();
  let hook = view.render();
  const statuses = [];
  const items = ["p1.jpg", "p2.jpg"].map((name, index) => ({
    id: `i${index}`,
    file: new File(["x"], name, { type: "image/jpeg" }),
    previewUrl: null,
    status: "waiting",
    key: `00000000-0000-4000-8000-00000000000${index}`,
  }));
  const setStatus = (id, status) => {
    statuses.push([id, status]);
    items.find((item) => item.id === id).status = status;
  };
  const options = {
    reportId: null,
    details: { test_date: "2026-11-15" },
    shared: false,
  };

  let outcome = await hook.uploadFiles(items, options, setStatus);
  assert.deepEqual(clone(outcome), { saved: false, reportId: 40 });
  // The first page created the report with the details; the second went to that report.
  assert.deepEqual(
    view.calls
      .slice(1)
      .map(([name, activity, ...rest]) => [name, activity, rest[0]]),
    [
      ["createSoilTestReport", 8, { test_date: "2026-11-15" }],
      ["addSoilTestFiles", 8, 40],
    ],
  );
  assert.deepEqual(statuses, [
    ["i0", "uploading"],
    ["i0", "done"],
    ["i1", "uploading"],
    ["i1", "failed"],
  ]);
  assert.equal(view.saved.length, 1);
  hook = view.render();
  assert.deepEqual(clone(hook.problem), {
    message: "Network down.",
    reload: false,
  });

  // Retry: the saved page is skipped; the failed one keeps its Idempotency-Key.
  outcome = await hook.uploadFiles(
    items,
    { ...options, reportId: outcome.reportId },
    setStatus,
  );
  // The saved report comes back too, so the dialog can tell whether it can be read.
  const { report: savedReport, ...saved } = clone(outcome);
  assert.deepEqual(saved, { saved: true, reportId: 40 });
  assert.equal(savedReport.id, 40);
  const retry = view.calls.at(-1);
  assert.deepEqual(
    [retry[0], retry[2], retry[4], retry[5]],
    ["addSoilTestFiles", 40, false, items[1].key],
  );
  assert.equal(view.saved.length, 2);
  assert.deepEqual(view.toasts, ["filesAdded"]);
});

test("results: a new manual report keeps its key, field errors stay on fields, and a 409 offers Reload", async () => {
  const view = soilTestHook({
    loadSoilTest: [loadedBoth()],
    createSoilTestReport: [
      {
        success: false,
        message: "Invalid",
        errors: { "results.nitrogen.reported_value": ["Enter a number"] },
      },
      { success: true, data: saveData(41), message: "Soil test report saved." },
    ],
    saveSoilTestResults: [
      {
        success: false,
        message: "This report was changed. Reload to see the latest.",
        errors: { reload: ["stale_revision"] },
      },
    ],
  });
  view.render();
  await settle();
  let hook = view.render();
  const results = {
    nitrogen: {
      reported_value: "abc",
      unit_code: "kg_ha",
      reporting_basis: null,
      test_method: null,
    },
  };
  let outcome = await hook.saveNewResults(
    results,
    "11111111-1111-4111-8111-111111111111",
  );
  assert.deepEqual(outcome.errors, {
    "results.nitrogen.reported_value": ["Enter a number"],
  });
  hook = view.render();
  assert.equal(hook.problem, null);
  outcome = await hook.saveNewResults(
    results,
    "11111111-1111-4111-8111-111111111111",
  );
  assert.equal(outcome.saved, true);
  const creates = view.calls.filter(
    ([name]) => name === "createSoilTestReport",
  );
  assert.equal(creates[0][4], creates[1][4]);
  assert.deepEqual(view.toasts, ["Soil test report saved."]);
  assert.equal(view.saved.length, 1);

  outcome = await hook.saveCorrection(41, {
    results: { nitrogen: { remove: true } },
    expected_updated_at: "old",
    confirm_shared_correction: false,
  });
  assert.equal(outcome.saved, false);
  hook = view.render();
  assert.deepEqual(clone(hook.problem), {
    message: "This report was changed. Reload to see the latest.",
    reload: true,
  });
  assert.equal(view.saved.length, 1);
});

/** The loads asked for so far: the activity, the state and which parts. */
const loads = (view) =>
  clone(
    view.calls.filter(([name]) => name === "loadSoilTest").map(([, ...a]) => a),
  );
const both = { payload: true, options: true };

test("opening loads the payload and the options together for the farm's state, or without one", async () => {
  for (const stateId of [12, null]) {
    const view = soilTestHook({ loadSoilTest: [loadedBoth()] }, stateId);
    const opening = view.render();
    assert.equal(opening.data, null);
    assert.equal(opening.parameters, null);
    assert.equal(opening.loadError, "");
    await settle();
    const hook = view.render();
    await settle();
    assert.deepEqual(loads(view), [[8, stateId, both]]);
    assert.equal(hook.data.activity.id, 8);
    assert.equal(hook.parameters, parameters);
    assert.equal(hook.loadError, "");
  }
});

test("a failed load shows its error, and Retry fetches only what failed", async () => {
  const failed = { success: false, message: "Unable to load." };
  for (const [first, missing] of [
    [{ payload: loadedPayload(), options: failed }, { options: true }],
    [{ payload: failed, options: loadedOptions() }, { payload: true }],
    [{ payload: failed, options: failed }, both],
  ]) {
    const parts = { payload: false, options: false, ...missing };
    const view = soilTestHook({
      loadSoilTest: [
        first,
        {
          payload: parts.payload ? loadedPayload() : null,
          options: parts.options ? loadedOptions() : null,
        },
      ],
    });
    view.render();
    await settle();
    let hook = view.render();
    assert.equal(hook.loadError, "Unable to load.");
    hook.retry();
    view.render();
    await settle();
    hook = view.render();
    assert.deepEqual(loads(view), [
      [8, 12, both],
      [8, 12, parts],
    ]);
    assert.equal(hook.loadError, "");
    assert.ok(hook.data);
    assert.equal(hook.parameters, parameters);
  }
});

test("Reload fetches only the payload, and the options stay for the dialog session", async () => {
  const view = soilTestHook({
    loadSoilTest: [loadedBoth(), { payload: loadedPayload(), options: null }],
  });
  view.render();
  await settle();
  view.render().reload();
  let hook = view.render();
  assert.equal(hook.data, null);
  assert.equal(hook.parameters, parameters);
  await settle();
  hook = view.render();
  assert.ok(hook.data);
  assert.equal(hook.parameters, parameters);
  assert.deepEqual(loads(view), [
    [8, 12, both],
    [8, 12, { payload: true, options: false }],
  ]);
});

test("a save whose payload has no parameters keeps the loaded options", async () => {
  const view = soilTestHook({
    loadSoilTest: [loadedBoth()],
    createSoilTestReport: [
      { success: true, data: saveData(41), message: "Saved" },
    ],
  });
  view.render();
  await settle();
  await view.render().saveNewResults({}, "key");
  const hook = view.render();
  assert.equal("parameters" in hook.data, false);
  assert.equal(hook.report.id, 41);
  assert.equal(hook.parameters, parameters);
  assert.equal(loads(view).length, 1);
});

test("the load action asks both endpoints at once, with the farm's state or without it", async () => {
  const requests = [];
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const api = load("src/lib/apis/account/farm-crop-timeline.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (path, options) => {
        requests.push([path, clone(options)]);
        await gate;
        return { status: true, data: { path }, message: "Loaded" };
      },
    },
  });
  const { loadSoilTest } = load("src/actions/account/farm-crop-timeline.ts", {
    "next-intl/server": { getTranslations: async () => (key) => key },
    "@/lib/api/ApiError": { ApiError: Error },
    "@/lib/soilAssessment": {},
    "next/cache": {},
    "@/lib/userAuth/dal": { requireUser: async () => {} },
    "@/lib/api/handleActionError": {
      handleActionError: async () => ({ success: false, message: "Failed" }),
    },
    "@/lib/apis/account/farm-crop-timeline": api,
  });
  const payloadPath = "/account/crop-activities/8/smart-actions/soil-test";
  const optionsPath = "/account/soil-test/options";

  const opening = loadSoilTest(8, 12, both);
  await settle();
  // Both are asked before either has answered.
  assert.deepEqual(requests, [
    [payloadPath, { audience: "web" }],
    [optionsPath, { audience: "web", params: { state_id: 12 } }],
  ]);
  release();
  const loaded = await opening;
  assert.equal(loaded.payload.data.path, payloadPath);
  assert.equal(loaded.options.data.path, optionsPath);

  requests.length = 0;
  const onlyOptions = await loadSoilTest(8, null, {
    payload: false,
    options: true,
  });
  assert.equal(onlyOptions.payload, null);
  assert.deepEqual(requests, [[optionsPath, { audience: "web", params: {} }]]);
});

test("history loads only when asked, and Load more appends the next page", async () => {
  const pageOf = (ids, last = 2) => ({
    success: true,
    data: {
      items: ids.map((id) => summary({ id })),
      current_page: 1,
      last_page: last,
      total: 3,
    },
  });
  const view = soilTestHook({
    loadSoilTest: [loadedBoth()],
    getSoilTestHistory: [pageOf([1, 2]), pageOf([3])],
  });
  view.render();
  await settle();
  let hook = view.render();
  assert.ok(!view.calls.some(([name]) => name === "getSoilTestHistory"));
  await hook.loadHistory("all");
  hook = view.render();
  await hook.loadHistory("all", 2);
  hook = view.render();
  assert.deepEqual(clone(hook.history.items.map((item) => item.id)), [1, 2, 3]);
  assert.deepEqual(
    view.calls
      .filter(([name]) => name === "getSoilTestHistory")
      .map((call) => call.slice(2)),
    [
      ["all", 1],
      ["all", 2],
    ],
  );
});

test("the dialog chooses each screen's title and size, and reads files only through the signed-in route", () => {
  const dialog = fs.readFileSync(
    timeline + "SoilTestSmartActionDialog.tsx",
    "utf8",
  );
  for (const view of [
    "summary",
    "entry-options",
    "upload",
    "manual-results",
    "results",
    "history",
    "report-details",
    "report-preview",
  ])
    assert.match(dialog, new RegExp(`case "${view}"`), view);
  assert.match(dialog, /size=\{compact \? "lg" : "xl"\}/);
  assert.match(dialog, /soilTestFileUrl\(activity\.id/);
  // Footer buttons are 44 px touch targets and fill the row on phones.
  assert.match(dialog, /const footerButton = "min-h-11 flex-1 sm:flex-none"/);
  // Result tiles: 2 a row on phones, 3 on tablets, 6 on wide screens.
  assert.match(
    fs.readFileSync(shared + "SoilTestReportSummary.tsx", "utf8"),
    /grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6/,
  );
  // No usage is recorded from the browser, and there is no language switch.
  assert.doesNotMatch(
    dialog,
    /recordSmartActionUse|markUsed|setLocale|LanguageSwitch/,
  );
});

test("the dialog sends the timeline's state, reads every parameter from the options, and one error with Retry covers both loads", () => {
  const dialog = fs.readFileSync(
    timeline + "SoilTestSmartActionDialog.tsx",
    "utf8",
  );
  assert.match(
    dialog,
    /useSoilTest\(\s*activity\.id,\s*timeline\.crop\.state_id,\s*onSaved,?\s*\)/,
  );
  // The form, the summary tiles, All Results and report details.
  assert.equal(dialog.match(/parameters=\{parameters\}/g).length, 4);
  assert.equal(dialog.match(/results\.start\(parameters, /g).length, 2);
  assert.match(
    dialog,
    /if \(!data \|\| !parameters\)\s+return soil\.loadError \?/,
  );
  assert.match(dialog, /onClick=\{soil\.retry\}/);
  for (const file of [
    timeline + "SoilTestSmartActionDialog.tsx",
    timeline + "useSoilTest.ts",
    shared + "SoilTestReportSummary.tsx",
  ])
    assert.doesNotMatch(
      fs.readFileSync(file, "utf8"),
      /(?<!options\.)data\??\.parameters/,
      file,
    );
});

test("saving pages or values returns to the summary; only a readable report is read, and no soil report opens", () => {
  const dialog = fs.readFileSync(
    timeline + "SoilTestSmartActionDialog.tsx",
    "utf8",
  );
  for (const name of ["saveUpload", "saveResults"]) {
    const start = dialog.indexOf(`async function ${name}(`);
    const rest = dialog.slice(start);
    const body = rest.slice(0, rest.search(/\r?\n {2}\}\r?\n/));
    assert.ok(start > 0 && body.length > 0, name);
    assert.match(body, /home\(\);/, name);
  }
  // A saved report is read only when the API says it can be; otherwise the summary shows.
  const saveUpload = dialog.slice(dialog.indexOf("async function saveUpload("));
  assert.match(
    saveUpload,
    /if \(outcome\.report\?\.extraction\?\.available\)\s+return readSavedReport\(outcome\.report, outcome\.announce\);\s+home\(\);/,
  );
  // A file the API refused stays on the upload screen, before anything is read.
  assert.match(
    saveUpload,
    /if \(outcome\.refused\) \{\s+upload\.reset\(target\);\s+setUploadAlert\(outcome\.refused\);\s+return;\s+\}/,
  );
  // The old summary alert for reports that cannot be read is gone.
  assert.doesNotMatch(dialog, /quietReasons|setReadAlert|summaryAlert/);
  // The old polling reading, its screens and the soil report link are gone.
  assert.doesNotMatch(
    dialog,
    /useSoilTestExtraction|onViewSoilReport|viewUpdatedReport|resultsSaved|confirmReview/,
  );
  assert.equal(fs.existsSync(timeline + "useSoilTestExtraction.ts"), false);
  for (const file of [
    "SoilTestCandidateHint.tsx",
    "SoilTestExtractionFailed.tsx",
    "SoilTestExtractionProgress.tsx",
    "SoilTestReviewIntro.tsx",
    "SoilTestReviewDetails.tsx",
  ])
    assert.equal(fs.existsSync(shared + file), false, file);
});

test("English and Hindi Soil Test messages have the same keys and placeholders, and every key used exists", () => {
  const read = (file) =>
    JSON.parse(fs.readFileSync(file, "utf8")).farmerCropTimeline.smartActions
      .soilTest;
  const en = read("src/messages/en.json");
  const hi = read("src/messages/hi.json");
  const flat = (object, prefix = "") =>
    Object.entries(object).flatMap(([key, value]) =>
      typeof value === "object"
        ? flat(value, `${prefix}${key}.`)
        : [[`${prefix}${key}`, value]],
    );
  const enKeys = Object.fromEntries(flat(en));
  const hiKeys = Object.fromEntries(flat(hi));
  assert.deepEqual(Object.keys(hiKeys).sort(), Object.keys(enKeys).sort());
  const placeholders = (text) =>
    [...text.matchAll(/\{(\w+)[,}]/g)].map((match) => match[1]).sort();
  for (const key of Object.keys(enKeys))
    assert.deepEqual(placeholders(hiKeys[key]), placeholders(enKeys[key]), key);
  // Plain t("…") keys used by the Soil Test files exist in the messages.
  const files = [
    ...fs.readdirSync(shared).map((file) => shared + file),
    ...fs.readdirSync(timeline).map((file) => timeline + file),
  ];
  for (const file of files) {
    const code = fs.readFileSync(file, "utf8");
    if (!code.includes('"farmerCropTimeline.smartActions.soilTest"')) continue;
    for (const [, key] of code.matchAll(/\bt\("([a-zA-Z.]+)"/g))
      assert.ok(Object.hasOwn(enKeys, key), `${file}: ${key}`);
  }
});
