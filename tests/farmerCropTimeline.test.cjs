const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const base = "src/app/[locale]/(account)/account/(protected)/";
const timelineDir = base + "crop-timeline/";
const feature = timelineDir + "_components/";
const tick = () => new Promise((resolve) => setImmediate(resolve));
const clone = (value) => JSON.parse(JSON.stringify(value));
function load(file, deps = {}, globals = {}, expose = []) {
  const mod = { exports: {} };
  const code = ts.transpileModule(
    fs.readFileSync(file, "utf8") +
      expose.map((name) => `\nexport { ${name} };`).join(""),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  ).outputText;
  vm.runInNewContext(code, {
    module: mod,
    exports: mod.exports,
    Promise,
    setTimeout,
    clearTimeout,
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
    useCallback(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps)) slots[i] = { fn, deps };
      return slots[i].fn;
    },
    useMemo(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps))
        slots[i] = { value: fn(), deps };
      return slots[i].value;
    },
  };
  return {
    react,
    render(fn, props) {
      cursor = 0;
      const tree = fn(props);
      const current = queue;
      queue = [];
      current.forEach((fn) => fn());
      return tree;
    },
    cleanup() {
      slots.forEach((slot) => slot?.cleanup?.());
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
// next-intl returns a stable translator, so the stub does too.
const translator = (key, params) =>
  params ? `${key}:${JSON.stringify(params)}` : key;
const translate = () => translator;

function activity(id, overrides = {}) {
  return {
    id,
    section_key: "growth_stage:5",
    title: `Activity ${id}`,
    other_title: `गतिविधि ${id}`,
    description: null,
    instructions: "Do it",
    category: { id: 2, name: "Irrigation", icon: "DropletsIcon", tone: "blue" },
    type: "task",
    type_label: "Task",
    priority: "medium",
    priority_label: "Medium priority",
    schedule_type: "after_sowing",
    schedule_label: "After Sowing",
    when_label: "20–45 days after sowing · 21 Nov – 16 Dec 2026 · 22 days left",
    when_tone: "due",
    time_state: "due",
    start_date: "2026-11-21",
    start_date_label: "21 Nov 2026",
    end_date: "2026-12-16",
    end_date_label: "16 Dec 2026",
    month_key: "2026-11",
    month_label: "November 2026",
    planned_start_date: "2026-11-21",
    planned_end_date: "2026-12-16",
    planned_range_label: "21 Nov – 16 Dec 2026",
    is_rescheduled: false,
    last_tile: { key: "time_left", label: "Time left", value: "22 days" },
    status: "pending",
    status_label: "Pending",
    status_line: "Status: Pending",
    started_at_label: null,
    completed_at_label: null,
    flags: {
      allow_status_update: true,
      allow_notes: true,
      allow_expenses: false,
      allow_labour: false,
      allow_attachments: false,
      allow_rescheduling: false,
    },
    records: { notes: 0, expenses: 0, labour: 0, photos: 0 },
    records_total: 0,
    record_types_remaining: 1,
    notes: [],
    expenses: [],
    labours: [],
    photos: [],
    smart_actions: [],
    tools_remaining: 0,
    ...overrides,
  };
}
function timeline(overrides = {}) {
  return {
    id: 41,
    status: "active",
    generated: true,
    can_generate: false,
    editable: true,
    crop: {
      name: "Wheat",
      other_name: "गेहूँ",
      image: null,
      variety: "DBW 370",
      season: "Rabi",
      farm: "Mall 9 Bigha",
      state_id: 12,
      area_label: "1.361 Acre",
      location: "Jaipur",
      sowing_date: "2026-11-01",
      sowing_date_label: "1 Nov 2026",
      expected_harvest_label: "9 Feb – 1 Mar 2027",
      days: { label: "Days after sowing", value: "Day 23" },
    },
    alert: { show: false },
    stats: {
      growth_stages: 1,
      activities: 3,
      due_now: 1,
      late: 1,
      completed: 0,
      total_tasks: 3,
    },
    current_stage_id: 5,
    sections: [
      {
        key: "before_sowing:7",
        type: "before_sowing",
        title: "Before Sowing",
        other_title: "बुवाई से पहले",
        stage: null,
        marker: { icon: "ShovelIcon", icons: [], more: 0 },
        activity_count: 1,
        done_count: 0,
        total_count: 1,
        activities: [
          activity(7, {
            section_key: "before_sowing:7",
            time_state: "late",
            when_tone: "late",
            start_date: "2026-10-22",
          }),
        ],
      },
      {
        key: "growth_stage:5",
        type: "growth_stage",
        title: "Tillering",
        other_title: "कल्ले निकलना",
        stage: {
          id: 5,
          sequence: 3,
          sequence_label: "Growth stage 03",
          range_label: "20–45 days after sowing",
          state: "current",
        },
        marker: { icon: "DropletsIcon", icons: [], more: 0 },
        activity_count: 2,
        done_count: 0,
        total_count: 2,
        activities: [
          activity(8),
          activity(9, {
            status: "in_progress",
            status_label: "In progress",
            start_date: "2026-11-25",
          }),
        ],
      },
    ],
    ...overrides,
  };
}

function timelineHarness(data, actionResponses = {}, globals = {}) {
  const runtime = hooks();
  const calls = [];
  const notices = [];
  const workspace = [];
  const cursorTargets = [];
  const actions = Object.fromEntries(
    [
      "addActivityNote",
      "addFarmCropLabour",
      "addFarmCropPhotos",
      "deleteFarmCropLabour",
      "deleteFarmCropPhoto",
      "deleteActivityNote",
      "generateCropTimeline",
      "getCropTimeline",
      "markTimelineAlertSeen",
      "rescheduleActivity",
      "updateActivityStatus",
    ].map((name) => [
      name,
      async (...args) => {
        calls.push([name, ...args]);
        return actionResponses[name]
          ? actionResponses[name](...args)
          : { success: true, message: "" };
      },
    ]),
  );
  const deps = {
    react: runtime.react,
    "next-intl": { useTranslations: translate, useLocale: () => "en" },
    "react-hot-toast": {
      success: (message) => notices.push(["success", message]),
      error: (message) => notices.push(["error", message]),
    },
    "@/actions/account/farm-crop-timeline": actions,
    "../../_components/AccountFarmContext": {
      useAccountFarms: () => ({
        crops: {
          open: (options) => workspace.push(["open", options]),
          refresh: () => workspace.push(["refresh"]),
        },
      }),
    },
    "../../crops/_components/CropConfirmDialog": "CropConfirmDialog",
    "../../crops/_components/CropWizardDialog": "CropWizardDialog",
    "../../crops/_components/CropUi": {
      cropButton: "button",
      formatCropDate: (date) => date,
    },
    "./TimelineActions": { TimelineActionsContext: { Provider: "Provider" } },
    "./TimelineToolbar": { __esModule: true, default: "TimelineToolbar" },
    "./TimelineRail": { __esModule: true, default: "TimelineRail" },
    "./useScrollbarCursor": (element) => cursorTargets.push(element),
    // The page's scrolling parent is given by the test as `node.scrollParent`.
    "./timelineScroll": {
      scrollBehavior: () => "smooth",
      scrollParent: (node) => node.scrollParent,
    },
  };
  for (const name of [
    "TimelineHeader",
    "TimelineReadyAlert",
    "TimelineSummary",
    "TimelineCalendarList",
    "TimelineEmptyState",
    "AddNoteDialog",
    "AddExpenseDialog",
    "RescheduleDialog",
    "UnderProgressDialog",
    "TimelineScrollButtons",
  ])
    deps[`./${name}`] = name;
  deps["@/components/common/LogoScanLoader"] = "LogoScanLoader";
  deps["./activity-configuration/AddExpenseDialog"] = "AddExpenseDialog";
  deps["./activity-configuration/AddLabourDialog"] = "AddLabourDialog";
  deps["./activity-configuration/AddPhotoDialog"] = "AddPhotoDialog";
  deps["./smart-actions/SmartActionDialog"] = "SmartActionDialog";
  deps["./smart-actions/smartActionDialogs"] = {
    SOIL_REPORT_KEY: "soil_report",
  };
  const Component = load(feature + "CropTimeline.tsx", deps, {
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    document: { getElementById: () => null },
    ...globals,
  }).default;
  const props = { timeline: data, variant: "dialog", onClose: () => {} };
  return {
    calls,
    notices,
    workspace,
    cursorTargets,
    runtime,
    render: (extra = {}) => runtime.render(Component, { ...props, ...extra }),
  };
}
const find = (tree, type) => nodes(tree).find((node) => node.type === type);

test("crop expenses retain the backend total while deduplicating and filtering activity expenses", () => {
  const cards = hooks();
  const dialog = hooks();
  const icons = new Proxy({}, { get: (_, name) => name });
  const translations = {
    useLocale: () => "en",
    useTranslations: (namespace) =>
      require("next-intl").createTranslator({
        locale: "en",
        messages: require("../src/messages/en.json"),
        namespace,
      }),
  };
  const shared = { "next-intl": translations, "@/icons": icons };
  const formatting = load(
    feature + "activity-configuration/ActivityExpenses.tsx",
    {
      ...shared,
      react: cards.react,
      "./ExpenseCategoryIcon": "ExpenseCategoryIcon",
    },
    { URL },
  );
  const Overview = load(feature + "TimelineCropFinancialOverview.tsx", {
    ...shared,
    react: cards.react,
    "./activity-configuration/ActivityExpenses": formatting,
    "./TimelineCropExpensesDialog": "CropExpensesDialog",
  }).default;
  const Expenses = load(feature + "TimelineCropExpensesDialog.tsx", {
    ...shared,
    react: dialog.react,
    "./activity-configuration/ActivityExpenses": formatting,
    "./activity-configuration/ExpenseCategoryIcon": "ExpenseCategoryIcon",
    "../../crops/_components/CropUi": {
      cropControl: "input",
      formatCropDate: (date) => date,
    },
    "./TimelineDialogShell": "TimelineDialogShell",
  }).default;
  const seed = {
    id: 11,
    amount: "0.10",
    expense_date: "2026-12-11",
    notes: "Winter wheat",
    category: {
      key: "seeds",
      label: "Seeds",
      color: "#123456",
      icon: "sprout",
    },
    attachments: [
      {
        id: 9,
        image:
          "https://example.test/api/account/farm-crop-expenses/11/attachments/9",
      },
    ],
  };
  const labour = {
    id: 12,
    amount: "0.20",
    expense_date: "2026-12-12",
    notes: "Harvest crew",
    category: {
      key: "labour",
      label: "Labour",
      color: "#654321",
      icon: "users",
    },
    attachments: [],
  };
  const crop = { name: "Wheat", variety: "Local" };
  const sections = [
    { activities: [{ title: "Sowing", expenses: [seed] }] },
    { activities: [{ title: "Harvesting", expenses: [labour, seed] }] },
  ];
  const renderCards = (totalExpenses, currentSections = sections) =>
    cards.render(Overview, { crop, sections: currentSections, totalExpenses });
  const hasText = (tree, value) =>
    nodes(tree).some((node) => node.props?.children === value);
  assert.ok(hasText(renderCards("0.00", []), "₹0.00"));
  assert.ok(hasText(renderCards(undefined), "Not available yet"));
  const overview = renderCards("4.00");
  assert.ok(hasText(overview, "₹4.00"));
  find(overview, "button").props.onClick();
  const props = find(renderCards("4.00"), "CropExpensesDialog").props;
  assert.deepEqual(
    Array.from(props.records, ({ expense }) => expense.id),
    [11, 12],
  );
  const tree = dialog.render(Expenses, props);
  assert.ok(
    hasText(
      tree,
      "The activity expenses shown total ₹0.30. Some crop expenses may be outside the timeline.",
    ),
  );
  assert.equal(
    find(tree, "a").props.href,
    "/account/farm-crop-expenses/11/attachments/9",
  );
  assert.deepEqual(
    nodes(tree)
      .filter((node) => node.type === "li")
      .map((node) => node.key),
    ["labour", "seeds", "12", "11"],
  );
  find(tree, "input").props.onChange({ target: { value: "Sowing" } });
  const filtered = dialog.render(Expenses, props);
  assert.ok(hasText(filtered, "1 matching expense · Filtered Total ₹0.10"));
  assert.ok(hasText(filtered, "₹4.00"));
  find(tree, "select").props.onChange({ target: { value: "labour" } });
  assert.ok(
    hasText(dialog.render(Expenses, props), "No expenses match your filters."),
  );
  const refreshed = find(renderCards("8.00", []), "CropExpensesDialog").props;
  assert.equal(refreshed.totalPaise, 800);
  assert.equal(refreshed.records.length, 0);
});

function photoRecord(id, overrides = {}) {
  return {
    id,
    farm_crop_cycle_id: 41,
    activity_id: 8,
    image: `https://backend.example/api/account/farm-crop-photos/${id}/image`,
    photo_date: `2026-12-${String(13 - id).padStart(2, "0")}`,
    notes: `Photo notes ${id}`,
    ...overrides,
  };
}

function photoGalleryHarness(photos, locale = "en") {
  const runtime = hooks();
  const requests = [];
  const { createTranslator } = require("next-intl");
  const messages = require(`../src/messages/${locale}.json`);
  const translate = (namespace) =>
    createTranslator({ locale, messages, namespace });
  const loaded = load(
    feature + "activity-configuration/ActivityPhotos.tsx",
    {
      react: runtime.react,
      "next-intl": { useLocale: () => locale, useTranslations: translate },
      "@/components/common/ImagePreview": "ImagePreview",
      "@/components/common/Tooltip": "Tooltip",
      "@/icons": new Proxy({}, { get: (_, icon) => icon }),
      "../../../crops/_components/CropUi": {
        cropButton: "button",
        formatCropDate: (date) => date,
      },
      "../TimelineDialogShell": "TimelineDialogShell",
    },
    {},
    ["PhotoImage"],
  );
  return {
    runtime,
    requests,
    ImageComponent: loaded.PhotoImage,
    render: (extra = {}) =>
      runtime.render(loaded.default, {
        photos,
        status: "completed",
        disabled: false,
        onDelete: (photo, done) => requests.push({ photo, done }),
        ...extra,
      }),
  };
}
const photoImages = (tree) =>
  nodes(tree).filter(
    (node) =>
      typeof node.type === "function" && node.type.name === "PhotoImage",
  );
const viewer = (tree) => find(tree, "TimelineDialogShell");

test("photos mount no images while collapsed, show five first, and reveal all from the supplied metadata", () => {
  assert.equal(photoGalleryHarness([]).render(), null);
  const records = Array.from({ length: 7 }, (_, index) =>
    photoRecord(index + 1),
  );
  const h = photoGalleryHarness(records);
  let tree = h.render();
  assert.equal(photoImages(tree).length, 0);
  assert.equal(find(tree, "button").props["aria-expanded"], false);
  assert.ok(nodes(tree).some((node) => node.props?.children === "2026-12-12"));
  find(tree, "button").props.onClick();
  tree = h.render();
  assert.deepEqual(
    photoImages(tree).map((node) => node.props.photo.id),
    [1, 2, 3, 4, 5],
  );
  nodes(tree)
    .find((node) => node.props?.children === "View All Photos (7)")
    .props.onClick();
  tree = h.render();
  assert.equal(photoImages(tree).length, 7);
  nodes(tree)
    .find((node) => node.props?.children === "Show Less")
    .props.onClick();
  assert.equal(photoImages(h.render()).length, 5);
  find(h.render(), "button").props.onClick();
  assert.equal(photoImages(h.render()).length, 0);
});

test("photo viewer selects stable IDs, navigates beyond five by keyboard, and follows changed record positions", () => {
  const records = Array.from({ length: 7 }, (_, index) =>
    photoRecord(index + 1),
  );
  const h = photoGalleryHarness(records);
  find(h.render(), "button").props.onClick();
  photoImages(h.render())[4].props.onOpen();
  let tree = h.render();
  assert.equal(viewer(tree).props.subtitle, "5 / 7");
  const keyboard = nodes(tree).find((node) => node.props?.onKeyDown).props
    .onKeyDown;
  keyboard({ key: "ArrowRight", preventDefault() {}, stopPropagation() {} });
  tree = h.render();
  assert.equal(viewer(tree).props.subtitle, "6 / 7");
  assert.ok(
    nodes(tree).some((node) => node.props?.children === "Photo notes 6"),
  );
  tree = h.render({ photos: records.slice(1) });
  assert.equal(viewer(tree).props.subtitle, "5 / 6");
  const next = nodes(viewer(tree).props.footer).find(
    (node) => node.type === "button" && node.props.children?.includes?.("Next"),
  );
  next.props.onClick();
  tree = h.render({ photos: records.slice(1) });
  assert.equal(viewer(tree).props.subtitle, "6 / 6");
  assert.equal(
    nodes(viewer(tree).props.footer).filter((node) => node.type === "button")[1]
      .props.disabled,
    true,
  );
  viewer(tree).props.onClose();
  assert.equal(viewer(h.render()), undefined);
});

test("failed photo deletion keeps its viewer; successful deletion callback closes only the selected viewer", () => {
  const records = [photoRecord(1), photoRecord(2)];
  const h = photoGalleryHarness(records);
  find(h.render(), "button").props.onClick();
  photoImages(h.render())[0].props.onOpen();
  let tree = h.render();
  nodes(viewer(tree))
    .find(
      (node) =>
        node.type === "button" &&
        node.props["aria-label"]?.startsWith("Delete photo"),
    )
    .props.onClick();
  assert.equal(h.requests[0].photo.id, 1);
  assert.ok(viewer(h.render()));
  h.requests[0].done();
  assert.equal(viewer(h.render()), undefined);
  photoImages(h.render())[0].props.onOpen();
  tree = h.render();
  assert.equal(viewer(h.render({ photos: [records[1]] })), undefined);
});

test("photo image rendering uses the authorized local URL, a loading placeholder and recoverable retry", () => {
  const h = photoGalleryHarness([photoRecord(1)]);
  const imageNode = {
    type: h.ImageComponent,
    props: { photo: photoRecord(1) },
  };
  const runtime = h.runtime;
  let tree = runtime.render(imageNode.type, imageNode.props);
  assert.equal(
    find(tree, "ImagePreview").props.src,
    "/account/farm-crop-photos/1/image",
  );
  assert.ok(nodes(tree).some((node) => node.props?.role === "status"));
  find(tree, "ImagePreview").props.onLoad();
  tree = runtime.render(imageNode.type, imageNode.props);
  assert.equal(
    nodes(tree).some((node) => node.props?.role === "status"),
    false,
  );
  find(tree, "ImagePreview").props.onError();
  tree = runtime.render(imageNode.type, imageNode.props);
  assert.equal(find(tree, "ImagePreview"), undefined);
  nodes(tree)
    .find((node) => node.type === "button" && node.props.children === "Retry")
    .props.onClick();
  tree = runtime.render(imageNode.type, imageNode.props);
  assert.equal(
    find(tree, "ImagePreview").props.src,
    "/account/farm-crop-photos/1/image?retry=1",
  );
});

test("photo deletion confirms, prevents duplicate requests, closes the viewer on success even if refresh fails", async () => {
  let finish;
  let closed = 0;
  const response = new Promise((resolve) => {
    finish = resolve;
  });
  const h = timelineHarness(timeline(), {
    deleteFarmCropPhoto: () => response,
    getCropTimeline: async () => ({ success: false, message: "Reload failed" }),
  });
  find(h.render(), "Provider").props.value.askDeletePhoto(
    activity(8),
    photoRecord(1),
    () => {
      closed++;
    },
  );
  let dialog = find(h.render(), "CropConfirmDialog");
  assert.equal(h.calls.length, 0);
  assert.ok(dialog.props.description.includes("2026-12-12"));
  dialog.props.onClose();
  assert.equal(h.calls.length, 0);
  assert.equal(closed, 0);
  find(h.render(), "Provider").props.value.askDeletePhoto(
    activity(8),
    photoRecord(1),
    () => {
      closed++;
    },
  );
  dialog = find(h.render(), "CropConfirmDialog");
  dialog.props.onConfirm();
  dialog.props.onConfirm();
  assert.equal(find(h.render(), "CropConfirmDialog").props.busy, true);
  finish({ success: true, data: null, message: "Deleted photo" });
  await tick();
  assert.equal(closed, 1);
  assert.equal(find(h.render(), "CropConfirmDialog"), undefined);
  assert.deepEqual(
    h.calls.map(([name]) => name),
    ["deleteFarmCropPhoto", "getCropTimeline"],
  );
  assert.deepEqual(h.notices, [
    ["success", "Deleted photo"],
    ["error", "Reload failed"],
  ]);
});

test("photo delete failure preserves the viewer callback for a correction or retry", async () => {
  let closed = 0;
  const h = timelineHarness(timeline(), {
    deleteFarmCropPhoto: async () => ({ success: false, message: "Try again" }),
  });
  find(h.render(), "Provider").props.value.askDeletePhoto(
    activity(8),
    photoRecord(1),
    () => {
      closed++;
    },
  );
  find(h.render(), "CropConfirmDialog").props.onConfirm();
  await tick();
  assert.equal(closed, 0);
  assert.ok(find(h.render(), "CropConfirmDialog"));
  assert.equal(h.calls.length, 1);
  assert.deepEqual(h.notices, [["error", "Try again"]]);
});

test("photo-only records remain visible below labour when creation is disabled and backend counts drive the button", () => {
  const requested = [];
  const actions = {
    editable: false,
    busyId: null,
    isPanelOpen: () => true,
    askDeletePhoto: (...args) => requested.push(args),
  };
  const Component = load(feature + "ActivityRecords.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": new Proxy({}, { get: (_, icon) => icon }),
    "./TimelineActions": { useTimelineActions: () => actions },
    "./ActivityAccordion": { AccordionChip: "AccordionChip" },
    "./activity-configuration/ActivityNotes": "ActivityNotes",
    "./activity-configuration/ActivityExpenses": "ActivityExpenses",
    "./activity-configuration/ActivityLabours": "ActivityLabours",
    "./activity-configuration/ActivityPhotos": "ActivityPhotos",
  }).default;
  const record = photoRecord(1);
  const current = activity(8, {
    flags: Object.fromEntries(
      Object.keys(activity(8).flags).map((key) => [key, false]),
    ),
    photos: [record],
    records: { notes: 0, expenses: 0, labour: 0, photos: 3 },
    records_total: 3,
    record_types_remaining: 0,
  });
  let tree = Component({ activity: current });
  assert.ok(tree);
  assert.deepEqual(
    nodes(tree)
      .filter((node) =>
        ["ActivityLabours", "ActivityPhotos"].includes(node.type),
      )
      .map((node) => node.type),
    ["ActivityLabours", "ActivityPhotos"],
  );
  const photos = find(tree, "ActivityPhotos");
  assert.equal(photos.props.photos, current.photos);
  assert.equal(photos.props.disabled, false);
  const done = () => {};
  photos.props.onDelete(record, done);
  assert.deepEqual(requested, [[current, record, done]]);
  current.flags.allow_attachments = true;
  tree = Component({ activity: current });
  const add = nodes(tree).find(
    (node) =>
      node.type === "button" && node.props.children?.includes?.("addPhoto"),
  );
  assert.ok(add.props.className.includes("bg-success-50"));
  assert.ok(nodes(add).some((node) => node.props?.children?.[0] === 3));
});

test("successful photo deletion refreshes the photo array and authoritative activity record counts", async () => {
  const original = timeline();
  const records = [photoRecord(1), photoRecord(2)];
  Object.assign(original.sections[1].activities[0], {
    photos: records,
    records: { notes: 0, expenses: 0, labour: 0, photos: 2 },
    records_total: 2,
  });
  const refreshed = clone(original);
  Object.assign(refreshed.sections[1].activities[0], {
    photos: [records[1]],
    records: { notes: 0, expenses: 0, labour: 0, photos: 1 },
    records_total: 1,
    record_types_remaining: 0,
  });
  const h = timelineHarness(original, {
    deleteFarmCropPhoto: async () => ({
      success: true,
      data: null,
      message: "Deleted",
    }),
    getCropTimeline: async () => ({
      success: true,
      data: refreshed,
      message: "",
    }),
  });
  find(h.render(), "Provider").props.value.askDeletePhoto(
    original.sections[1].activities[0],
    records[0],
    () => {},
  );
  find(h.render(), "CropConfirmDialog").props.onConfirm();
  await tick();
  const updated = find(h.render(), "TimelineRail").props.sections[1]
    .activities[0];
  assert.deepEqual(updated.photos, [records[1]]);
  assert.equal(updated.records.photos, 1);
  assert.equal(updated.records_total, 1);
  assert.equal(updated.record_types_remaining, 0);
  assert.equal(updated.photos[0].photo_date, "2026-12-11");
});

function labourRecord(id, overrides = {}) {
  return {
    id,
    farm_crop_cycle_id: 41,
    activity_id: 8,
    labour_contact_id: 1,
    labour_contact: {
      id: 1,
      name: "Ramesh Kumar",
      mobile_number: "9876543210",
    },
    farm_crop_expense_id: 15,
    expense: { id: 15, amount: "5000.00", expense_category: "labour" },
    amount: "5000.00",
    work_date: "2026-12-10",
    payment_date: "2026-12-12",
    notes: "Harvesting completed",
    ...overrides,
  };
}

function labourListHarness(labours, locale = "en", extra = {}) {
  const runtime = hooks();
  const calls = [];
  const { createTranslator } = require("next-intl");
  const messages = require(`../src/messages/${locale}.json`);
  const translators = new Map();
  const intl = {
    useLocale: () => locale,
    useTranslations: (namespace) => {
      if (!translators.has(namespace))
        translators.set(
          namespace,
          createTranslator({ locale, messages, namespace }),
        );
      return translators.get(namespace);
    },
  };
  const icons = new Proxy({}, { get: (_, icon) => icon });
  const formatting = load(
    feature + "activity-configuration/ActivityExpenses.tsx",
    {
      react: runtime.react,
      "next-intl": intl,
      "@/icons": icons,
      "./ExpenseCategoryIcon": "ExpenseCategoryIcon",
    },
  );
  const cropUi = load(base + "crops/_components/CropUi.tsx", {
    react: runtime.react,
    "next-intl": intl,
    "next/image": "Image",
    "@/icons": icons,
  });
  const Component = load(
    feature + "activity-configuration/ActivityLabours.tsx",
    {
      react: runtime.react,
      "next-intl": intl,
      "@/icons": icons,
      "@/components/common/Tooltip": "Tooltip",
      "../../../crops/_components/CropUi": cropUi,
      "./ActivityExpenses": formatting,
    },
  ).default;
  return {
    calls,
    render: (props = {}) =>
      runtime.render(Component, {
        labours,
        status: "pending",
        disabled: false,
        onDelete: (record) => calls.push(record),
        ...extra,
        ...props,
      }),
  };
}

test("labour listing is absent when empty and starts collapsed with an exact decimal total", () => {
  assert.equal(labourListHarness([]).render(), null);
  const h = labourListHarness([
    labourRecord(2, { amount: "0.10" }),
    labourRecord(1, { amount: "0.20" }),
  ]);
  let tree = h.render();
  assert.equal(find(tree, "button").props["aria-expanded"], false);
  assert.equal(find(tree, "ul"), undefined);
  assert.equal(find(tree, "strong").props.children, "₹0.30");
  assert.ok(
    nodes(tree).some((node) => node.props?.children === "2 labour records"),
  );
  find(tree, "button").props.onClick();
  tree = h.render();
  assert.deepEqual(
    nodes(tree)
      .filter((node) => node.type === "li")
      .map((node) => node.key),
    ["2", "1"],
  );
  find(tree, "button").props.onClick();
  assert.equal(find(h.render(), "ul"), undefined);
});

test("labour rows render names, initials, localized dates, notes and without-contact records", () => {
  for (const locale of ["en", "hi"]) {
    const h = labourListHarness(
      [
        labourRecord(2),
        labourRecord(1, {
          labour_contact: null,
          labour_contact_id: null,
          notes: null,
        }),
      ],
      locale,
    );
    find(h.render(), "button").props.onClick();
    const tree = h.render();
    const list = nodes(tree);
    assert.ok(list.some((node) => node.props?.children === "RK"));
    assert.ok(list.some((node) => node.props?.children === "Ramesh Kumar"));
    assert.ok(
      list.some((node) => node.props?.children === "Harvesting completed"),
    );
    assert.ok(
      list.some(
        (node) =>
          node.props?.children ===
          (locale === "en" ? "Without Contact" : "बिना संपर्क के"),
      ),
    );
    assert.ok(list.some((node) => node.type === "UserIcon"));
    assert.equal(
      list.filter(
        (node) =>
          node.type === "button" &&
          node.props["aria-controls"]?.startsWith("labour-contact-"),
      ).length,
      1,
    );
    assert.equal(
      list.filter((node) =>
        node.props?.children?.includes?.(
          locale === "en" ? "Expense linked" : "खर्च से जुड़ा हुआ",
        ),
      ).length,
      2,
    );
    assert.ok(
      list.some(
        (node) =>
          typeof node.props?.children === "string" &&
          node.props.children.startsWith(
            locale === "en" ? "Worked · 10 Dec 2026" : "काम किया · ",
          ),
      ),
    );
    assert.ok(
      list.some(
        (node) =>
          typeof node.props?.children === "string" &&
          node.props.children.startsWith(
            locale === "en" ? "Paid · 12 Dec 2026" : "भुगतान किया · ",
          ),
      ),
    );
  }
});

test("contact numbers reveal inline without a request and deletion stays callback-only", () => {
  const record = labourRecord(1);
  const h = labourListHarness([record], "en", {
    disabled: true,
    status: "completed",
  });
  find(h.render(), "button").props.onClick();
  let tree = h.render();
  const contact = nodes(tree).find(
    (node) =>
      node.type === "button" &&
      node.props["aria-controls"] === "labour-contact-1",
  );
  assert.equal(find(tree, "a"), undefined);
  contact.props.onClick();
  tree = h.render();
  assert.equal(find(tree, "a").props.href, "tel:9876543210");
  assert.equal(
    find(tree, "a").props["aria-label"],
    "Call Ramesh Kumar at 9876543210",
  );
  assert.equal(h.calls.length, 0);
  const deleteButton = nodes(tree).find(
    (node) =>
      node.type === "button" &&
      node.props["aria-label"]?.startsWith("Delete labour record"),
  );
  assert.equal(deleteButton.props.disabled, true);
  tree = h.render({ disabled: false });
  nodes(tree)
    .find(
      (node) =>
        node.type === "button" &&
        node.props["aria-label"]?.startsWith("Delete labour record"),
    )
    .props.onClick();
  assert.equal(h.calls[0], record);
  contact.props.onClick();
  assert.equal(find(h.render(), "a"), undefined);
});

test("saved labour stays below expenses with adding disabled, and backend counts drive the existing button", () => {
  const deleted = [];
  const actions = {
    editable: false,
    busyId: null,
    isPanelOpen: () => true,
    askDeleteLabour: (...args) => deleted.push(args),
  };
  const Component = load(feature + "ActivityRecords.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": new Proxy({}, { get: (_, icon) => icon }),
    "./TimelineActions": { useTimelineActions: () => actions },
    "./ActivityAccordion": { AccordionChip: "AccordionChip" },
    "./activity-configuration/ActivityNotes": "ActivityNotes",
    "./activity-configuration/ActivityExpenses": "ActivityExpenses",
    "./activity-configuration/ActivityLabours": "ActivityLabours",
    "./activity-configuration/ActivityPhotos": "ActivityPhotos",
  }).default;
  const record = labourRecord(1);
  const current = activity(8, {
    flags: Object.fromEntries(
      Object.keys(activity(8).flags).map((key) => [key, false]),
    ),
    labours: [record],
    records: { notes: 1, expenses: 4, labour: 2, photos: 0 },
    records_total: 7,
    record_types_remaining: 1,
  });
  let tree = Component({ activity: current });
  assert.ok(tree);
  assert.deepEqual(
    nodes(tree)
      .filter((node) =>
        ["ActivityExpenses", "ActivityLabours"].includes(node.type),
      )
      .map((node) => node.type),
    ["ActivityExpenses", "ActivityLabours"],
  );
  assert.equal(find(tree, "ActivityLabours").props.labours, current.labours);
  assert.equal(find(tree, "ActivityLabours").props.disabled, false);
  find(tree, "ActivityLabours").props.onDelete(record);
  assert.deepEqual(deleted, [[current, record]]);
  assert.ok(
    nodes(tree).some(
      (node) =>
        node.type === "AccordionChip" &&
        node.props.children === 'count:{"count":7}',
    ),
  );
  current.flags.allow_labour = true;
  tree = Component({ activity: current });
  const add = nodes(tree).find(
    (node) =>
      node.type === "button" && node.props.children?.includes?.("addLabour"),
  );
  assert.ok(add.props.className.includes("bg-success-50"));
  assert.ok(nodes(add).some((node) => node.props?.children?.[0] === 2));
  assert.equal(add.props.disabled, true);
  actions.busyId = current.id;
  assert.equal(
    find(Component({ activity: current }), "ActivityLabours").props.disabled,
    true,
  );
});

