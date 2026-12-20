// Deleting a soil test report from the Soil Test History dialog: the button and
// the blocker line on history items and details, the confirmation, the hook's
// request and what it does with each answer, the server action and the client.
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
    File,
    URL,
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

/** A history item as the API sends it. */
function item(overrides = {}) {
  return {
    id: 7,
    source_key: "current_crop",
    source_label: "This crop",
    other_source_label: "यह फसल",
    crop_label: "Wheat",
    test_date: "2026-11-10",
    test_date_label: "10 Nov 2026",
    date_known: true,
    saved_date_label: "Saved on 12 Nov 2026",
    area_scope: "crop_area",
    area_label: "Crop area",
    other_area_label: "फसल क्षेत्र",
    laboratory_name: null,
    applicability: "applicable",
    applicability_note: "Applies to this crop.",
    is_shared: false,
    is_displayed: false,
    files: [],
    files_count: 2,
    results_count: 5,
    primary_results: [],
    has_more_results: false,
    updated_at: "2026-11-12T08:00:00.000000Z",
    can_delete: true,
    delete_blocker: null,
    delete_blocker_label: null,
    delete_warning: null,
    ...overrides,
  };
}
const blocked = (id, blocker, label) =>
  item({
    id,
    can_delete: false,
    delete_blocker: blocker,
    delete_blocker_label: label,
  });

// ---------------------------------------------------------------- history list

const deleteButtonModule = () =>
  load(shared + "SoilTestDeleteButton.tsx", {
    "next-intl": intl,
    "@/icons": icons,
  });

function historyTree(items, filter = "all") {
  const runtime = hooks();
  const History = load(shared + "SoilTestHistory.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilTestDeleteButton": { __esModule: true, default: "DeleteButton" },
  }).default;
  const events = [];
  const tree = runtime.render(History, {
    filter,
    items,
    loading: false,
    error: "",
    hasMore: false,
    onFilter() {},
    onLoadMore() {},
    onRetry() {},
    onOpen: (report) => events.push(["open", report.id]),
    onDelete: (report) => events.push(["delete", report.id]),
  });
  return { tree, events };
}