test("labour deletion waits for confirmation, blocks duplicates and reloads authoritative counts while preserving the expense", async () => {
  const record = labourRecord(1);
  let finish;
  const response = new Promise((resolve) => {
    finish = resolve;
  });
  const original = timeline();
  original.sections[1].activities[0] = activity(8, {
    labours: [record],
    expenses: [record.expense],
    records: { notes: 0, expenses: 1, labour: 1, photos: 0 },
    records_total: 2,
    record_types_remaining: 0,
  });
  const refreshed = clone(original);
  Object.assign(refreshed.sections[1].activities[0], {
    labours: [],
    records: { notes: 0, expenses: 1, labour: 0, photos: 0 },
    records_total: 1,
    record_types_remaining: 1,
  });
  const h = timelineHarness(original, {
    deleteFarmCropLabour: () => response,
    getCropTimeline: async () => ({
      success: true,
      data: refreshed,
      message: "",
    }),
  });
  const target = original.sections[1].activities[0];
  find(h.render(), "Provider").props.value.askDeleteLabour(target, record);
  let dialog = find(h.render(), "CropConfirmDialog");
  assert.equal(h.calls.length, 0);
  assert.equal(dialog.props.danger, true);
  assert.ok(dialog.props.description.includes("Ramesh Kumar"));
  dialog.props.onClose();
  assert.equal(find(h.render(), "CropConfirmDialog"), undefined);
  assert.equal(h.notices.length, 0);
  find(h.render(), "Provider").props.value.askDeleteLabour(target, record);
  dialog = find(h.render(), "CropConfirmDialog");
  dialog.props.onConfirm();
  dialog.props.onConfirm();
  assert.equal(
    h.calls.filter(([name]) => name === "deleteFarmCropLabour").length,
    1,
  );
  assert.equal(find(h.render(), "CropConfirmDialog").props.busy, true);
  finish({ success: true, data: null, message: "Labour removed" });
  await tick();
  const tree = h.render();
  assert.equal(find(tree, "CropConfirmDialog"), undefined);
  const updated = find(tree, "TimelineRail").props.sections[1].activities[0];
  assert.equal(updated.labours.length, 0);
  assert.equal(updated.records.labour, 0);
  assert.equal(updated.records_total, 1);
  assert.equal(updated.record_types_remaining, 1);
  assert.deepEqual(updated.expenses, [record.expense]);
  assert.equal(record.labour_contact.name, "Ramesh Kumar");
  assert.deepEqual(h.notices, [["success", "Labour removed"]]);
  assert.deepEqual(
    h.calls.map(([name]) => name),
    ["deleteFarmCropLabour", "getCropTimeline"],
  );
});

test("failed labour deletion keeps confirmation open for retry and retains the server record", async () => {
  let attempt = 0;
  const h = timelineHarness(timeline(), {
    deleteFarmCropLabour: async () =>
      ++attempt === 1
        ? { success: false, message: "Try again" }
        : { success: true, message: "Deleted", data: null },
    getCropTimeline: async () => ({
      success: true,
      data: timeline(),
      message: "",
    }),
  });
  find(h.render(), "Provider").props.value.askDeleteLabour(
    activity(8),
    labourRecord(1),
  );
  find(h.render(), "CropConfirmDialog").props.onConfirm();
  await tick();
  assert.ok(find(h.render(), "CropConfirmDialog"));
  assert.equal(find(h.render(), "CropConfirmDialog").props.busy, false);
  assert.deepEqual(h.notices, [["error", "Try again"]]);
  assert.equal(
    h.calls.filter(([name]) => name === "getCropTimeline").length,
    0,
  );
  find(h.render(), "CropConfirmDialog").props.onConfirm();
  await tick();
  assert.equal(find(h.render(), "CropConfirmDialog"), undefined);
  assert.equal(attempt, 2);
  assert.deepEqual(h.notices[1], ["success", "Deleted"]);
});

test("the crop timeline route is a server page that renders the shared component and hides other farmers' crops", async () => {
  const page = timelineDir + "[id]/page.tsx";
  assert.ok(fs.existsSync(page));
  const calls = [];
  const notFound = () => {
    throw new Error("NEXT_NOT_FOUND");
  };
  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }
  let response = { status: true, data: timeline(), message: "" };
  const pageModule = load(page, {
    react: { Suspense: "Suspense" },
    "next/navigation": { notFound },
    "next-intl/server": {
      getTranslations: async () => (key) => key,
      setRequestLocale: () => {},
    },
    "@/lib/apis/account/farm-crop-timeline": {
      accountCropTimelineAPI: {
        get: async (id) => {
          calls.push(id);
          if (response instanceof Error) throw response;
          return response;
        },
      },
    },
    "@/lib/api/ApiError": { ApiError },
    "@/lib/api/handleActionError": {
      handleActionError: async (_, fallback) => ({ message: fallback }),
    },
    "../../crops/_components/CropUi": { CropNotice: "CropNotice" },
    "../_components/CropTimeline": "CropTimeline",
    "../_components/CropTimelineSkeleton": "CropTimelineSkeleton",
  });
  const tree = await pageModule.default({
    params: Promise.resolve({ locale: "en", id: "41" }),
    searchParams: Promise.resolve({ activity: "9" }),
  });
  assert.equal(tree.type, "Suspense");
  const Content = tree.props.children.type;
  const content = (id, activity) =>
    Content({
      id,
      searchParams: Promise.resolve(activity ? { activity } : {}),
    });

  const rendered = await content("41", "9");
  assert.equal(rendered.type, "CropTimeline");
  assert.equal(rendered.props.variant, "page");
  assert.equal(rendered.props.focusActivityId, 9);
  assert.deepEqual(calls, [41]);

  await assert.rejects(content("abc"), /NEXT_NOT_FOUND/);
  await assert.rejects(content("0"), /NEXT_NOT_FOUND/);
  assert.deepEqual(calls, [41]);
  response = new ApiError("Not found", 404);
  await assert.rejects(content("42"), /NEXT_NOT_FOUND/);
  response = new ApiError("Forbidden", 403);
  await assert.rejects(content("43"), /NEXT_NOT_FOUND/);
  response = new ApiError("Server", 500);
  assert.equal((await content("44")).type, "CropNotice");
});

test("the dialog and the page render the same CropTimeline component", async () => {
  const runtime = hooks();
  const requests = [];
  const Dialog = load(feature + "CropTimelineDialog.tsx", {
    react: runtime.react,
    "@headlessui/react": {
      Dialog: "Dialog",
      DialogBackdrop: "DialogBackdrop",
      DialogPanel: "DialogPanel",
    },
    "next-intl": { useTranslations: translate },
    "@/actions/account/farm-crop-timeline": {
      getCropTimeline: async (id) => {
        requests.push(["get", id]);
        return { success: true, data: timeline() };
      },
      generateCropTimeline: async (id) => {
        requests.push(["generate", id]);
        return { success: false, message: "failed" };
      },
    },
    "@/icons": new Proxy({}, { get: (_, name) => name }),
    "../../crops/_components/CropUi": { CropNotice: "CropNotice" },
    "./CropTimeline": "CropTimeline",
    "./CropTimelineSkeleton": "CropTimelineSkeleton",
    "@/components/common/LogoScanLoader": "LogoScanLoader",
  }).default;
  const props = { id: 41, onClose: () => {} };
  runtime.render(Dialog, props);
  await tick();
  const shared = find(runtime.render(Dialog, props), "CropTimeline");
  assert.equal(shared.props.variant, "dialog");
  assert.equal(shared.props.timeline.id, 41);
  assert.deepEqual(requests, [["get", 41]]);
  const page = fs.readFileSync(timelineDir + "[id]/page.tsx", "utf8");
  assert.match(page, /from "\.\.\/_components\/CropTimeline"/);
  assert.match(
    fs.readFileSync(feature + "CropTimelineDialog.tsx", "utf8"),
    /from "\.\/CropTimeline"/,
  );

  // Generation failures keep the dialog open with the error and a Retry.
  const failing = hooks();
  const Generating = load(feature + "CropTimelineDialog.tsx", {
    react: failing.react,
    "@headlessui/react": {
      Dialog: "Dialog",
      DialogBackdrop: "DialogBackdrop",
      DialogPanel: "DialogPanel",
    },
    "next-intl": { useTranslations: translate },
    "@/actions/account/farm-crop-timeline": {
      getCropTimeline: async () => ({ success: true, data: timeline() }),
      generateCropTimeline: async (id) => {
        requests.push(["generate", id]);
        return { success: false, message: "failed" };
      },
    },
    "@/icons": new Proxy({}, { get: (_, name) => name }),
    "../../crops/_components/CropUi": { CropNotice: "CropNotice" },
    "./CropTimeline": "CropTimeline",
    "./CropTimelineSkeleton": "CropTimelineSkeleton",
    "@/components/common/LogoScanLoader": "LogoScanLoader",
  }).default;
  const generateProps = { id: 41, generate: true, onClose: () => {} };
  // The global loader, with the timeline's own generating text.
  const loader = find(
    failing.render(Generating, generateProps),
    "LogoScanLoader",
  );
  assert.deepEqual(
    [loader.props.title, loader.props.description],
    ["generating.title", "generating.description"],
  );
  await tick();
  const failed = failing.render(Generating, generateProps);
  assert.equal(find(failed, "LogoScanLoader"), undefined);
  assert.equal(find(failed, "CropTimeline"), undefined);
  assert.ok(find(failed, "CropNotice"));
  assert.ok(
    nodes(failed).some(
      (n) => n.type === "button" && [n.props.children].flat().includes("retry"),
    ),
  );
});