test("every history tab shows Delete only when can_delete is true, and the API's reason when it is false", () => {
  const items = [
    item({ id: 1 }),
    blocked(2, "other_crop", "Delete it from that crop's timeline."),
    blocked(
      3,
      "historical_crop",
      "This report belongs to a completed or cancelled crop, so it cannot be deleted.",
    ),
    blocked(
      4,
      "read_only",
      "This crop is no longer active, so its soil test reports cannot be deleted.",
    ),
  ];
  for (const filter of ["all", "farm", "crop"]) {
    const { tree, events } = historyTree(items, filter);
    const rows = find(tree, "li");
    assert.equal(rows.length, 4, filter);
    const deletes = rows.map((row) => find(row, "DeleteButton").length);
    assert.deepEqual(deletes, [1, 0, 0, 0], filter);
    // View Details stays on every row.
    for (const row of rows) assert.match(textOf(row), /viewDetails/);
    assert.doesNotMatch(textOf(rows[0]), /Delete it from|cannot be deleted/);
    assert.match(textOf(rows[1]), /Delete it from that crop's timeline\./);
    assert.match(textOf(rows[2]), /completed or cancelled crop/);
    assert.match(textOf(rows[3]), /no longer active/);
    find(rows[0], "DeleteButton")[0].props.onClick();
    assert.deepEqual(events, [["delete", 1]]);
  }
});

test("View Details and Delete sit side by side, stacked on small screens", () => {
  const { tree } = historyTree([item()]);
  const [row] = find(tree, "li");
  const actions = find(row, "div").find(
    (node) => find(node, "DeleteButton").length,
  );
  assert.match(actions.props.className, /\bflex-col\b/);
  assert.match(actions.props.className, /\bsm:flex-row\b/);
});

test("the Delete button is a red outline button with a trash icon and both languages", () => {
  const Button = deleteButtonModule().default;
  let clicked = 0;
  const tree = Button({ onClick: () => clicked++ });
  assert.equal(tree.type, "button");
  assert.equal(tree.props.type, "button");
  assert.match(tree.props.className, /\bborder-error-300\b/);
  assert.match(tree.props.className, /\btext-error-700\b/);
  assert.match(tree.props.className, /\bdark:text-error-300\b/);
  assert.doesNotMatch(tree.props.className, /\bbg-error-600\b/);
  assert.equal(find(tree, "TrashBinIcon").length, 1);
  assert.equal(textOf(tree), "deletedeleteOther");
  tree.props.onClick();
  assert.equal(clicked, 1);
});

// ---------------------------------------------------------------- confirmation

function confirmTree(report, busy = false) {
  const Confirm = load(shared + "SoilTestDeleteConfirm.tsx", {
    "next-intl": intl,
    "../../../crops/_components/CropConfirmDialog": {
      __esModule: true,
      default: "CropConfirmDialog",
    },
  }).default;
  const events = [];
  const tree = Confirm({
    report,
    busy,
    onClose: () => events.push("close"),
    onConfirm: () => events.push("confirm"),
  });
  return { tree, events };
}

test("the confirmation names the report, says it is permanent and shows the API's warning", () => {
  const { tree, events } = confirmTree(
    item({
      delete_warning: "This report is also used by 2 other crops on this farm.",
    }),
  );
  assert.equal(tree.type, "CropConfirmDialog");
  assert.equal(tree.props.title, "deleteTitle");
  assert.equal(tree.props.description, "deleteText");
  assert.equal(tree.props.confirmLabel, "delete");
  assert.equal(tree.props.cancelLabel, "confirm.cancel");
  assert.equal(tree.props.busyLabel, "deleting");
  assert.equal(tree.props.danger, true);
  const body = textOf(tree);
  assert.match(body, /deleteTitleOther deleteTextOther/);
  assert.match(body, /10 Nov 2026/);
  assert.match(body, /filesCount:\{"count":2\}/);
  assert.match(body, /resultsCount:\{"count":5\}/);
  const warning = find(tree, "p").find((node) =>
    textOf(node).includes("2 other crops"),
  );
  assert.match(warning.props.className, /\bbg-warning-50\b/);
  assert.match(warning.props.className, /\bdark:bg-warning-950\b/);
  // Cancel deletes nothing.
  tree.props.onClose();
  assert.deepEqual(events, ["close"]);
  tree.props.onConfirm();
  assert.deepEqual(events, ["close", "confirm"]);
});

test("without a warning none shows; a report with no test date shows when it was saved", () => {
  const { tree } = confirmTree(item({ test_date_label: null }));
  assert.doesNotMatch(textOf(tree), /other crop/);
  assert.equal(
    find(tree, "p").filter((node) =>
      /bg-warning/.test(node.props.className ?? ""),
    ).length,
    0,
  );
  assert.match(textOf(tree), /Saved on 12 Nov 2026/);
});

test("while deleting, Delete cannot be pressed again and the dialog shows progress", () => {
  const { tree, events } = confirmTree(item(), true);
  assert.equal(tree.props.busy, true);
  tree.props.onConfirm();
  assert.deepEqual(events, []);
});

test("the shared confirm dialog renders extra content below its description, and other callers are unchanged", () => {
  const source = fs.readFileSync(
    base + "crops/_components/CropConfirmDialog.tsx",
    "utf8",
  );
  assert.match(source, /children\?: ReactNode;/);
  assert.match(source, /<\/Description>\s*\{children\}/);
  // Busy: the dialog cannot be dismissed and its buttons are disabled.
  assert.match(source, /if \(!busy\) onClose\(\);/);
  const Dialog = load(base + "crops/_components/CropConfirmDialog.tsx", {
    react: {},
    "@headlessui/react": {
      Dialog: "Dialog",
      DialogBackdrop: "DialogBackdrop",
      DialogPanel: "DialogPanel",
      DialogTitle: "DialogTitle",
      Description: "Description",
    },
    "next-intl": intl,
    "./CropUi": { ...cropUi, cropDanger: "danger" },
  }).default;
  const props = {
    title: "T",
    description: "D",
    confirmLabel: "OK",
    onClose() {},
    onConfirm() {},
  };
  const plain = Dialog(props);
  const withExtra = Dialog({ ...props, children: "Extra" });
  assert.equal(textOf(plain).includes("Extra"), false);
  const panel = find(withExtra, "DialogPanel")[0];
  const parts = panel.props.children.map((child) =>
    typeof child === "string" ? child : child?.type,
  );
  assert.deepEqual(clone(parts.slice(0, 3)), [
    "DialogTitle",
    "Description",
    "Extra",
  ]);
});

// ---------------------------------------------------------------- hook

const payload = (overrides = {}) => ({
  activity: { id: 8, title: "Arrange soil testing" },
  subtitle: "Soil Test",
  context: {},
  permissions: {
    can_add_report: true,
    can_edit_results: true,
    read_only_reason: null,
  },
  has_reports: true,
  history_available: true,
  displayed_report: item({ id: 7, is_displayed: true }),
  banner: null,
  upload_limits: {},
  ...overrides,
});

function soilTestHook(responses) {
  const runtime = hooks();
  const calls = [];
  const saved = [];
  const toasts = [];
  const action =
    (name) =>
    async (...args) => {
      calls.push([name, ...clone(args)]);
      const next = responses[name].shift();
      if (next instanceof Error) throw next;
      return typeof next === "function" ? next() : next;
    };
  const { useSoilTest } = load(timeline + "useSoilTest.ts", {
    react: runtime.react,
    "next-intl": intl,
    "react-hot-toast": {
      success: (message) => toasts.push(["success", message]),
      error: (message) => toasts.push(["error", message]),
    },
    "@/actions/account/farm-crop-timeline": Object.fromEntries(
      [
        "loadSoilTest",
        "getSoilTestReport",
        "getSoilTestHistory",
        "deleteSoilTestReport",
        "createSoilTestReport",
        "addSoilTestFiles",
        "saveSoilTestResults",
        "readSoilTestReport",
      ].map((name) => [name, action(name)]),
    ),
  });
  return {
    calls,
    saved,
    toasts,
    render: () =>
      runtime.render(
        () => useSoilTest(8, 12, (result) => saved.push(result)),
        {},
      ),
  };
}
const loaded = () => ({
  payload: { success: true, data: payload() },
  options: { success: true, data: { parameters: [] } },
});
const pageOf = (items, total = items.length) => ({
  success: true,
  data: { items, current_page: 1, last_page: 1, total },
});
const deletedData = (
  items,
  total,
  soilTest = payload(),
  activity = { id: 8, soil_report_summary: { basis: "test" } },
) => ({
  activity,
  stats: { done: 1 },
  current_stage_id: 3,
  section: { key: "preparation", done_count: 1, total_count: 2 },
  soil_test: soilTest,
  history: { items, pagination: { total } },
});
const conflict = (reason, message) => ({
  success: false,
  message,
  errors: { reload: [reason] },
});

/** Opens the hook with the history of `filter` loaded. */
async function withHistory(responses, filter = "all") {
  const h = soilTestHook({ loadSoilTest: [loaded()], ...responses });
  h.render();
  await settle();
  await h.render().loadHistory(filter);
  return h;
}

test("Delete sends the item's updated_at and the list shown, then redraws from the response", async () => {
  const next = item({ id: 5, is_displayed: true });
  const h = await withHistory(
    {
      getSoilTestHistory: [
        pageOf([item({ id: 7, is_displayed: true }), item({ id: 5 })], 2),
      ],
      deleteSoilTestReport: [
        {
          success: true,
          message: "Soil test report deleted.",
          data: deletedData([next], 1, payload({ displayed_report: next })),
        },
      ],
    },
    "crop",
  );
  let hook = h.render();
  const deleting = hook.deleteReport(hook.history.items[0]);
  assert.equal(h.render().deleting, true);
  assert.equal(await deleting, true);
  hook = h.render();
  assert.equal(hook.deleting, false);
  assert.deepEqual(
    h.calls.filter(([name]) => name === "deleteSoilTestReport"),
    [
      [
        "deleteSoilTestReport",
        8,
        7,
        {
          expected_updated_at: "2026-11-12T08:00:00.000000Z",
          filter: "crop",
        },
      ],
    ],
  );
  // The timeline applies the activity change; its soil report card updates.
  assert.equal(h.saved.length, 1);
  assert.deepEqual(clone(h.saved[0].activity), {
    id: 8,
    soil_report_summary: { basis: "test" },
  });
  assert.deepEqual(h.toasts, [["success", "Soil test report deleted."]]);
  // Page 1 of the same list from the response; nothing is fetched again.
  assert.deepEqual(
    h.calls.filter(([name]) => name === "getSoilTestHistory").length,
    1,
  );
  assert.equal(hook.history.filter, "crop");
  assert.equal(hook.history.page, 1);
  assert.equal(hook.history.total, 1);
  assert.deepEqual(clone(hook.history.items.map((row) => row.id)), [5]);
  // The next report is Shown now, as the response says.
  assert.equal(hook.history.items[0].is_displayed, true);
  assert.equal(hook.data.displayed_report.id, 5);
});

test("a response with more reports than page 1 keeps Load more", async () => {
  const h = await withHistory({
    getSoilTestHistory: [pageOf([item({ id: 7 })], 30)],
    deleteSoilTestReport: [
      {
        success: true,
        message: "Deleted",
        data: deletedData([item({ id: 6 }), item({ id: 5 })], 29),
      },
    ],
  });
  const hook = h.render();
  await hook.deleteReport(hook.history.items[0]);
  const after = h.render().history;
  assert.equal(after.items.length < after.total, true);
  const dialog = fs.readFileSync(
    timeline + "SoilTestSmartActionDialog.tsx",
    "utf8",
  );
  assert.match(
    dialog,
    /hasMore=\{soil\.history\.items\.length < soil\.history\.total\}/,
  );
});

test("deleting the last report leaves the empty list and a payload with no report", async () => {
  // The API's activity with no report left: no soil_report_summary.
  const noReport = JSON.parse(
    fs.readFileSync(
      "docs/soil-report/v5/examples/timeline_activity_none.json",
      "utf8",
    ),
  );
  const h = await withHistory({
    getSoilTestHistory: [pageOf([item({ id: 7, is_displayed: true })])],
    deleteSoilTestReport: [
      {
        success: true,
        message: "Deleted",
        data: deletedData(
          [],
          0,
          payload({
            has_reports: false,
            history_available: false,
            displayed_report: null,
          }),
          noReport,
        ),
      },
    ],
  });
  let hook = h.render();
  await hook.deleteReport(hook.history.items[0]);
  hook = h.render();
  assert.deepEqual(clone(hook.history.items), []);
  assert.equal(hook.history.total, 0);
  assert.equal(hook.history.loading, false);
  assert.equal(hook.history.error, "");
  assert.equal(hook.data.has_reports, false);
  assert.equal(hook.data.displayed_report, null);
  // The timeline gets that activity as it is, so its soil report card goes.
  assert.equal(h.saved.length, 1);
  assert.equal("soil_report_summary" in h.saved[0].activity, false);
  assert.equal(h.saved[0].activity.id, noReport.id);
});

test("a loaded full report of the deleted report is cleared; another one stays", async () => {
  const detail = { ...item({ id: 7 }), results: [] };
  const h = await withHistory({
    getSoilTestHistory: [pageOf([item({ id: 7 }), item({ id: 5 })])],
    getSoilTestReport: [{ success: true, data: detail }],
    deleteSoilTestReport: [
      {
        success: true,
        message: "Deleted",
        data: deletedData([item({ id: 7 })], 1),
      },
      {
        success: true,
        message: "Deleted",
        data: deletedData([], 0),
      },
    ],
  });
  let hook = h.render();
  await hook.openReport(7);
  hook = h.render();
  await hook.deleteReport(item({ id: 5 }));
  assert.equal(h.render().report.id, 7);
  await h.render().deleteReport(item({ id: 7 }));
  assert.equal(h.render().report, null);
});

for (const [reason, message] of [
  ["other_crop", "Delete it from that crop's timeline."],
  [
    "historical_crop",
    "This report belongs to a completed or cancelled crop, so it cannot be deleted.",
  ],
  [
    "read_only",
    "This crop is no longer active, so its soil test reports cannot be deleted.",
  ],
]) {
  test(`409 ${reason}: the API's message as an error toast, the row stays and the list reloads`, async () => {
    const row = item({ id: 7 });
    const h = await withHistory(
      {
        getSoilTestHistory: [
          pageOf([row]),
          pageOf([blocked(7, reason, message)]),
        ],
        deleteSoilTestReport: [conflict(reason, message)],
      },
      "farm",
    );
    let hook = h.render();
    assert.equal(await hook.deleteReport(row), false);
    await settle();
    hook = h.render();
    assert.deepEqual(h.toasts, [["error", message]]);
    assert.equal(h.saved.length, 0);
    assert.equal(hook.problem, null);
    assert.deepEqual(
      h.calls
        .filter(([name]) => name === "getSoilTestHistory")
        .map((call) => call.slice(2)),
      [
        ["farm", 1],
        ["farm", 1],
      ],
    );
    assert.deepEqual(clone(hook.history.items.map((r) => r.id)), [7]);
    assert.equal(hook.history.items[0].can_delete, false);
  });
}

test("404: the not-found message as an error toast, then the list reloads", async () => {
  const h = await withHistory({
    getSoilTestHistory: [
      pageOf([item({ id: 7 }), item({ id: 5 })]),
      pageOf([item({ id: 5 })]),
    ],
    deleteSoilTestReport: [
      {
        success: false,
        message: "The requested resource was not found.",
        errors: { report: ["not_found"] },
      },
    ],
  });
  let hook = h.render();
  assert.equal(await hook.deleteReport(hook.history.items[0]), false);
  await settle();
  hook = h.render();
  assert.deepEqual(h.toasts, [
    ["error", "The requested resource was not found."],
  ]);
  assert.equal(h.saved.length, 0);
  assert.deepEqual(clone(hook.history.items.map((r) => r.id)), [5]);
});

for (const reason of ["stale_revision", "extraction_busy"]) {
  test(`409 ${reason}: the footer notice with Reload; no toast, nothing reloaded yet`, async () => {
    const h = await withHistory({
      getSoilTestHistory: [pageOf([item({ id: 7 })])],
      deleteSoilTestReport: [conflict(reason, `Conflict: ${reason}`)],
    });
    let hook = h.render();
    assert.equal(await hook.deleteReport(hook.history.items[0]), false);
    hook = h.render();
    assert.deepEqual(clone(hook.problem), {
      message: `Conflict: ${reason}`,
      reload: true,
    });
    assert.deepEqual(h.toasts, []);
    assert.equal(h.saved.length, 0);
    assert.equal(
      h.calls.filter(([name]) => name === "getSoilTestHistory").length,
      1,
    );
    assert.deepEqual(clone(hook.history.items.map((r) => r.id)), [7]);
  });
}

test("a network error shows the error in both languages and changes nothing", async () => {
  const h = await withHistory({
    getSoilTestHistory: [pageOf([item({ id: 7 })])],
    deleteSoilTestReport: [new Error("offline")],
  });
  let hook = h.render();
  const before = clone(hook.history);
  assert.equal(await hook.deleteReport(hook.history.items[0]), false);
  hook = h.render();
  assert.equal(hook.deleting, false);
  assert.deepEqual(h.toasts, [["error", "deleteFailed deleteFailedOther"]]);
  assert.deepEqual(clone(hook.history), before);
  assert.equal(h.saved.length, 0);
  assert.equal(hook.problem, null);
  assert.equal(hook.data.displayed_report.id, 7);
});

// ---------------------------------------------------------------- dialog

function soilTestDialog(historyItems) {
  const runtime = hooks();
  const calls = [];
  const soil = {
    data: payload(),
    parameters: [],
    report: null,
    history: {
      filter: "all",
      items: historyItems,
      page: 1,
      total: historyItems.length,
      loading: false,
      error: "",
    },
    saving: false,
    reading: false,
    deleting: false,
    problem: null,
    loadError: "",
    reportError: "",
    clearProblem() {},
    retry() {},
    reload: () => calls.push(["reload"]),
    async loadHistory(filter) {
      calls.push(["loadHistory", filter]);
    },
    async openReport(id) {
      calls.push(["openReport", id]);
      soil.report = { ...item({ id }), results: [], can_edit_results: true };
      return soil.report;
    },
    async deleteReport(row) {
      calls.push(["deleteReport", row.id]);
      return soil.nextDelete ?? true;
    },
  };
  const form = load(shared + "soilTestForm.ts");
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
        "SoilTestDeleteButton",
        "SoilTestDeleteConfirm",
        "SoilTestEntryOptions",
        "SoilTestHistory",
        "SoilTestNoReport",
        "SoilTestReadAlert",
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
    "@/components/common/LogoScanLoader": {
      __esModule: true,
      default: "Loader",
    },
    "./useSoilTest": { useSoilTest: () => soil },
    "./useSoilTestForms": {
      useResultsForm,
      useUploadForm: () => ({
        items: [],
        pending: 0,
        reportId: null,
        details: { testDate: "", laboratory: "" },
        reset() {},
      }),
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
    /** Summary → Soil Test History. */
    openHistory() {
      const tree = render();
      nodes(tree.props.footer)
        .find((node) => node.props?.label === "reportHistory")
        .props.onClick();
      return render();
    },
  };
}

test("from the history, Delete opens the confirmation; Cancel deletes nothing", () => {
  const rows = [item({ id: 7 }), blocked(5, "other_crop", "Elsewhere")];
  const d = soilTestDialog(rows);
  let tree = d.openHistory();
  assert.equal(tree.props.title, "titles.history");
  const [history] = find(tree, "SoilTestHistory");
  history.props.onDelete(rows[0]);
  tree = d.render();
  const [confirm] = find(tree, "SoilTestDeleteConfirm");
  assert.equal(confirm.props.report, rows[0]);
  assert.equal(confirm.props.busy, false);
  confirm.props.onClose();
  tree = d.render();
  assert.equal(find(tree, "SoilTestDeleteConfirm").length, 0);
  assert.ok(!d.calls.some(([name]) => name === "deleteReport"));
});

test("confirming deletes through the hook and closes the confirmation; the shell is busy while deleting", async () => {
  const rows = [item({ id: 7 })];
  const d = soilTestDialog(rows);
  d.openHistory();
  find(d.render(), "SoilTestHistory")[0].props.onDelete(rows[0]);
  d.soil.deleting = true;
  let tree = d.render();
  assert.equal(tree.props.busy, true);
  assert.equal(find(tree, "SoilTestDeleteConfirm")[0].props.busy, true);
  d.soil.deleting = false;
  find(tree, "SoilTestDeleteConfirm")[0].props.onConfirm();
  await settle();
  tree = d.render();
  assert.deepEqual(
    d.calls.filter(([name]) => name === "deleteReport"),
    [["deleteReport", 7]],
  );
  assert.equal(find(tree, "SoilTestDeleteConfirm").length, 0);
  assert.equal(tree.props.title, "titles.history");
});

test("report details show Delete only when its history item can be deleted, and a delete returns to the history", async () => {
  const rows = [item({ id: 7 }), blocked(5, "other_crop", "Elsewhere")];
  const d = soilTestDialog(rows);
  d.openHistory();
  // A report this crop cannot delete: no Delete on its details.
  find(d.render(), "SoilTestHistory")[0].props.onOpen(rows[1]);
  await settle();
  let tree = d.render();
  assert.equal(tree.props.title, "titles.details");
  assert.equal(find(tree.props.footer, "SoilTestDeleteButton").length, 0);
  nodes(tree.props.footer)
    .find((node) => node.type === "button" && textOf(node).includes("back"))
    .props.onClick();

  // A report it can delete.
  find(d.render(), "SoilTestHistory")[0].props.onOpen(rows[0]);
  await settle();
  tree = d.render();
  const [button] = find(tree.props.footer, "SoilTestDeleteButton");
  button.props.onClick();
  tree = d.render();
  find(tree, "SoilTestDeleteConfirm")[0].props.onConfirm();
  await settle();
  tree = d.render();
  assert.equal(tree.props.title, "titles.history");
  assert.equal(find(tree, "SoilTestDeleteConfirm").length, 0);
});

test("a delete that fails on the details screen keeps the farmer there", async () => {
  const rows = [item({ id: 7 })];
  const d = soilTestDialog(rows);
  d.soil.nextDelete = false;
  d.openHistory();
  find(d.render(), "SoilTestHistory")[0].props.onOpen(rows[0]);
  await settle();
  find(d.render().props.footer, "SoilTestDeleteButton")[0].props.onClick();
  find(d.render(), "SoilTestDeleteConfirm")[0].props.onConfirm();
  await settle();
  const tree = d.render();
  assert.equal(tree.props.title, "titles.details");
  assert.equal(find(tree, "SoilTestDeleteConfirm").length, 0);
});

test("a stale or busy report shows the footer notice with Reload beside the buttons", () => {
  const d = soilTestDialog([item({ id: 7 })]);
  d.openHistory();
  d.soil.problem = { message: "This report changed.", reload: true };
  const tree = d.render();
  const notice = find(tree.props.footer, "CropNotice")[0];
  assert.match(textOf(notice), /This report changed\./);
  assert.match(textOf(notice), /reload/);
});

// ---------------------------------------------------------------- server

class ApiError extends Error {
  constructor(message, status = 500, errors = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

function actionsWith(apiRequest) {
  const api = load("src/lib/apis/account/farm-crop-timeline.ts", {
    "server-only": {},
    "@/lib/api/request": { apiRequest },
  });
  return load("src/actions/account/farm-crop-timeline.ts", {
    "next-intl/server": { getTranslations: async () => (key) => key },
    "@/lib/api/ApiError": { ApiError },
    "@/lib/soilAssessment": {},
    "next/cache": {},
    "@/lib/userAuth/dal": { requireUser: async () => {} },
    "@/lib/api/handleActionError": {
      handleActionError: async (error, fallback) => ({
        success: false,
        message: error.status === 404 ? "Not found" : error.message || fallback,
        ...(error.errors && Object.keys(error.errors).length
          ? { errors: error.errors }
          : {}),
      }),
    },
    "@/lib/apis/account/farm-crop-timeline": api,
  });
}

test("the action sends DELETE with the version and the filter in the query, never a body", async () => {
  const requests = [];
  let failure = null;
  const actions = actionsWith(async (path, options) => {
    requests.push([path, clone(options)]);
    if (failure) throw failure;
    return { status: true, data: { deleted: true }, message: "Deleted" };
  });
  const input = {
    expected_updated_at: "2026-11-12T08:00:00.000000Z",
    filter: "farm",
  };
  assert.deepEqual(clone(await actions.deleteSoilTestReport(8, 7, input)), {
    success: true,
    data: { deleted: true },
    message: "Deleted",
  });
  assert.deepEqual(requests, [
    [
      "/account/crop-activities/8/smart-actions/soil-test/reports/7",
      { audience: "web", method: "DELETE", params: input },
    ],
  ]);
  assert.equal("data" in requests[0][1], false);

  // A 404 is marked so the dialog reloads the list.
  failure = new ApiError("Missing", 404);
  assert.deepEqual(clone(await actions.deleteSoilTestReport(8, 7, input)), {
    success: false,
    message: "Not found",
    errors: { report: ["not_found"] },
  });
  // A 409 keeps its reason.
  failure = new ApiError("Delete it from that crop's timeline.", 409, {
    reload: ["other_crop"],
  });
  assert.deepEqual(clone(await actions.deleteSoilTestReport(8, 7, input)), {
    success: false,
    message: "Delete it from that crop's timeline.",
    errors: { reload: ["other_crop"] },
  });

  // Bad input never reaches the API.
  requests.length = 0;
  failure = null;
  for (const [activityId, reportId, bad] of [
    [8, 0, input],
    [0, 7, input],
    [8, 7, { ...input, expected_updated_at: "" }],
    [8, 7, { ...input, expected_updated_at: "x".repeat(65) }],
    [8, 7, { ...input, filter: "old" }],
  ]) {
    const result = await actions.deleteSoilTestReport(
      activityId,
      reportId,
      bad,
    );
    assert.equal(result.success, false);
  }
  assert.deepEqual(requests, []);
});

// ---------------------------------------------------------------- messages

test("the delete messages exist in English and Hindi as pairs, with the other language beside", () => {
  const read = (file) =>
    JSON.parse(fs.readFileSync(file, "utf8")).farmerCropTimeline.smartActions
      .soilTest;
  const en = read("src/messages/en.json");
  const hi = read("src/messages/hi.json");
  assert.equal(en.delete, "Delete");
  assert.equal(en.deleteOther, "हटाएँ");
  assert.equal(en.deleteTitle, "Delete this report?");
  assert.equal(en.deleteTitleOther, "यह रिपोर्ट हटाएँ?");
  assert.equal(
    en.deleteText,
    "The report, its files and all its values will be removed permanently. This cannot be undone.",
  );
  assert.equal(
    en.deleteTextOther,
    "रिपोर्ट, उसकी फ़ाइलें और सभी मान हमेशा के लिए हट जाएँगे। यह वापस नहीं होगा।",
  );
  for (const key of ["delete", "deleteTitle", "deleteText", "deleteFailed"]) {
    assert.equal(hi[key], en[`${key}Other`], key);
    assert.equal(hi[`${key}Other`], en[key], key);
  }
  assert.ok(en.deleting && hi.deleting);
  assert.notEqual(en.deleting, hi.deleting);
  // The action's fallback for a failed delete is a message key.
  const actions = fs.readFileSync(
    "src/actions/account/farm-crop-timeline.ts",
    "utf8",
  );
  assert.match(actions, /"smartActions\.soilTest\.deleteFailed"/);
});