test("the timeline has no language switch and uses the app locale", () => {
  // The timeline and the shared smart action content it shows.
  const files = [feature, base + "_components/smart-actions/"]
    .flatMap((dir) =>
      fs
        .readdirSync(dir, { recursive: true })
        .map((name) => path.join(dir, name)),
    )
    .filter((file) => fs.statSync(file).isFile())
    .concat(timelineDir + "[id]/page.tsx");
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(
      source,
      /LanguageSwitcher|LanguageIcon|setLocale|languages\.ts|i18n\/languages/,
      file,
    );
  }
});

test("the ready alert shows only when the API says so and is marked seen once on dismiss", async () => {
  const hidden = timelineHarness(timeline());
  assert.equal(find(hidden.render(), "TimelineReadyAlert"), undefined);

  const shown = timelineHarness(timeline({ alert: { show: true } }));
  const alert = find(shown.render(), "TimelineReadyAlert");
  assert.deepEqual(clone(alert.props).sowingDate, "1 Nov 2026");
  assert.equal(alert.props.activities, 3);
  alert.props.onDismiss();
  assert.equal(find(shown.render(), "TimelineReadyAlert"), undefined);
  assert.deepEqual(shown.calls, [["markTimelineAlertSeen", 41]]);
});

test("in-progress activities and their stage open by default and the scroll target is the earliest one", () => {
  const h = timelineHarness(timeline());
  const tree = h.render();
  const actions = find(tree, "Provider").props.value;
  assert.equal(actions.isOpen(9), true);
  assert.equal(actions.isOpen(8), false);
  assert.equal(actions.isOpen(7), false);
  const rail = find(tree, "TimelineRail");
  assert.equal(rail.props.isSectionOpen("growth_stage:5"), true);
  assert.equal(rail.props.isSectionOpen("before_sowing:7"), false);
  // Panels default open; toggling closes them.
  assert.equal(actions.isPanelOpen(9, "records"), true);
  actions.togglePanel(9, "records");
  assert.equal(
    find(h.render(), "Provider").props.value.isPanelOpen(9, "records"),
    false,
  );
});

test("an activity change replaces the activity, totals and section progress with the server response", async () => {
  const updated = activity(8, {
    status: "completed",
    status_label: "Completed",
    time_state: "done",
  });
  const h = timelineHarness(timeline(), {
    updateActivityStatus: async () => ({
      success: true,
      message: "Activity marked as done.",
      data: {
        activity: updated,
        stats: { ...timeline().stats, completed: 1, due_now: 0 },
        current_stage_id: 5,
        section: { key: "growth_stage:5", done_count: 1, total_count: 2 },
      },
    }),
  });
  const actions = find(h.render(), "Provider").props.value;
  actions.complete(timeline().sections[1].activities[0]);
  await tick();
  const tree = h.render();
  assert.deepEqual(h.calls, [["updateActivityStatus", 8, "complete"]]);
  assert.equal(find(tree, "TimelineSummary").props.stats.completed, 1);
  const section = find(tree, "TimelineRail").props.sections[1];
  assert.equal(section.section.done_count, 1);
  assert.equal(section.activities[0].status, "completed");
  assert.deepEqual(h.notices, [["success", "Activity marked as done."]]);
});

test("filters hide unmatched sections and expense, labour and photo actions open their dialogs", () => {
  const h = timelineHarness(timeline());
  let tree = h.render();
  find(tree, "TimelineToolbar").props.onFilters({
    search: "",
    status: "late",
    category: "all",
  });
  tree = h.render();
  const sections = find(tree, "TimelineRail").props.sections;
  assert.deepEqual(
    sections.map((s) => s.section.key),
    ["before_sowing:7"],
  );
  const actions = find(tree, "Provider").props.value;
  const target = timeline().sections[1].activities[0];
  actions.addExpenses(target);
  assert.equal(
    find(h.render(), "AddExpenseDialog").props.activity.id,
    target.id,
  );
  actions.addLabour(target);
  assert.equal(
    find(h.render(), "AddLabourDialog").props.activity.id,
    target.id,
  );
  actions.addPhotos(target);
  assert.equal(find(h.render(), "AddPhotoDialog").props.activity.id, target.id);
  actions.smartAction(target, {
    key: "weather_forecast",
    label: "Weather Forecast",
  });
  assert.equal(
    find(h.render(), "SmartActionDialog").props.action.key,
    "weather_forecast",
  );
});

test("a successful photo upload remains successful when timeline refresh fails, preventing another upload", async () => {
  const h = timelineHarness(timeline(), {
    addFarmCropPhotos: async () => ({
      success: true,
      data: [{ id: 1 }],
      message: "Photos saved",
    }),
    getCropTimeline: async () => ({ success: false, message: "Reload failed" }),
  });
  find(h.render(), "Provider").props.value.addPhotos(activity(8));
  const dialog = find(h.render(), "AddPhotoDialog");
  const result = await dialog.props.onSave({});
  assert.equal(result.success, true);
  assert.deepEqual(
    h.calls.map(([name]) => name),
    ["addFarmCropPhotos", "getCropTimeline"],
  );
  assert.deepEqual(h.notices, [
    ["success", "Photos saved"],
    ["error", "Reload failed"],
  ]);
  dialog.props.onClose();
  assert.equal(find(h.render(), "AddPhotoDialog"), undefined);
});

test("saving labour refreshes the existing timeline, shows one toast and blocks duplicate requests", async () => {
  let finish;
  const request = new Promise((resolve) => {
    finish = resolve;
  });
  const h = timelineHarness(timeline(), {
    addFarmCropLabour: () => request,
    getCropTimeline: async () => ({
      success: true,
      message: "",
      data: timeline(),
    }),
  });
  const actions = find(h.render(), "Provider").props.value;
  const target = timeline().sections[1].activities[0];
  actions.addLabour(target);
  const dialog = find(h.render(), "AddLabourDialog");
  const input = {
    work_date: "2026-12-10",
    farm_crop_expense_id: 15,
    notes: null,
  };
  const save = dialog.props.onSave(input);
  await dialog.props.onSave(input);
  assert.equal(
    h.calls.filter(([name]) => name === "addFarmCropLabour").length,
    1,
  );
  finish({ success: true, message: "Labour saved", data: { id: 1 } });
  await save;
  assert.deepEqual(
    h.calls
      .map(([name]) => name)
      .filter((name) => name !== "markTimelineAlertSeen"),
    ["addFarmCropLabour", "getCropTimeline"],
  );
  assert.deepEqual(h.notices, [["success", "Labour saved"]]);
  assert.equal(find(h.render(), "Provider").props.value.busyId, null);
});

test("activity record buttons route notes, expenses and labour to their dedicated actions", () => {
  const calls = [];
  const actions = {
    editable: true,
    busyId: null,
    isPanelOpen: () => true,
    togglePanel() {},
    addNote: (target) => calls.push(["note", target.id]),
    addExpenses: (target) => calls.push(["expenses", target.id]),
    addLabour: (target) => calls.push(["labour", target.id]),
    addPhotos: (target) => calls.push(["photos", target.id]),
    askDeleteNote() {},
  };
  const ActivityRecords = load(feature + "ActivityRecords.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": new Proxy({}, { get: (_, icon) => icon }),
    "./TimelineActions": { useTimelineActions: () => actions },
    "./ActivityAccordion": { AccordionChip: "AccordionChip" },
    "./activity-configuration/ActivityNotes": "ActivityNotes",
    "./activity-configuration/ActivityExpenses": "ActivityExpenses",
    "./activity-configuration/ActivityLabours": "ActivityLabours",
    "./activity-configuration/ActivityPhotos": "ActivityPhotos",
  }).default;
  const current = activity(8, {
    flags: {
      ...activity(8).flags,
      allow_expenses: true,
      allow_labour: true,
      allow_attachments: true,
    },
  });
  const buttons = nodes(ActivityRecords({ activity: current })).filter(
    (node) => node.type === "button",
  );
  buttons[2].props.onClick();
  buttons[1].props.onClick();
  buttons[3].props.onClick();
  buttons[4].props.onClick();
  assert.deepEqual(calls, [
    ["expenses", 8],
    ["note", 8],
    ["labour", 8],
    ["photos", 8],
  ]);
});

const cropDetailsAction = {
  key: "crop_details",
  label: "Crop Details",
  description: "Crop, variety and dates",
  icon: "SproutIcon",
  tone: "green",
  used: false,
  used_at_label: null,
};

test("Edit Crop from a smart action opens the crop wizard over the timeline and reloads the timeline after saving", async () => {
  const reloaded = timeline({
    crop: { ...timeline().crop, sowing_date_label: "8 Nov 2026" },
  });
  const h = timelineHarness(timeline(), {
    getCropTimeline: async () => ({
      success: true,
      message: "",
      data: reloaded,
    }),
  });
  find(h.render(), "Provider").props.value.smartAction(
    timeline().sections[1].activities[0],
    cropDetailsAction,
  );
  const dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.timeline.id, 41);
  assert.equal(dialog.props.activity.id, 8);
  assert.equal(dialog.props.action.key, "crop_details");
  // Opening a smart action records nothing.
  assert.deepEqual(h.calls, []);

  dialog.props.onEditCrop();
  let tree = h.render();
  assert.equal(find(tree, "SmartActionDialog"), undefined);
  const wizard = find(tree, "CropWizardDialog");
  assert.equal(wizard.props.id, 41);
  // The timeline stays open: the dashboard's own wizard is not used.
  assert.deepEqual(h.workspace, []);
  wizard.props.onChanged();
  assert.deepEqual(clone(h.workspace), [["refresh"]]);

  wizard.props.onSaved({ id: 41 });
  await tick();
  tree = h.render();
  assert.equal(find(tree, "CropWizardDialog"), undefined);
  assert.deepEqual(h.calls, [["getCropTimeline", 41]]);
  assert.equal(
    find(tree, "TimelineSummary").props.crop.sowing_date_label,
    "8 Nov 2026",
  );

  // A failed reload keeps the current timeline and says so.
  const failing = timelineHarness(timeline(), {
    getCropTimeline: async () => ({ success: false, message: "Offline" }),
  });
  find(failing.render(), "Provider").props.value.smartAction(
    timeline().sections[1].activities[0],
    cropDetailsAction,
  );
  find(failing.render(), "SmartActionDialog").props.onEditCrop();
  find(failing.render(), "CropWizardDialog").props.onSaved({ id: 41 });
  await tick();
  assert.equal(
    find(failing.render(), "TimelineSummary").props.crop.sowing_date_label,
    "1 Nov 2026",
  );
  assert.deepEqual(clone(failing.notices), [["error", "Offline"]]);
});

/** The activity's soil_report_summary, as the timeline sends it. */
function reportSummary(overrides = {}) {
  return {
    ...JSON.parse(
      fs.readFileSync(
        "docs/soil-report/v5/examples/timeline_activity.json",
        "utf8",
      ),
    ).soil_report_summary,
    ...overrides,
  };
}
/**
 * An activity with neither a completed assessment nor confirmed results: the
 * API sends no soil_report_summary (basis none has no card).
 */
const activityWithoutReport = () =>
  JSON.parse(
    fs.readFileSync(
      "docs/soil-report/v5/examples/timeline_activity_none.json",
      "utf8",
    ),
  );
const soilAssessmentAction = () => ({
  key: "soil_assessment",
  label: "Soil Assessment",
  description: "Six questions",
  icon: "ShovelIcon",
  tone: "amber",
  required: true,
  used: true,
  used_at_label: "25 Nov",
});
const soilTestAction = () => ({
  ...soilAssessmentAction(),
  key: "soil_test",
  label: "Soil Test",
});
const reportAction = (label) => ({ key: "soil_report", label });
function loadPanel(opened = []) {
  return load(feature + "ActivitySmartActions.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": new Proxy({}, { get: (_, icon) => icon }),
    "./TimelineActions": {
      useTimelineActions: () => ({
        isPanelOpen: () => true,
        togglePanel() {},
        smartAction: (...args) => opened.push(args),
      }),
    },
    "./ActivityAccordion": { AccordionChip: "AccordionChip" },
    "./SmartActionCard": "SmartActionCard",
    "./smart-actions/smartActionDialogs": { soilReportAction: reportAction },
    "../../_components/smart-actions/soil-report/SoilReportSummaryCard":
      "SoilReportSummaryCard",
  });
}

test("the soil report card sits under the Smart Action tiles, once per activity, and its button opens the report", () => {
  const opened = [];
  const Panel = loadPanel(opened).default;
  const optionalAction = {
    ...soilTestAction(),
    key: "market_prices",
    label: "Market Prices",
    required: false,
  };
  const summary = reportSummary();
  const item = activity(8, {
    smart_actions: [soilAssessmentAction(), soilTestAction(), optionalAction],
    soil_report_summary: summary,
  });
  const tree = Panel({ activity: item });
  const grid = nodes(tree).find(
    (node) => node.props?.id === "activity-8-smart-actions",
  );
  const children = [grid.props.children].flat(2).filter(Boolean);
  assert.equal(children.length, 3);
  assert.deepEqual(
    children.slice(0, 2).map((child) => child.props.action.key),
    ["soil_assessment", "soil_test"],
  );
  children[0].props.onClick();
  assert.deepEqual(
    opened.map(([target, smart]) => [target.id, smart.key]),
    [[8, "soil_assessment"]],
  );
  opened.length = 0;
  // The card is last, across the whole grid, and appears once.
  assert.equal(children[2].props.className, "sm:col-span-2 xl:col-span-3");
  assert.equal(
    nodes(tree).filter((node) => node.type === "SoilReportSummaryCard").length,
    1,
  );
  const card = find(tree, "SoilReportSummaryCard");
  assert.deepEqual(Object.keys(card.props).sort(), ["onOpen", "summary"]);
  assert.equal(card.props.summary, summary);
  // Its button opens the Soil Report for this activity.
  card.props.onOpen();
  assert.deepEqual(
    opened.map(([target, smart]) => [target.id, clone(smart)]),
    [[8, { key: "soil_report", label: "soilReport.title" }]],
  );

  // No summary on the activity: no card.
  assert.equal(
    find(
      Panel({
        activity: activity(8, {
          smart_actions: [soilAssessmentAction(), soilTestAction()],
        }),
      }),
      "SoilReportSummaryCard",
    ),
    undefined,
  );
  // No required action: no panel at all.
  assert.equal(
    Panel({
      activity: activity(8, {
        smart_actions: [
          optionalAction,
          { ...soilAssessmentAction(), required: false },
        ],
        soil_report_summary: summary,
      }),
    }),
    null,
  );
  const source = fs.readFileSync(feature + "ActivitySmartActions.tsx", "utf8");
  assert.doesNotMatch(source, /console\.log/);
  // The summary comes from the activity, not from a smart action.
  assert.match(source, /const report = activity\.soil_report_summary;/);
  assert.doesNotMatch(source, /action\.soil_report_summary/);
});

test("the soil report card shows only when the activity carries a summary; without one (basis none) only the tiles show", () => {
  const panelModule = loadPanel();
  const Panel = panelModule.default;
  const render = (summary) => {
    const tree = Panel({
      activity: activity(8, {
        smart_actions: [soilAssessmentAction(), soilTestAction()],
        ...(summary === undefined ? {} : { soil_report_summary: summary }),
      }),
    });
    const grid = nodes(tree).find(
      (node) => node.props?.id === "activity-8-smart-actions",
    );
    return {
      card: find(tree, "SoilReportSummaryCard"),
      cells: [grid.props.children].flat(2).filter(Boolean),
    };
  };
  assert.equal(panelModule.shouldShowSoilReportSummary(null), false);
  assert.equal(panelModule.shouldShowSoilReportSummary(undefined), false);
  assert.equal(panelModule.shouldShowSoilReportSummary(reportSummary()), true);

  // Basis none: the API's activity has no summary, so no card and no empty
  // cell; the two Smart Action tiles still show.
  const none = activityWithoutReport();
  assert.equal("soil_report_summary" in none, false);
  const tree = Panel({ activity: none });
  assert.equal(find(tree, "SoilReportSummaryCard"), undefined);
  const grid = nodes(tree).find(
    (node) => node.props?.id === `activity-${none.id}-smart-actions`,
  );
  const tiles = [grid.props.children].flat(2).filter(Boolean);
  assert.deepEqual(
    tiles.map((cell) => [cell.type, cell.props.action.key]),
    [
      ["SmartActionCard", "soil_assessment"],
      ["SmartActionCard", "soil_test"],
    ],
  );
  // The same without a summary on any activity.
  const empty = render(undefined);
  assert.equal(empty.card, undefined);
  assert.equal(empty.cells.length, 2);
  // "both": the same card.
  const both = render(reportSummary());
  assert.equal(both.cells.length, 3);
  assert.equal(both.card.props.summary.basis, "both");
});

test("the report panel opens Soil Assessment on that view, and a report created there reloads the timeline", async () => {
  const h = timelineHarness(timeline(), {
    getCropTimeline: async () => ({
      success: true,
      message: "",
      data: timeline(),
    }),
  });
  const target = timeline().sections[1].activities[0];
  const action = soilAssessmentAction();
  find(h.render(), "Provider").props.value.smartAction(target, action, {
    screen: "history",
  });
  let dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.action.key, "soil_assessment");
  assert.deepEqual(clone(dialog.props.initialView), { screen: "history" });
  // Opening records nothing; a created report reloads the timeline.
  assert.deepEqual(h.calls, []);
  dialog.props.onRefresh();
  await tick();
  assert.deepEqual(h.calls, [["getCropTimeline", 41]]);

  // The Soil Assessment tile itself opens the usual screen.
  dialog.props.onClose();
  find(h.render(), "Provider").props.value.smartAction(target, action);
  dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.initialView, undefined);
});

test("from the Soil Report, Soil Test and Soil Assessment save in place and closing them returns to the report; other actions keep returnTo", () => {
  const data = timeline();
  const target = data.sections[0].activities[0];
  target.smart_actions = [soilAssessmentAction(), soilTestAction()];
  target.soil_report_summary = reportSummary();
  const h = timelineHarness(data);
  const report = reportAction("Soil report");
  find(h.render(), "Provider").props.value.smartAction(target, report);
  let dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.action.key, "soil_report");
  assert.equal(dialog.props.activity.id, target.id);

  // The report opens Soil Test through the timeline.
  dialog.props.onOpenAction(target.id, "soil_test");
  dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.action.key, "soil_test");
  // A save applies the returned activity (with its new summary) and stays on Soil Test.
  const saved = {
    ...target,
    soil_report_summary: reportSummary({ basis: "test" }),
  };
  dialog.props.onSaved({
    activity: saved,
    stats: data.stats,
    current_stage_id: data.current_stage_id,
    section: { key: data.sections[0].key, done_count: 0, total_count: 1 },
  });
  dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.action.key, "soil_test");
  assert.equal(
    dialog.props.timeline.sections[0].activities[0].soil_report_summary.basis,
    "test",
  );
  // Closing goes back to the report (a fresh dialog, which loads it again).
  dialog.props.onClose();
  dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.action.key, "soil_report");

  // The same for Soil Assessment.
  dialog.props.onOpenAction(target.id, "soil_assessment");
  dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.action.key, "soil_assessment");
  dialog.props.onClose();
  dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.action.key, "soil_report");
  // Closing the report closes everything.
  dialog.props.onClose();
  assert.equal(find(h.render(), "SmartActionDialog"), undefined);

  // Another action opened by Soil Test returns only after a save there.
  find(h.render(), "Provider").props.value.smartAction(
    target,
    soilTestAction(),
  );
  find(h.render(), "SmartActionDialog").props.onOpenAction(
    target.id,
    "soil_assessment",
  );
  dialog = find(h.render(), "SmartActionDialog");
  assert.equal(dialog.props.action.key, "soil_assessment");
  dialog.props.onSaved({
    activity: target,
    stats: data.stats,
    current_stage_id: data.current_stage_id,
    section: { key: data.sections[0].key, done_count: 0, total_count: 1 },
  });
  assert.equal(
    find(h.render(), "SmartActionDialog").props.action.key,
    "soil_test",
  );
  find(h.render(), "SmartActionDialog").props.onOpenAction(
    target.id,
    "soil_assessment",
  );
  find(h.render(), "SmartActionDialog").props.onClose();
  assert.equal(find(h.render(), "SmartActionDialog"), undefined);
  // Nothing here calls the API.
  assert.deepEqual(h.calls, []);
});

/** One Smart Action tile, as rendered for `action`. */
function smartActionTile(action) {
  const Card = load(feature + "SmartActionCard.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": new Proxy({}, { get: (_, icon) => icon }),
    "./CategoryIcon": { IconTile: "IconTile" },
  }).default;
  const tree = Card({ action, onClick() {} });
  return {
    tree,
    green: /\bbg-success-50\b/.test(tree.props.className),
    ticked: find(tree, "CheckLineIcon") !== undefined,
    arrow: find(tree, "ArrowRightIcon") !== undefined,
    text: textOf(tree),
  };
}

test("a Smart Action tile is green with a tick only when the API says used, with the date when one is known", () => {
  const base = {
    ...soilAssessmentAction(),
    description: "Soil type and drainage",
  };

  // Used, with a date.
  const dated = smartActionTile({
    ...base,
    used: true,
    used_at_label: "19 Dec",
  });
  assert.equal(dated.green, true);
  assert.equal(dated.ticked, true);
  assert.equal(dated.arrow, false);
  assert.match(dated.text, /used:\{"date":"19 Dec"\}/);
  assert.doesNotMatch(dated.text, /usedUndated|Soil type and drainage/);

  // Used without a date (a saved sowing method): just "Saved".
  const undated = smartActionTile({
    ...base,
    key: "sowing_planting_method",
    used: true,
    used_at_label: null,
  });
  assert.equal(undated.green, true);
  assert.equal(undated.ticked, true);
  assert.match(undated.text, /usedUndated/);
  assert.doesNotMatch(undated.text, /used:|Soil type and drainage/);

  // Not used: the description and an arrow, never green.
  const fresh = smartActionTile({ ...base, used: false, used_at_label: null });
  assert.equal(fresh.green, false);
  assert.equal(fresh.ticked, false);
  assert.equal(fresh.arrow, true);
  assert.match(fresh.text, /Soil type and drainage/);
  assert.doesNotMatch(fresh.text, /used/);

  // A stray date never makes a tile used: only `used` does.
  const stray = smartActionTile({
    ...base,
    used: false,
    used_at_label: "1 Dec",
  });
  assert.equal(stray.green, false);
  assert.match(stray.text, /Soil type and drainage/);

  // Information-only actions are never used, so never green.
  const info = smartActionTile({
    ...cropDetailsAction,
    required: false,
    used: false,
  });
  assert.equal(info.green, false);
  assert.equal(info.ticked, false);
  assert.match(info.text, /Crop, variety and dates/);

  const source = fs.readFileSync(feature + "SmartActionCard.tsx", "utf8");
  assert.match(source, /const used = action\.used;/);
  assert.doesNotMatch(source, /used_at_label !== null/);
});

test("the Saved messages exist in English and Hindi", () => {
  const read = (file) =>
    JSON.parse(fs.readFileSync(file, "utf8")).farmerCropTimeline.smartActions;
  const en = read("src/messages/en.json");
  const hi = read("src/messages/hi.json");
  assert.equal(en.used, "Saved · {date}");
  assert.equal(en.usedUndated, "Saved");
  assert.equal(hi.used, "सहेजा · {date}");
  assert.equal(hi.usedUndated, "सहेजा");
});

test("the regenerated timeline examples send used on every smart action", () => {
  for (const name of ["timeline_activity", "timeline_activity_none"]) {
    const example = JSON.parse(
      fs.readFileSync(`docs/soil-report/v5/examples/${name}.json`, "utf8"),
    );
    for (const action of example.smart_actions) {
      assert.equal(typeof action.used, "boolean", `${name} ${action.key}`);
      if (!action.used) assert.equal(action.used_at_label, null);
    }
  }
});

test("deleting the last soil test report: the returned activity has no summary, so the card disappears", () => {
  const data = timeline();
  const target = data.sections[0].activities[0];
  target.smart_actions = [soilAssessmentAction(), soilTestAction()];
  target.soil_report_summary = reportSummary({ basis: "test" });
  const h = timelineHarness(data);
  find(h.render(), "Provider").props.value.smartAction(
    target,
    soilTestAction(),
  );
  const dialog = find(h.render(), "SmartActionDialog");
  // The delete response's activity, as the API sends it: no summary at all.
  const { soil_report_summary: _gone, ...deleted } = target;
  dialog.props.onSaved({
    activity: deleted,
    stats: data.stats,
    current_stage_id: data.current_stage_id,
    section: { key: data.sections[0].key, done_count: 0, total_count: 1 },
  });
  const applied = find(h.render(), "SmartActionDialog").props.timeline
    .sections[0].activities[0];
  assert.equal("soil_report_summary" in applied, false);
  assert.equal(
    find(loadPanel().default({ activity: applied }), "SoilReportSummaryCard"),
    undefined,
  );
  assert.deepEqual(h.calls, []);
});

test("only smart actions with a dialog open it; every other key opens the heading-only placeholder", () => {
  const registry = { crop_details: "CropDetailsSmartActionDialog" };
  const Dialog = load(feature + "smart-actions/SmartActionDialog.tsx", {
    react: { Suspense: "Suspense" },
    "next-intl": { useTranslations: translate },
    "./SmartActionShell": "SmartActionShell",
    "./smartActionDialogs": {
      smartActionDialogs: registry,
      hasSmartActionDialog: (key) => Object.hasOwn(registry, key),
    },
  }).default;
  const props = (key) => ({
    action: { ...cropDetailsAction, key, label: key },
    activity: activity(8),
    timeline: timeline(),
    onClose: () => {},
    onEditCrop: () => {},
  });

  const built = Dialog(props("crop_details"));
  assert.equal(built.type, "Suspense");
  // While its code downloads, the frame shows the action's heading and a status.
  assert.equal(built.props.fallback.type, "SmartActionShell");
  assert.equal(built.props.fallback.props.children.props.role, "status");
  assert.equal(built.props.children.type, "CropDetailsSmartActionDialog");
  assert.equal(built.props.children.props.activity.id, 8);
  assert.equal(built.props.children.props.timeline.id, 41);

  // Every built action opens its own dialog, whatever view it was given.
  registry.soil_test = "SoilTestSmartActionDialog";
  const soilTest = props("soil_test");
  assert.equal(
    Dialog(soilTest).props.children.type,
    "SoilTestSmartActionDialog",
  );
  assert.equal(
    Dialog({ ...soilTest, initialView: { screen: "history" } }).props.children
      .type,
    "SoilTestSmartActionDialog",
  );
  delete registry.soil_test;

  for (const key of ["weather_forecast", "not_a_tool"]) {
    const placeholder = Dialog(props(key));
    assert.equal(placeholder.type, "SmartActionShell", key);
    assert.equal(placeholder.props.children, false, key);
  }
});

test("the smart action map lists only built dialogs by known keys and loads each on demand", () => {
  const registry = load(feature + "smart-actions/smartActionDialogs.ts", {
    react: { lazy: (factory) => ({ lazy: factory }) },
  });
  const union = fs
    .readFileSync("src/types/account/cropTimeline.ts", "utf8")
    .match(/export type SmartActionKey =([^;]+);/)[1];
  const keys = [...union.matchAll(/"(\w+)"/g)].map((match) => match[1]);
  assert.equal(keys.length, 39);
  assert.deepEqual(clone(Object.keys(registry.smartActionDialogs)), [
    "crop_details",
    "sowing_planting_method",
    "field_layout_spacing",
    "soil_assessment",
    "soil_test",
    "soil_report",
  ]);
  // Every key is an API smart action key, except the Soil Report the card opens.
  assert.equal(registry.SOIL_REPORT_KEY, "soil_report");
  assert.equal(keys.includes("soil_report"), false);
  for (const key of Object.keys(registry.smartActionDialogs))
    assert.ok(keys.includes(key) || key === registry.SOIL_REPORT_KEY, key);
  assert.equal(registry.hasSmartActionDialog("soil_report"), true);
  assert.deepEqual(clone(registry.soilReportAction("Soil report")), {
    key: "soil_report",
    label: "Soil report",
    description: "",
    icon: "ClipboardCheckIcon",
    tone: "green",
    required: false,
    used: false,
    used_at_label: null,
  });
  assert.equal(registry.hasSmartActionDialog("crop_details"), true);
  assert.equal(registry.hasSmartActionDialog("sowing_planting_method"), true);
  assert.equal(registry.hasSmartActionDialog("field_layout_spacing"), true);
  assert.equal(registry.hasSmartActionDialog("soil_assessment"), true);
  assert.equal(registry.hasSmartActionDialog("soil_test"), true);
  // Actions that are not built yet keep their placeholder.
  assert.equal(registry.hasSmartActionDialog("seed_calculator"), false);
  assert.equal(registry.hasSmartActionDialog("weather_forecast"), false);
  assert.equal(registry.hasSmartActionDialog("toString"), false);
  const map = fs.readFileSync(
    feature + "smart-actions/smartActionDialogs.ts",
    "utf8",
  );
  assert.match(
    map,
    /crop_details: lazy\(\s*\(\) => import\("\.\/crop-details\/CropDetailsSmartActionDialog"\)/,
  );
  assert.match(
    map,
    /soil_assessment: lazy\(\s*\(\) => import\("\.\/soil-assessment\/SoilAssessmentSmartActionDialog"\)/,
  );
  assert.match(
    map,
    /sowing_planting_method: lazy\(\s*\(\) =>\s*import\("\.\/sowing-planting-method\/SowingMethodSmartActionDialog"\)/,
  );
  assert.match(
    map,
    /field_layout_spacing: lazy\(\s*\(\) =>\s*import\("\.\/field-layout-spacing\/FieldLayoutSmartActionDialog"\)/,
  );
  // A required action reports its saved record to the timeline, which applies it like any activity change.
  assert.match(map, /onSaved: \(result: ActivityMutationData\) => void;/);
  assert.match(
    map,
    /onOpenAction: \(activityId: number, key: SmartActionKey\) => void;/,
  );
  const timeline = fs.readFileSync(feature + "CropTimeline.tsx", "utf8");
  assert.match(
    timeline,
    /<SmartActionDialog[\s\S]*?onSaved=\{\(result\) => \{\s*apply\(result\);/,
  );
  // Opening another action remembers the asking one, and a save there returns to it.
  assert.match(
    timeline,
    /const opener = \{ activity: dialog\.activity, action: dialog\.action \};/,
  );
  assert.match(timeline, /returnTo: opener/);
  assert.match(
    map,
    /\[SOIL_REPORT_KEY\]: lazy\(\s*\(\) => import\("\.\/soil-report\/SoilReportSmartActionDialog"\)/,
  );
  assert.match(
    timeline,
    /if \(dialog\.returnTo\)\s*setDialog\(\{ kind: "smart", \.\.\.dialog\.returnTo \}\)/,
  );
});

test("save toasts show above the smart action dialogs, which stay open after saving", () => {
  const toaster = fs.readFileSync(
    "src/components/common/AppToaster.jsx",
    "utf8",
  );
  const layer = Number(
    toaster.match(/containerStyle=\{\{ zIndex: (\d+) \}\}/)[1],
  );
  const dialog = fs.readFileSync(feature + "TimelineDialogShell.tsx", "utf8");
  const dialogLayer = Number(dialog.match(/className="relative z-(\d+)"/)[1]);
  assert.ok(layer > dialogLayer, `${layer} > ${dialogLayer}`);
  // Each save shows its own message once: Sowing / Planting Method, then Field Layout & Spacing.
  for (const hook of [
    "smart-actions/sowing-planting-method/useSowingMethod.ts",
    "smart-actions/field-layout-spacing/useFieldLayout.ts",
  ])
    assert.equal(
      fs.readFileSync(feature + hook, "utf8").match(/toast\.success\(/g).length,
      1,
      hook,
    );
});

function cropDetailsPayload(overrides = {}) {
  return {
    activity: { id: 8, title: "Activity 8" },
    crop: { name: "Wheat", other_name: "गेहूँ", image: null },
    cycle: { id: 41, status: "active", status_label: "Active", can_edit: true },
    variety: {
      name: "DBW 370",
      description: "Climate-resilient wheat.",
      description_source_label: "Source: variety master data",
    },
    season: { name: "Rabi", month_range_label: "Oct – Mar" },
    farm: {
      name: "Mall 9 Bigha",
      area_label: "1.361 Acre",
      location_label: "Didawata, Jaipur",
    },
    dates: {
      sowing: {
        date: "2026-11-01",
        label: "1 Nov 2026",
        day_label: "Day 23 after sowing",
      },
      expected_harvest: {
        start: "2027-02-09",
        end: "2027-03-01",
        label: "9 Feb – 1 Mar 2027",
        in_label: "in about 77 days",
      },
      duration_label: "100–120 days",
    },
    stage: {
      id: 5,
      name: "Tillering",
      other_name: "कल्ले निकलना",
      sequence_label: "Growth stage 03",
      day_range_label: "20–45 days after sowing",
    },
    phase_label: null,
    progress: {
      done: 0,
      total: 3,
      percent: 0,
      label: "0 / 3 activities completed",
      due_now: 1,
      late: 1,
      due_late_label: "1 due now · 1 late",
    },
    ...overrides,
  };
}

function cropDetailsDialog(responses) {
  const runtime = hooks();
  const requests = [];
  const edits = [];
  const Component = load(
    feature + "smart-actions/crop-details/CropDetailsSmartActionDialog.tsx",
    {
      react: runtime.react,
      "next-intl": { useTranslations: translate },
      "@/actions/account/farm-crop-timeline": {
        getCropDetailsSmartAction: async (id) => {
          requests.push(id);
          return responses.shift();
        },
      },
      "@/icons": new Proxy({}, { get: (_, name) => name }),
      "../../../../crops/_components/CropUi": {
        CropNotice: "CropNotice",
        cropButton: "button",
        cropPrimary: "primary",
      },
      "../../../../_components/smart-actions/crop-details/CropDetailsContent":
        "CropDetailsContent",
      "../../../../_components/smart-actions/crop-details/CropDetailsSkeleton":
        "CropDetailsSkeleton",
      "../SmartActionShell": "SmartActionShell",
    },
  ).default;
  const props = {
    action: cropDetailsAction,
    activity: activity(8),
    timeline: timeline(),
    onClose: () => {},
    onEditCrop: () => edits.push("edit"),
  };
  return {
    requests,
    edits,
    render: () => runtime.render(Component, props),
  };
}
const footerButtons = (tree) =>
  nodes(tree.props.footer).filter((node) => node.type === "button");

test("Crop Details loads its payload behind a skeleton, retries after an error and shows Edit Crop only when the crop can be edited", async () => {
  const dialog = cropDetailsDialog([
    { success: false, message: "Could not load." },
    { success: true, message: "", data: cropDetailsPayload() },
  ]);
  let tree = dialog.render();
  assert.equal(tree.type, "SmartActionShell");
  assert.ok(find(tree, "CropDetailsSkeleton"));
  assert.equal(footerButtons(tree).length, 1);

  await tick();
  tree = dialog.render();
  const notice = find(tree, "CropNotice");
  assert.ok([notice.props.children].flat().includes("Could not load."));
  nodes(notice)
    .find((node) => node.type === "button")
    .props.onClick();
  dialog.render();
  await tick();
  tree = dialog.render();
  assert.deepEqual(dialog.requests, [8, 8]);
  assert.equal(find(tree, "CropDetailsContent").props.details.cycle.id, 41);
  const [edit, close] = footerButtons(tree);
  assert.ok([edit.props.children].flat().includes("editCrop"));
  assert.ok([close.props.children].flat().includes("close"));
  assert.match(edit.props.className, /min-h-11/);
  edit.props.onClick();
  assert.deepEqual(dialog.edits, ["edit"]);

  const locked = cropDetailsDialog([
    {
      success: true,
      message: "",
      data: cropDetailsPayload({
        cycle: {
          id: 41,
          status: "completed",
          status_label: "Completed",
          can_edit: false,
        },
      }),
    },
  ]);
  locked.render();
  await tick();
  const lockedTree = locked.render();
  assert.ok(find(lockedTree, "CropDetailsContent"));
  assert.equal(footerButtons(lockedTree).length, 1);
});

/** Renders function components so the text they produce can be checked. */
function expand(tree) {
  if (!tree || typeof tree !== "object") return tree;
  if (Array.isArray(tree)) return tree.map(expand);
  if (typeof tree.type === "function") return expand(tree.type(tree.props));
  return {
    ...tree,
    props: { ...tree.props, children: expand(tree.props?.children) },
  };
}
const textOf = (tree) =>
  tree === null || tree === undefined || typeof tree === "boolean"
    ? ""
    : typeof tree !== "object"
      ? String(tree)
      : Array.isArray(tree)
        ? tree.map(textOf).join("")
        : textOf(tree.props?.children);
const cropDetailsPart = (name) =>
  load(base + `_components/smart-actions/crop-details/${name}.tsx`, {
    "next-intl": { useTranslations: translate },
    "@/icons": new Proxy({}, { get: (_, icon) => icon }),
    "../../../crops/_components/CropUi": { CropImage: "CropImage" },
    "./CropDetailsSeed": "CropDetailsSeed",
    "./CropDetailsHero": "CropDetailsHero",
    "./CropDetailsDates": "CropDetailsDates",
    "./CropDetailsProgress": "CropDetailsProgress",
    "./CropDetailsFacts": "CropDetailsFacts",
    "./CropDetailsVariety": "CropDetailsVariety",
  }).default;

test("the shared Crop Details content shows API labels in design order, Not available for missing values and no variety box without a description", () => {
  const data = cropDetailsPayload();
  const Content = cropDetailsPart("CropDetailsContent");
  assert.deepEqual(
    nodes(Content({ details: data }))
      .slice(1)
      .map((node) => node.type),
    [
      "CropDetailsHero",
      "CropDetailsSeed",
      "CropDetailsDates",
      "CropDetailsProgress",
      "CropDetailsFacts",
      "CropDetailsVariety",
    ],
  );

  const Hero = cropDetailsPart("CropDetailsHero");
  const hero = textOf(
    Hero({
      crop: data.crop,
      cycle: data.cycle,
      variety: data.variety,
      season: data.season,
      farm: data.farm,
    }),
  );
  assert.match(hero, /Wheat.*गेहूँ/);
  assert.match(hero, /Active/);
  assert.match(hero, /DBW 370 · Rabi/);
  assert.match(hero, /Mall 9 Bigha · Didawata, Jaipur/);

  const Dates = cropDetailsPart("CropDetailsDates");
  const dates = textOf(expand(Dates({ dates: data.dates })));
  assert.match(dates, /Day 23 after sowing/);
  assert.match(dates, /in about 77 days/);
  assert.match(dates, /100–120 days/);
  const missingDates = textOf(
    expand(
      Dates({
        dates: { ...data.dates, expected_harvest: null, duration_label: null },
      }),
    ),
  );
  assert.equal(missingDates.match(/unavailable/g).length, 2);
  assert.doesNotMatch(missingDates, /varietyMaturity/);

  const Progress = cropDetailsPart("CropDetailsProgress");
  const progress = expand(
    Progress({ stage: data.stage, phaseLabel: null, progress: data.progress }),
  );
  const progressText = textOf(progress);
  assert.match(progressText, /Tillering · कल्ले निकलना/);
  assert.match(progressText, /Growth stage 03 · 20–45 days after sowing/);
  assert.match(progressText, /0 \/ 3 activities completed/);
  assert.match(progressText, /1 due now · 1 late/);
  const bar = nodes(progress).find(
    (node) => node.props?.role === "progressbar",
  );
  assert.equal(bar.props["aria-label"], "progress");
  assert.equal(bar.props["aria-valuenow"], 0);
  assert.equal(bar.props["aria-valuetext"], "0 / 3 activities completed");
  // Before sowing or after harvest, the phase shows in place of the stage.
  const phase = textOf(
    expand(
      Progress({
        stage: null,
        phaseLabel: "Before sowing",
        progress: { ...data.progress, due_late_label: null },
      }),
    ),
  );
  assert.match(phase, /currentStage.*Before sowing/);
  assert.doesNotMatch(phase, /due now/);

  const Facts = cropDetailsPart("CropDetailsFacts");
  const factCards = (props) =>
    nodes(Facts(props)).filter((node) => node.props?.facts);
  const labels = (card) => clone(card.props.facts.map((fact) => fact.label));
  const values = (card) => clone(card.props.facts.map((fact) => fact.value));
  const [location, cropCard, phone] = factCards({
    crop: data.crop,
    variety: data.variety,
    season: data.season,
    farm: data.farm,
    durationLabel: data.dates.duration_label,
  });
  assert.deepEqual(labels(location), ["farm", "area", "location"]);
  assert.deepEqual(labels(cropCard), ["crop", "variety", "season"]);
  // Phones get one list that also carries the duration.
  assert.match(phone.props.className, /sm:hidden/);
  assert.deepEqual(labels(phone), [
    "farm",
    "area",
    "location",
    "duration",
    "season",
  ]);
  assert.equal(
    values(cropCard)[2],
    'seasonWithMonths:{"season":"Rabi","months":"Oct – Mar"}',
  );
  const bare = factCards({
    crop: data.crop,
    variety: null,
    season: null,
    farm: { name: null, area_label: null, location_label: null },
    durationLabel: null,
  });
  assert.deepEqual(values(bare[1]), ["Wheat", "unavailable", "unavailable"]);
  assert.ok(values(bare[2]).every((value) => value === "unavailable"));

  const Variety = cropDetailsPart("CropDetailsVariety");
  const variety = textOf(
    Variety({ variety: data.variety, durationLabel: "100–120 days" }),
  );
  assert.match(variety, /Climate-resilient wheat\./);
  assert.match(variety, /maturityIn:\{"duration":"100–120 days"\}/);
  assert.match(variety, /Source: variety master data/);
  assert.equal(
    Variety({
      variety: { ...data.variety, description: null },
      durationLabel: "100–120 days",
    }),
    null,
  );
  assert.equal(Variety({ variety: null, durationLabel: null }), null);
});

test("the dialog and the page both get the scroll buttons and the scrollbar cursor on their scroll container", () => {
  for (const variant of ["dialog", "page"]) {
    const h = timelineHarness(timeline());
    let tree = h.render({ variant });
    const buttons = find(tree, "TimelineScrollButtons");
    assert.ok(buttons, variant);
    assert.equal(buttons.props.scroller, null);
    assert.equal(buttons.props.content, null);
    // The dialog body scrolls itself around a content wrapper; the page's
    // content is its root, inside its scrolling parent.
    const refs = nodes(tree).filter(
      (n) => n.type === "div" && typeof n.props.ref === "function",
    );
    const scroller = { name: "scroller" };
    const content = { name: "content", scrollParent: scroller };
    if (variant === "dialog") {
      assert.match(refs[0].props.className, /overflow-y-auto/);
      refs[0].props.ref(scroller);
      refs[1].props.ref(content);
    } else refs[0].props.ref(content);
    tree = h.render({ variant });
    const wired = find(tree, "TimelineScrollButtons");
    assert.equal(wired.props.scroller, scroller);
    assert.equal(wired.props.content, content);
    assert.match(
      wired.props.className,
      variant === "dialog" ? /\babsolute\b/ : /\bfixed\b/,
    );
    assert.equal(h.cursorTargets.at(-1), scroller);
  }
});

test("Go to current clears hiding filters, opens, smoothly scrolls to and briefly highlights the current activity", () => {
  const frames = [];
  const timers = [];
  const scrolled = [];
  const h = timelineHarness(
    timeline(),
    {},
    {
      requestAnimationFrame: (fn) => frames.push(fn),
      setTimeout: (fn, ms) => timers.push([fn, ms]),
      clearTimeout: () => {},
      document: {
        getElementById: (id) => ({
          scrollIntoView: (options) => scrolled.push([id, clone(options)]),
        }),
      },
    },
  );
  const runFrames = () => frames.splice(0).forEach((fn) => fn());
  let tree = h.render();
  runFrames();
  // The on-load scroll is the same effect and stays an instant jump.
  assert.deepEqual(scrolled, [
    ["timeline-activity-9", { block: "start", behavior: "auto" }],
  ]);
  let toolbar = find(tree, "TimelineToolbar");
  assert.equal(toolbar.props.hasCurrent, true);
  toolbar.props.onCollapseAll();
  toolbar.props.onFilters({ search: "", status: "late", category: "all" });
  find(h.render(), "TimelineToolbar").props.onGoToCurrent();
  tree = h.render();
  toolbar = find(tree, "TimelineToolbar");
  assert.deepEqual(clone(toolbar.props.filters), {
    search: "",
    status: "all",
    category: "all",
  });
  assert.equal(
    find(tree, "TimelineRail").props.isSectionOpen("growth_stage:5"),
    true,
  );
  const actions = find(tree, "Provider").props.value;
  assert.equal(actions.isOpen(9), true);
  assert.equal(actions.isHighlighted(9), true);
  assert.equal(actions.isHighlighted(8), false);
  runFrames();
  assert.deepEqual(scrolled.at(-1), [
    "timeline-activity-9",
    { block: "start", behavior: "smooth" },
  ]);
  const highlight = timers.find(([, ms]) => ms === 1500);
  assert.ok(highlight);
  highlight[0]();
  assert.equal(
    find(h.render(), "Provider").props.value.isHighlighted(9),
    false,
  );

  // Filters that already show the current activity are kept.
  const kept = { search: "", status: "in_progress", category: "all" };
  find(h.render(), "TimelineToolbar").props.onFilters(kept);
  find(h.render(), "TimelineToolbar").props.onGoToCurrent();
  assert.deepEqual(
    clone(find(h.render(), "TimelineToolbar").props.filters),
    kept,
  );
});

test("without an In progress activity the first due one is current, and with neither Go to current is unavailable", () => {
  const due = timeline();
  due.sections[1].activities[1] = activity(9, { start_date: "2026-11-25" });
  const h = timelineHarness(due);
  find(h.render(), "TimelineToolbar").props.onGoToCurrent();
  assert.equal(find(h.render(), "Provider").props.value.isHighlighted(8), true);

  const none = timeline();
  for (const section of none.sections)
    section.activities = section.activities.map((item) =>
      activity(item.id, { time_state: "upcoming", status: "pending" }),
    );
  const idle = timelineHarness(none);
  const toolbar = find(idle.render(), "TimelineToolbar");
  assert.equal(toolbar.props.hasCurrent, false);
  toolbar.props.onGoToCurrent();
  const actions = find(idle.render(), "Provider").props.value;
  assert.equal(
    [7, 8, 9].some((id) => actions.isHighlighted(id)),
    false,
  );
});

test("the toolbar has icon-only Expand/Collapse all with tooltips and a labelled Go to current after them", () => {
  const Toolbar = load(feature + "TimelineToolbar.tsx", {
    react: { useId: () => "no-current" },
    "next-intl": { useTranslations: translate },
    "@/icons": new Proxy({}, { get: (_, name) => name }),
    "@/utils": { cn: (...classes) => classes.filter(Boolean).join(" ") },
    "../../crops/_components/CropUi": { cropButton: "btn", cropControl: "ctl" },
    "@/components/common/Tooltip": "Tooltip",
  }).default;
  const onGoToCurrent = () => {};
  const render = (hasCurrent) =>
    nodes(
      Toolbar({
        filters: { search: "", status: "all", category: "all" },
        categories: [],
        view: "stages",
        hasCurrent,
        onFilters: () => {},
        onView: () => {},
        onExpandAll: () => {},
        onCollapseAll: () => {},
        onGoToCurrent,
      }),
    ).filter((n) => n.type === "Tooltip");
  const [expand, collapse, current] = render(true);
  for (const [tip, label, icon] of [
    [expand, "expandAll", "ChevronsUpDownIcon"],
    [collapse, "collapseAll", "ChevronsDownUpIcon"],
  ]) {
    assert.equal(tip.props.content, label);
    const button = tip.props.children;
    assert.equal(button.type, "button");
    assert.equal(button.props["aria-label"], label);
    assert.equal(button.props.title, undefined);
    assert.equal(button.props.children.type, icon);
  }
  // Go to current has a visible label, so it only gets a tooltip when unavailable.
  assert.equal(current.props.content, null);
  const button = current.props.children;
  const children = [button.props.children].flat();
  assert.equal(children[0].type, "CrosshairIcon");
  assert.ok(children.includes("goToCurrent"));
  assert.equal(button.props["aria-disabled"], false);
  assert.equal(button.props["aria-describedby"], undefined);
  assert.equal(button.props.onClick, onGoToCurrent);

  const unavailable = render(false).at(-1);
  assert.equal(unavailable.props.content, "noCurrent");
  assert.equal(unavailable.props.id, "no-current");
  assert.equal(unavailable.props.children.props["aria-disabled"], true);
  assert.equal(
    unavailable.props.children.props["aria-describedby"],
    "no-current",
  );
  assert.equal(unavailable.props.children.props.onClick, undefined);
});

test("the scroll buttons stay in place, are disabled where they cannot scroll, page one screen from the target, and use one scroll listener", () => {
  const runtime = hooks();
  const frames = [];
  const timers = [];
  const observed = [];
  let resized;
  class ResizeObserver {
    constructor(fn) {
      resized = fn;
    }
    observe(element) {
      observed.push(element);
    }
    disconnect() {
      observed.length = 0;
    }
  }
  const Buttons = load(
    feature + "TimelineScrollButtons.tsx",
    {
      react: runtime.react,
      "next-intl": { useTranslations: translate },
      "@/icons": new Proxy({}, { get: (_, name) => name }),
      "@/utils": { cn: (...classes) => classes.filter(Boolean).join(" ") },
      "./timelineScroll": {
        scrollBehavior: () => "smooth",
        scrollEventTarget: (element) => element,
      },
      "@/components/common/Tooltip": "Tooltip",
    },
    {
      requestAnimationFrame: (fn) => frames.push(fn),
      cancelAnimationFrame: () => {},
      setTimeout: (fn) => timers.push(fn),
      clearTimeout: () => {},
      ResizeObserver,
    },
  ).default;
  const listeners = [];
  const scrolls = [];
  const scroller = {
    scrollTop: 0,
    scrollHeight: 2000,
    clientHeight: 600,
    addEventListener: (type, fn, options) =>
      listeners.push([type, fn, options]),
    removeEventListener: (type, fn) =>
      listeners.splice(
        listeners.findIndex(([t, f]) => t === type && f === fn),
        1,
      ),
    scrollTo: (options) => scrolls.push(clone(options)),
  };
  const content = { name: "content" };
  const props = { scroller, content, className: "absolute" };
  const render = () => runtime.render(Buttons, props);
  // The rendered <button> inside each RoundButton's tooltip.
  const element = (tree, label) => {
    const round = nodes(tree).find((n) => n.props?.label === label);
    return round.type(round.props).props.children;
  };
  const labels = ["previousPage", "nextPage", "scrollToTop"];
  const disabled = (tree) =>
    labels.map((label) => element(tree, label).props["aria-disabled"]);
  const press = (label) => element(render(), label).props.onClick?.();
  const scrollTo = (top) => {
    scroller.scrollTop = top;
    listeners[0][1]();
  };
  const settle = () => timers.splice(0).forEach((fn) => fn());

  assert.equal(render(), null);
  // One passive scroll listener and one ResizeObserver on scroller and content.
  assert.deepEqual(
    listeners.map(([type, , options]) => [type, options.passive]),
    [["scroll", true]],
  );
  assert.equal(observed.length, 2);
  assert.equal(observed[0], scroller);
  assert.equal(observed[1], content);
  frames.splice(0).forEach((fn) => fn());

  // At the top all three show in a fixed column; Previous and Top are disabled.
  let tree = render();
  assert.deepEqual(
    nodes(tree)
      .filter((n) => n.props?.label)
      .map((n) => n.props.label),
    labels,
  );
  assert.deepEqual(disabled(tree), [true, false, true]);
  assert.match(tree.props.className, /pointer-events-none/);
  assert.match(tree.props.className, /\babsolute\b/);
  press("previousPage");
  press("scrollToTop");
  assert.deepEqual(scrolls, [], "disabled buttons do nothing");

  // One visible screen less 48 px; a quick second click pages on from the target.
  press("nextPage");
  press("nextPage");
  assert.deepEqual(scrolls, [
    { top: 552, behavior: "smooth" },
    { top: 1104, behavior: "smooth" },
  ]);
  scrollTo(552);
  assert.deepEqual(disabled(render()), [false, false, false]);
  // Clamped at the bottom, where Next page is disabled.
  press("nextPage");
  assert.equal(scrolls.at(-1).top, 1400);
  scrollTo(1400);
  settle();
  assert.deepEqual(disabled(render()), [false, true, false]);
  const count = scrolls.length;
  press("nextPage");
  assert.equal(scrolls.length, count);
  press("previousPage");
  assert.equal(scrolls.at(-1).top, 848);
  scrollTo(100);
  settle();
  press("previousPage");
  assert.equal(scrolls.at(-1).top, 0);
  scrollTo(700);
  settle();
  press("scrollToTop");
  assert.deepEqual(scrolls.at(-1), { top: 0, behavior: "smooth" });

  // Each is a real labelled button with a side tooltip that keeps focus on press;
  // disabled ones stay focusable (aria-disabled) and lose the hover colour.
  scrollTo(0);
  tree = render();
  for (const [label, icon, off] of [
    ["previousPage", "ChevronUpIcon", true],
    ["nextPage", "ChevronDownIcon", false],
    ["scrollToTop", "ArrowUpToLineIcon", true],
  ]) {
    const round = nodes(tree).find((n) => n.props?.label === label);
    const tip = round.type(round.props);
    assert.equal(tip.type, "Tooltip");
    assert.equal(tip.props.content, label);
    assert.equal(tip.props.side, "start");
    const button = tip.props.children;
    assert.equal(button.type, "button");
    assert.equal(button.props.type, "button");
    assert.equal(button.props.disabled, undefined);
    assert.equal(button.props["aria-disabled"], off);
    assert.equal(button.props["aria-label"], label);
    assert.match(button.props.className, /rounded-full/);
    assert.match(button.props.className, /size-12/);
    assert.match(button.props.className, /bg-success-700/);
    assert.match(button.props.className, /focus-visible:outline-2/);
    if (off) {
      assert.match(button.props.className, /opacity-40/);
      assert.match(button.props.className, /cursor-not-allowed/);
      assert.doesNotMatch(button.props.className, /hover:bg-success-800/);
    } else assert.match(button.props.className, /hover:bg-success-800/);
    assert.equal(button.props.children.type, icon);
    let prevented = false;
    button.props.onMouseDown({ preventDefault: () => (prevented = true) });
    assert.equal(prevented, true);
  }

  // Content changes are seen without a scroll event.
  scrollTo(1400);
  scroller.scrollHeight = 3000;
  resized();
  assert.deepEqual(disabled(render()), [false, false, false]);
  // A timeline that fits without scrolling shows no buttons.
  scroller.scrollTop = 0;
  scroller.scrollHeight = 600;
  resized();
  assert.equal(render(), null);
  assert.equal(listeners.length, 1);
  runtime.cleanup();
  assert.equal(listeners.length, 0);
  assert.equal(observed.length, 0);
});

test("scrolling respects reduced motion and the page scrolls in its nearest scrolling parent", () => {
  let reduced = false;
  const main = { style: "auto", parentElement: null };
  const wrapper = { style: "visible", parentElement: main };
  const scroll = load(
    feature + "timelineScroll.ts",
    {},
    {
      window: { matchMedia: () => ({ matches: reduced }) },
      getComputedStyle: (node) => ({ overflowY: node.style }),
      document: { scrollingElement: "document", documentElement: "root" },
    },
  );
  assert.equal(scroll.scrollBehavior(), "smooth");
  reduced = true;
  assert.equal(scroll.scrollBehavior(), "auto");
  assert.equal(scroll.scrollParent({ parentElement: wrapper }), main);
  main.style = "hidden";
  assert.equal(scroll.scrollParent({ parentElement: wrapper }), "document");
});

test("the scrollbar cursor is a pointer over the scrollbar, grabbing while pressed, and off on touch-only devices", () => {
  let hover = true;
  const windowListeners = {};
  const effects = [];
  const useScrollbarCursor = load(
    feature + "useScrollbarCursor.ts",
    { react: { useEffect: (fn) => effects.push(fn) } },
    {
      window: {
        matchMedia: () => ({ matches: hover }),
        addEventListener: (type, fn) => (windowListeners[type] = fn),
        removeEventListener: (type) => delete windowListeners[type],
      },
    },
  ).default;
  const listeners = {};
  // A 300 px wide scroller at x = 100 with a 6 px scrollbar at its end.
  const element = {
    style: { cursor: "" },
    scrollHeight: 1000,
    clientHeight: 400,
    clientWidth: 294,
    clientLeft: 0,
    getBoundingClientRect: () => ({ left: 100 }),
    addEventListener: (type, fn) => (listeners[type] = fn),
    removeEventListener: (type) => delete listeners[type],
  };
  useScrollbarCursor(element);
  const cleanup = effects.pop()();
  const at = (clientX, target = element) => ({ target, clientX, button: 0 });
  listeners.mousemove(at(397));
  assert.equal(element.style.cursor, "pointer");
  listeners.mousemove(at(150));
  assert.equal(element.style.cursor, "");
  // Content children keep their normal cursor.
  listeners.mousemove(at(397, {}));
  assert.equal(element.style.cursor, "");
  listeners.mousedown(at(150));
  assert.equal(element.style.cursor, "");
  listeners.mousedown(at(397));
  assert.equal(element.style.cursor, "grabbing");
  listeners.mousemove(at(150));
  assert.equal(element.style.cursor, "grabbing");
  windowListeners.mouseup();
  assert.equal(element.style.cursor, "");
  listeners.mousemove(at(397));
  listeners.mouseleave();
  assert.equal(element.style.cursor, "");
  // A right-to-left layout puts the scrollbar at the start.
  element.clientLeft = 6;
  listeners.mousemove(at(103));
  assert.equal(element.style.cursor, "pointer");
  element.scrollHeight = 400;
  listeners.mousemove(at(103));
  assert.equal(element.style.cursor, "");
  cleanup();
  assert.deepEqual(Object.keys(listeners), []);
  assert.deepEqual(Object.keys(windowListeners), []);

  hover = false;
  useScrollbarCursor(element);
  assert.equal(effects.pop()(), undefined);
  assert.deepEqual(Object.keys(listeners), []);
});

test("a crop without a timeline shows the empty state and the generate fallback for active crops", async () => {
  const empty = timeline({
    generated: false,
    can_generate: true,
    sections: [],
    stats: { ...timeline().stats, activities: 0 },
  });
  const h = timelineHarness(empty, {
    generateCropTimeline: async () => ({
      success: true,
      data: timeline({ alert: { show: true } }),
    }),
  });
  const state = find(h.render(), "TimelineEmptyState");
  assert.ok(state);
  assert.equal(find(h.render(), "TimelineSummary"), undefined);
  state.props.onGenerate();
  const loader = find(h.render(), "LogoScanLoader");
  assert.deepEqual(
    [loader.props.title, loader.props.description],
    ["generating.title", "generating.description"],
  );
  await tick();
  const tree = h.render();
  assert.ok(find(tree, "TimelineReadyAlert"));
  assert.deepEqual(h.workspace, [["refresh"]]);
});

function wizard(status) {
  const runtime = hooks();
  const generated = [];
  const server = {
    id: 41,
    farm: { id: 8 },
    revision: 12,
    status,
    next_step: 3,
    completed_step: 2,
    can_finalize: true,
    has_pending_edit: status === "active",
    wizard_progress: {
      crop_selection: "completed",
      boundary: "completed",
      review_save: "pending",
    },
  };
  const deps = {
    react: runtime.react,
    "next-intl": { useTranslations: () => (key) => key },
    "react-hot-toast": { success: () => {}, error: () => {} },
    "@headlessui/react": Object.fromEntries(
      [
        "Dialog",
        "DialogBackdrop",
        "DialogPanel",
        "DialogTitle",
        "Description",
      ].map((name) => [name, name]),
    ),
    "@/actions/account/farm-crops": {
      getFarmerCrop: async () => ({ success: true, data: server }),
      getCropReview: async () => ({ success: true, data: server }),
      finalizeFarmerCrop: async () => ({
        success: true,
        data: { ...server, status: "active" },
      }),
    },
    "@/icons": new Proxy({}, { get: (_, name) => name }),
    "./CropUi": {
      CropNotice: "Notice",
      cropButton: "button",
      cropPrimary: "primary",
    },
    "./CropWizardStepper": {
      default: "Stepper",
      cropSteps: ["crop_selection", "boundary", "review_save"],
    },
  };
  for (const name of [
    "CropSelectionStep",
    "CropBoundaryStep",
    "CropReviewStep",
    "CropConfirmDialog",
  ])
    deps[`./${name}`] = name;
  const Component = load(
    base + "crops/_components/CropWizardDialog.tsx",
    deps,
  ).default;
  const props = {
    id: 41,
    onClose: () => {},
    onChanged: () => {},
    onSaved: () => {},
    onGenerateTimeline: (id) => generated.push(id),
  };
  return {
    generated,
    render: () => runtime.render(Component, props),
  };
}
const submitLabel = (tree) =>
  [
    nodes(tree).find((n) => n.type === "button" && n.props.type === "submit")
      .props.children,
  ]
    .flat()
    .find((child) => typeof child === "string");

test("the wizard shows Save & Generate only in add mode and Edit keeps Update Crop without touching the timeline", async () => {
  for (const [status, label, generates] of [
    ["draft", "saveCrop", true],
    ["active", "updateCrop", false],
  ]) {
    const h = wizard(status);
    h.render();
    await tick();
    h.render();
    await tick();
    const tree = h.render();
    assert.equal(submitLabel(tree), label);
    await find(tree, "CropReviewStep").props.onFinalize(12);
    assert.deepEqual(h.generated, generates ? [41] : []);
  }
});

test("the timeline page is a full-page workspace that keeps Crop Manager active", () => {
  const config = load(base + "_config/accountModules.ts", {
    "@/icons": new Proxy({}, { get: (_, name) => name }),
  });
  const route = config.resolveAccountRoute("/account/crop-timeline/41");
  assert.deepEqual(clone(route), {
    mode: "full-page",
    activeModule: "crop-manager",
    titleKey: "modules.crop-manager",
  });
  assert.equal(config.resolveAccountRoute("/account/crops").mode, "panel");
  assert.equal(
    config.resolveAccountRoute("/account/crop-timelines/41").activeModule,
    null,
  );
});

test("English/Hindi timeline messages match and keep their placeholders", () => {
  const read = (locale) =>
    JSON.parse(
      fs.readFileSync(path.join("src/messages", `${locale}.json`), "utf8"),
    );
  const flatten = (object, prefix = "") =>
    Object.entries(object).flatMap(([key, value]) =>
      typeof value === "object"
        ? flatten(value, `${prefix}${key}.`)
        : [[`${prefix}${key}`, value]],
    );
  const en = Object.fromEntries(flatten(read("en").farmerCropTimeline));
  const hi = Object.fromEntries(flatten(read("hi").farmerCropTimeline));
  assert.deepEqual(Object.keys(hi).sort(), Object.keys(en).sort());
  const placeholders = (text) =>
    [...text.matchAll(/\{(\w+)/g)].map((match) => match[1]).sort();
  for (const key of Object.keys(en))
    assert.deepEqual(placeholders(hi[key]), placeholders(en[key]), key);
  for (const [key, english, hindi] of [
    ["scrollToTop", "Scroll to top", "ऊपर जाएँ"],
    ["previousPage", "Previous page", "पिछला भाग"],
    ["nextPage", "Next page", "अगला भाग"],
    ["toolbar.goToCurrent", "Go to current", "वर्तमान पर जाएँ"],
    ["toolbar.noCurrent", "No current activity", "कोई वर्तमान गतिविधि नहीं"],
  ]) {
    assert.equal(en[key], english, key);
    assert.equal(hi[key], hindi, key);
  }
  for (const key of [
    "updateCrop",
    "viewTimeline",
    "timelineNotGenerated",
    "generateTimeline",
    "lockedSelection",
    "sowingShiftNote",
  ]) {
    assert.ok(read("en").farmerCrops[key], key);
    assert.ok(read("hi").farmerCrops[key], key);
  }
  assert.equal(read("en").farmerCrops.timelineUnavailable, undefined);
});

test("cancelled crops can be deleted permanently after confirmation; drafts and active crops keep their actions", async () => {
  const deleted = [];
  const notices = [];
  let removed = 0;
  const Confirm = load(base + "crops/_components/CropDeleteConfirm.tsx", {
    react: {
      useRef: (value) => ({ current: value }),
      useState: (value) => [value, () => {}],
    },
    "next-intl": { useTranslations: () => (key) => key },
    "react-hot-toast": {
      success: (message) => notices.push(["success", message]),
      error: (message) => notices.push(["error", message]),
    },
    "@/actions/account/farm-crops": {
      deleteFarmerCrop: async (id) => {
        deleted.push(id);
        return {
          success: true,
          message: "Crop removed from active cultivation.",
        };
      },
    },
    "./CropConfirmDialog": "CropConfirmDialog",
  }).default;
  const dialog = (status) =>
    Confirm({
      crop: { id: 41, name: "Wheat", status },
      onClose: () => {},
      onRemoved: () => removed++,
    });
  assert.equal(dialog("draft").props.confirmLabel, "deleteDraft");
  assert.equal(dialog("active").props.confirmLabel, "cancelCrop");
  const cancelled = dialog("cancelled");
  assert.equal(cancelled.props.title, "deleteCrop");
  // Permanent deletions use the red confirm button; cancelling keeps the green one.
  assert.equal(cancelled.props.danger, true);
  assert.equal(dialog("draft").props.danger, true);
  assert.equal(dialog("active").props.danger, false);
  assert.equal(cancelled.props.description, "deleteCropDescription");
  // Nothing is deleted until the farmer confirms.
  assert.deepEqual(deleted, []);
  await cancelled.props.onConfirm();
  assert.deepEqual(deleted, [41]);
  assert.equal(removed, 1);
  assert.deepEqual(notices, [["success", "cropDeleted"]]);
  const item = fs.readFileSync(
    base + "crops/_components/CropListItem.tsx",
    "utf8",
  );
  assert.match(item, /editable \|\| crop\.status === "cancelled"/);
});
