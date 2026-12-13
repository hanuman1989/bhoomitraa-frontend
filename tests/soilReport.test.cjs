const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

const base = "src/app/[locale]/(account)/account/(protected)/";
const folder = base + "_components/smart-actions/soil-report/";
const target = { type: "activity", id: 8 };
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => {
  for (let i = 0; i < 8; i++) await tick();
};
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

/** A tiny hook runtime: state, refs, ids, effects and effect events. */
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
    useId() {
      const i = cursor++;
      return (slots[i] ??= { id: `id${i}` }).id;
    },
    useEffectEvent(fn) {
      const slot = (slots[cursor++] ??= {});
      slot.fn = fn;
      return (slot.call ??= (...args) => slot.fn(...args));
    },
    useEffect(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps))
        queue.push(() => {
          slots[i]?.cleanup?.();
          slots[i] = { deps, run: fn, cleanup: fn() };
        });
    },
  };
  return {
    react,
    /** Runs every effect again, as React does in development. */
    replayEffects() {
      for (const slot of slots)
        if (slot?.run) {
          slot.cleanup?.();
          slot.cleanup = slot.run();
        }
    },
    /** Runs the effect cleanups, as React does when the screen closes. */
    unmount() {
      for (const slot of slots) slot?.cleanup?.();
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

/** Hooks for rendering a tree once, without updates. */
const staticReact = {
  useState: (initial) => [
    typeof initial === "function" ? initial() : initial,
    () => {},
  ],
  useId: () => "id",
  useEffect: () => {},
};

function nodes(tree) {
  return !tree || typeof tree !== "object"
    ? []
    : Array.isArray(tree)
      ? tree.flatMap(nodes)
      : [tree, ...nodes(tree.props?.children)];
}
const find = (tree, type) => nodes(tree).find((node) => node.type === type);
const findAll = (tree, type) =>
  nodes(tree).filter((node) => node.type === type);
/** Components found by their function name. */
const named = (tree, name) =>
  nodes(tree).filter((node) => node.type?.name === name);
const textOf = (tree) =>
  tree === null || tree === undefined || typeof tree === "boolean"
    ? ""
    : typeof tree !== "object"
      ? String(tree)
      : Array.isArray(tree)
        ? tree.map(textOf).join("")
        : textOf(tree.props?.children);
/** Renders every component of the tree (they only use staticReact). */
function expand(tree) {
  if (!tree || typeof tree !== "object") return tree;
  if (Array.isArray(tree)) return tree.map(expand);
  if (typeof tree.type === "function") return expand(tree.type(tree.props));
  return {
    ...tree,
    props: { ...tree.props, children: expand(tree.props?.children) },
  };
}
const buttons = (tree) => findAll(tree, "button");
const button = (tree, label) =>
  buttons(tree).find((node) => textOf(node).includes(label));

const translator = (key, params) =>
  params ? `${key}:${JSON.stringify(params)}` : key;
const intl = { useTranslations: () => translator };
const icons = new Proxy({}, { get: (_, name) => name });
/** useReportText for an English interface. */
const reportText = { main: (text) => text?.en ?? "", hindi: false };
const textModule = { useReportText: () => reportText };
const cropUi = {
  CropImage: "CropImage",
  CropNotice: "CropNotice",
  cropButton: "button",
  cropPrimary: "primary",
};

/**
 * Every soil-report module, loaded on first use with its real siblings; the
 * parts outside the folder are stubbed. `extra` replaces a sibling.
 */
function reportModules(react = staticReact, extra = {}, globals = {}) {
  const deps = {
    react,
    "next-intl": intl,
    "@/icons": icons,
    "@/components/common/Tooltip": "Tooltip",
    "../../../crops/_components/CropUi": cropUi,
    ...extra,
  };
  const cache = {};
  for (const file of fs.readdirSync(folder)) {
    const name = `./${file.replace(/\.tsx?$/, "")}`;
    if (!Object.hasOwn(deps, name))
      Object.defineProperty(deps, name, {
        enumerable: true,
        get: () => (cache[name] ??= load(folder + file, deps, globals)),
      });
  }
  return (name) => deps[`./${name}`];
}
const component = (name, react) => reportModules(react)(name).default;

const both = (en, hi = `${en} (hi)`) => ({ en, hi });

/** The backend's v4 example responses (docs/soil-report/v4/examples). */
const examples = "docs/soil-report/v4/examples/";
const example = (name) =>
  clone(JSON.parse(fs.readFileSync(`${examples}${name}.json`, "utf8")));
const reportOf = (mode) => example(`report-${mode}`).data;
const summaryOf = (mode) => example(`summary-${mode}`);
const modes = ["assessment", "soil-test", "combined", "none"];

/** A saved report (the combined example), as the hook tests use it. */
function report(overrides = {}) {
  return { ...reportOf("combined"), id: 7, assessment_id: 31, ...overrides };
}
const live = {
  id: null,
  assessment_id: null,
  version_label: "live",
  revision: null,
  can_regenerate: false,
  actions: { soil_test: "view", assessment: "do", update: "refresh" },
};

/** Hand-built: a group of five products of which three show. */
const product = (id, name) => ({
  fertilizer_id: id,
  name: both(name),
  image_url: null,
  gives: "N",
  also_gives: [],
  also_gives_label: null,
  amount: null,
  amount_label: both("Amount: ask expert"),
});
const fiveProducts = {
  nutrient: "N",
  label: both("For Nitrogen (N)"),
  choice: "any_one",
  items: [
    product(1, "Urea"),
    product(2, "Neem coated urea"),
    product(3, "DAP"),
    product(4, "Ammonium sulphate"),
    product(5, "Calcium ammonium nitrate"),
  ],
  visible_count: 3,
  more_label: both("See 2 more options", "और 2 विकल्प देखें"),
};

/** Hand-built: a treatment whose How to do it has steps and precautions. */
function howToTreatment() {
  return {
    ...reportOf("combined").treatments["2"],
    how_to: {
      guidance: both("1. Take a sample.\n2. Send it to the lab."),
      precautions: both("Wear gloves.\nKeep away from children."),
      image_urls: ["/storage/treatments/gypsum.jpg"],
    },
  };
}

/** Hand-built: the notices the examples never carry. */
const notices = {
  update_notice: both("Update the report to see the full report."),
  newer_evidence_available: true,
  newer_evidence_notice: both("New soil test results are available."),
  older_notice: both("This is an older report."),
  latest_report: { assessment_id: 40, report_id: 12 },
};

test("the shared soil report components are presentational: no fetching, server actions, timeline types or dialog frame", () => {
  for (const file of fs.readdirSync(folder)) {
    const source = fs.readFileSync(folder + file, "utf8");
    assert.doesNotMatch(source, /\bfetch\(|apiRequest|@\/lib\/apis/, file);
    assert.doesNotMatch(
      source,
      /crop-timeline\/|TimelineDialogShell|TimelineActivity|TimelineSmartAction|CropTimelineData|@headlessui/,
      file,
    );
    // Theme tokens only, and logical properties for right-to-left languages.
    assert.doesNotMatch(source, /#[0-9a-fA-F]{3,6}\b/, file);
    assert.doesNotMatch(
      source,
      /\b(ml|mr|pl|pr|left|right|border-l|border-r|rounded-l|rounded-r)-|text-(left|right)\b/,
      file,
    );
    // Only the hook calls the server actions.
    if (file !== "useSoilReport.ts")
      assert.doesNotMatch(source, /@\/actions\//, file);
    // The API gives the order: never iterate the treatments map.
    assert.doesNotMatch(
      source,
      /Object\.(values|keys|entries)\([^)]*treatments/,
      file,
    );
  }
});

test("no v1–v3 report pieces are left: components, types and message keys", () => {
  for (const file of [
    "SoilReportBasis.tsx",
    "SoilReportDetails.tsx",
    "SoilReportTreatments.tsx",
    "SoilReportWhatToDo.tsx",
    "SoilReportProblemSection.tsx",
    "SoilReportSoilCondition.tsx",
    "SoilReportNextActions.tsx",
  ])
    assert.equal(fs.existsSync(folder + file), false, file);
  const types = fs.readFileSync("src/types/account/cropTimeline.ts", "utf8");
  assert.doesNotMatch(
    types,
    /SoilReportSections|SoilReportWhatToDo|SoilReportAdvisory|SoilReportPlanColumn|locked_label|top_findings|findings_count|treatments_available/,
  );
  for (const lang of ["en", "hi"]) {
    const keys = Object.keys(
      require(`../src/messages/${lang}.json`).farmerCropTimeline.smartActions
        .soilReport,
    );
    for (const old of [
      "planTitle",
      "countFindings",
      "fertilizerStates",
      "soilTestRows",
      "titleOther",
      "seeWhatToDo",
    ])
      assert.equal(keys.includes(old), false, `${lang} ${old}`);
  }
});

test("the report messages match in English and Hindi, placeholders included", () => {
  const flat = (value, prefix = "") =>
    Object.entries(value).flatMap(([key, item]) =>
      typeof item === "string"
        ? [[prefix + key, item]]
        : flat(item, `${prefix}${key}.`),
    );
  const [en, hi] = ["en", "hi"].map(
    (lang) =>
      new Map(
        flat(
          require(`../src/messages/${lang}.json`).farmerCropTimeline
            .smartActions.soilReport,
        ),
      ),
  );
  assert.deepEqual([...en.keys()].sort(), [...hi.keys()].sort());
  const names = (text) =>
    [...text.matchAll(/\{(\w+)/g)].map((match) => match[1]).sort();
  for (const [key, text] of en)
    assert.deepEqual(names(hi.get(key)), names(text), key);
  assert.equal(en.get("textLanguage"), "en");
  assert.equal(hi.get("textLanguage"), "hi");
});

test("report texts show one language: Hindi in Hindi, English when the Hindi is missing", () => {
  const textIn = (language) =>
    load(folder + "soilReportText.ts", {
      "next-intl": { useTranslations: () => () => language },
    }).useReportText();
  const hindi = textIn("hi");
  assert.equal(hindi.hindi, true);
  assert.equal(hindi.main(both("Wheat", "गेहूं")), "गेहूं");
  assert.equal(hindi.main({ en: "Wheat", hi: "" }), "Wheat");
  assert.equal(hindi.main(null), "");
  assert.equal(textIn("en").main(both("Wheat", "गेहूं")), "Wheat");
});
const assessment = (assessmentId = 31) => ({
  kind: "assessment",
  target,
  assessmentId,
});
const actionNames = [
  "getSoilReport",
  "generateSoilReport",
  "regenerateSoilReport",
  "getSoilHealthReport",
  "updateSoilHealthReport",
];

function reportHook(responses, start, source = assessment()) {
  const runtime = hooks();
  const calls = [];
  const created = [];
  const toasts = [];
  const respond =
    (name) =>
    async (...args) => {
      calls.push([name, ...args]);
      const next = responses[name].shift();
      return typeof next === "function" ? next() : next;
    };
  const { useSoilReport } = load(folder + "useSoilReport.ts", {
    react: runtime.react,
    "next-intl": intl,
    "react-hot-toast": {
      success: (message) => toasts.push(["success", message]),
      error: (message) => toasts.push(["error", message]),
    },
    "@/actions/account/farm-crop-timeline": Object.fromEntries(
      actionNames.map((name) => [name, respond(name)]),
    ),
  });
  const props = {
    source,
    start,
    onCreated: (value) => created.push(value.id),
  };
  return {
    calls,
    created,
    toasts,
    replayEffects: runtime.replayEffects,
    render: (extra = {}) =>
      runtime.render(useSoilReport, { ...props, ...extra }),
  };
}

test("useSoilReport loads the report once, even when effects run twice", async () => {
  const hook = reportHook(
    { getSoilReport: [{ success: true, message: "", data: report() }] },
    { mode: "load" },
  );
  assert.equal(hook.render().state.status, "loading");
  hook.replayEffects();
  await settle();
  const result = hook.render();
  assert.equal(result.state.status, "ready");
  assert.equal(result.state.report.id, 7);
  assert.deepEqual(clone(hook.calls), [["getSoilReport", target, 31]]);
  assert.deepEqual(hook.created, []);
});

test("after a failed Save the screen offers Try again: Preparing, then the report, created once", async () => {
  const hook = reportHook(
    {
      generateSoilReport: [
        { success: false, message: "" },
        { success: true, message: "Soil report created.", data: report() },
      ],
    },
    { mode: "failed", message: "We could not prepare the soil report." },
  );
  let result = hook.render();
  assert.deepEqual(clone(result.state), {
    status: "createFailed",
    message: "We could not prepare the soil report.",
  });
  // Nothing is requested until the farmer asks.
  await settle();
  assert.deepEqual(hook.calls, []);

  result.create();
  result = hook.render();
  assert.equal(result.state.status, "preparing");
  assert.equal(result.working, true);
  // A second click while preparing does nothing.
  result.create();
  await settle();
  result = hook.render();
  assert.deepEqual(clone(result.state), {
    status: "createFailed",
    message: "createFailed",
  });
  assert.equal(hook.calls.length, 1);

  result.create();
  hook.render();
  await settle();
  result = hook.render();
  assert.equal(result.state.status, "ready");
  assert.deepEqual(clone(hook.calls), [
    ["generateSoilReport", target, 31],
    ["generateSoilReport", target, 31],
  ]);
  assert.deepEqual(hook.created, [7]);
});

test("a failed load offers Retry, and a late answer for an older request is ignored", async () => {
  let release;
  const late = new Promise((resolve) => (release = resolve));
  const hook = reportHook(
    {
      getSoilReport: [
        { success: false, message: "Network down." },
        () => late,
        { success: true, message: "", data: report({ id: 8 }) },
      ],
    },
    { mode: "load" },
  );
  hook.render();
  await settle();
  let result = hook.render();
  assert.deepEqual(clone(result.state), {
    status: "loadFailed",
    message: "Network down.",
  });
  result.reload();
  hook.render();
  // Another assessment is shown before the Retry answer arrives.
  hook.render({ source: assessment(32) });
  await settle();
  release({ success: true, message: "", data: report({ id: 7 }) });
  await settle();
  result = hook.render({ source: assessment(32) });
  assert.equal(result.state.status, "ready");
  assert.equal(result.state.report.id, 8);
});

test("Update report: Preparing, then the new version with the API message; summaries reload once", async () => {
  const updated = report({
    id: 9,
    revision: 2,
    updated_label: both("Updated on 6 Dec 2026 · version 2"),
  });
  const hook = reportHook(
    {
      getSoilReport: [{ success: true, message: "", data: report() }],
      regenerateSoilReport: [
        {
          success: true,
          message: "Your report has been updated.",
          data: updated,
        },
      ],
    },
    { mode: "load" },
  );
  hook.render();
  await settle();
  let result = hook.render();
  assert.equal(result.state.report.id, 7);

  result.update();
  result = hook.render();
  assert.equal(result.state.status, "preparing");
  assert.equal(result.working, true);
  // A second click while preparing does nothing.
  result.update();
  hook.replayEffects();
  await settle();
  result = hook.render();
  assert.equal(result.state.status, "ready");
  assert.equal(result.state.report.id, 9);
  assert.equal(result.state.report.revision, 2);
  assert.deepEqual(clone(hook.calls), [
    ["getSoilReport", target, 31],
    ["regenerateSoilReport", target, 31],
  ]);
  assert.deepEqual(hook.toasts, [["success", "Your report has been updated."]]);
  // The timeline panel and history reload, as after Create report.
  assert.deepEqual(hook.created, [9]);
});

test("Update report: an unchanged report says so and reloads nothing", async () => {
  const hook = reportHook(
    {
      getSoilReport: [{ success: true, message: "", data: report() }],
      regenerateSoilReport: [
        {
          success: true,
          message: "Your report is already up to date.",
          data: report(),
        },
        { success: true, message: "", data: report() },
      ],
    },
    { mode: "load" },
  );
  hook.render();
  await settle();
  hook.render().update();
  hook.render();
  await settle();
  let result = hook.render();
  assert.equal(result.state.report.id, 7);
  // Without an API message the fallback still says nothing changed.
  result.update();
  hook.render();
  await settle();
  result = hook.render();
  assert.deepEqual(hook.toasts, [
    ["success", "Your report is already up to date."],
    ["success", "reportUpToDate"],
  ]);
  assert.deepEqual(hook.created, []);
});

test("Update report: too many updates or an error keep the current report on screen", async () => {
  const hook = reportHook(
    {
      getSoilReport: [{ success: true, message: "", data: report() }],
      regenerateSoilReport: [
        { success: false, message: "Please wait a minute and try again." },
        { success: false, message: "" },
        () => Promise.reject(new Error("offline")),
      ],
    },
    { mode: "load" },
  );
  hook.render();
  await settle();
  for (let i = 0; i < 3; i++) {
    hook.render().update();
    assert.equal(hook.render().state.status, "preparing");
    await settle();
    const result = hook.render();
    assert.equal(result.state.status, "ready");
    assert.equal(result.state.report.id, 7);
  }
  assert.deepEqual(hook.toasts, [
    ["error", "Please wait a minute and try again."],
    ["error", "updateFailed"],
    ["error", "updateFailed"],
  ]);
  assert.deepEqual(hook.created, []);
  // Nothing to update before the report is shown.
  const loading = reportHook({ getSoilReport: [] }, { mode: "load" });
  loading.render().update();
  assert.equal(loading.render().state.status, "loading");
  assert.deepEqual(clone(loading.calls), [["getSoilReport", target, 31]]);
});

test("a crop's current report: read, Refresh reads it again, and Update report goes to the same address", async () => {
  const crop = { type: "crop", id: 5 };
  const hook = reportHook(
    {
      getSoilHealthReport: [
        { success: true, message: "", data: report(live) },
        { success: true, message: "", data: report(live) },
      ],
      updateSoilHealthReport: [
        { success: true, message: "", data: report({ id: 9, revision: 2 }) },
      ],
    },
    { mode: "load" },
    { kind: "current", target: crop },
  );
  hook.render();
  await settle();
  let result = hook.render();
  assert.equal(result.state.report.version_label, "live");
  // Refresh: Loading, then the report built again from the latest information.
  result.reload();
  assert.equal(hook.render().state.status, "loading");
  await settle();
  result = hook.render();
  assert.equal(result.state.status, "ready");
  result.update();
  hook.render();
  await settle();
  result = hook.render();
  assert.equal(result.state.report.id, 9);
  assert.deepEqual(clone(hook.calls), [
    ["getSoilHealthReport", crop],
    ["getSoilHealthReport", crop],
    ["updateSoilHealthReport", crop],
  ]);
  assert.deepEqual(hook.created, [9]);

  // One key per report: a new source starts again.
  const { soilReportKey } = load(folder + "useSoilReport.ts", {
    react: staticReact,
    "next-intl": intl,
    "react-hot-toast": {},
    "@/actions/account/farm-crop-timeline": {},
  });
  assert.equal(
    soilReportKey({ kind: "current", target: { type: "farm", id: 6 } }),
    "current:farm:6",
  );
  assert.equal(soilReportKey(assessment(31)), "activity:8:31");
});

class ApiError extends Error {
  constructor(message, status = 500, errors = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

/** The timeline server actions over the real API client, with `reply` as the backend. */
function timelineActions(reply) {
  const calls = [];
  const api = load("src/lib/apis/account/farm-crop-timeline.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (path, options) => {
        calls.push([path, options]);
        return reply.current();
      },
    },
  }).accountCropTimelineAPI;
  const actions = load("src/actions/account/farm-crop-timeline.ts", {
    "next-intl/server": {
      getTranslations: async () => (key) => key,
      getLocale: async () => "en",
    },
    "next/cache": { revalidatePath() {} },
    "@/lib/userAuth/dal": { requireUser: async () => ({ id: 4 }) },
    "@/lib/api/ApiError": { ApiError },
    "@/lib/soilAssessment": {},
    "@/lib/api/handleActionError": {
      handleActionError: async (error, fallback) => ({
        success: false,
        message: error.status === 429 ? "Too many requests." : fallback,
      }),
    },
    "@/lib/apis/account/farm-crop-timeline": { accountCropTimelineAPI: api },
  });
  return { actions, calls };
}

test("regenerateSoilReport posts to the regenerate route of either prefix; 429 asks to wait a minute", async () => {
  const reply = {
    current: () => ({ status: true, data: report(), message: "Updated." }),
  };
  const { actions, calls } = timelineActions(reply);
  const ok = await actions.regenerateSoilReport(target, 31);
  assert.equal(ok.success, true);
  assert.equal(ok.message, "Updated.");
  await actions.regenerateSoilReport({ type: "farm", id: 6 }, 31);
  assert.deepEqual(clone(calls), [
    [
      "/account/crop-activities/8/smart-actions/soil-assessment/history/31/report/regenerate",
      { method: "POST", audience: "web" },
    ],
    [
      "/account/farms/6/soil-assessment/history/31/report/regenerate",
      { method: "POST", audience: "web" },
    ],
  ]);

  reply.current = () => {
    throw new ApiError("Too many requests. Please try again later.", 429);
  };
  assert.deepEqual(clone(await actions.regenerateSoilReport(target, 31)), {
    success: false,
    message: "smartActions.soilReport.updateThrottled",
  });
  reply.current = () => {
    throw new ApiError("Server error", 500);
  };
  assert.deepEqual(clone(await actions.regenerateSoilReport(target, 31)), {
    success: false,
    message: "smartActions.soilReport.updateFailed",
  });
  // A bad id never reaches a URL.
  const before = calls.length;
  assert.equal((await actions.regenerateSoilReport(target, 0)).success, false);
  assert.equal(calls.length, before);
});

test("the current report of a crop or farm: GET to read, POST to update; 429 asks to wait; a bad target never reaches a URL", async () => {
  const reply = {
    current: () => ({ status: true, data: report(live), message: "" }),
  };
  const { actions, calls } = timelineActions(reply);
  assert.equal(
    (await actions.getSoilHealthReport({ type: "crop", id: 5 })).data
      .version_label,
    "live",
  );
  await actions.getSoilHealthReport({ type: "farm", id: 6 });
  await actions.updateSoilHealthReport({ type: "crop", id: 5 });
  assert.deepEqual(clone(calls), [
    ["/account/farm-crops/5/soil-health-report", { audience: "web" }],
    ["/account/farms/6/soil-health-report", { audience: "web" }],
    [
      "/account/farm-crops/5/soil-health-report",
      { method: "POST", audience: "web" },
    ],
  ]);

  reply.current = () => {
    throw new ApiError("Too many requests.", 429);
  };
  assert.deepEqual(
    clone(await actions.updateSoilHealthReport({ type: "crop", id: 5 })),
    { success: false, message: "smartActions.soilReport.updateThrottled" },
  );
  const before = calls.length;
  for (const bad of [
    { type: "activity", id: 5 },
    { type: "crop", id: 0 },
  ])
    assert.equal((await actions.getSoilHealthReport(bad)).success, false);
  assert.equal(calls.length, before);
});

test("useSoilReport: an assessment without a report (404) offers Create report, which posts and shows the report", async () => {
  const hook = reportHook(
    {
      getSoilReport: [
        { success: false, message: "No report yet.", missing: true },
      ],
      generateSoilReport: [{ success: true, message: "", data: report() }],
    },
    { mode: "load" },
  );
  hook.render();
  await settle();
  let result = hook.render();
  assert.equal(result.state.status, "missing");
  result.create();
  assert.equal(hook.render().state.status, "preparing");
  await settle();
  result = hook.render();
  assert.equal(result.state.status, "ready");
  assert.deepEqual(clone(hook.calls), [
    ["getSoilReport", target, 31],
    ["generateSoilReport", target, 31],
  ]);
  assert.deepEqual(hook.created, [7]);
});

test("getSoilReport marks a 404 as missing; other failures are not", async () => {
  const reply = {};
  const { actions } = timelineActions(reply);
  reply.current = () => {
    throw new ApiError(
      "No soil report has been created for this assessment yet.",
      404,
    );
  };
  const missing = await actions.getSoilReport(target, 31);
  assert.equal(missing.success, false);
  assert.equal(missing.missing, true);
  reply.current = () => {
    throw new ApiError("Server error", 500);
  };
  const failed = await actions.getSoilReport(target, 31);
  assert.equal(failed.missing, undefined);
});

/** The whole report, every component rendered. */
const View = () => component("SoilReportView");
const renderView = (value, props = {}) =>
  expand(View()({ report: value, onHowTo() {}, ...props }));

test("every example renders: basis line, the three counts, the jump bar and sections ① to ④, nothing locked", () => {
  const icon = {
    assessment: "📝 ",
    "soil-test": "🧪 ",
    combined: "🧪 ",
    none: "🧪 ",
  };
  for (const mode of modes) {
    const value = reportOf(mode);
    const tree = renderView(value);
    const text = textOf(tree);
    assert.match(text, new RegExp(`${icon[mode]}${value.basis_line.en}`), mode);
    // The counts tiles: the API's numbers and words, in order.
    const tiles = findAll(find(tree, "ul"), "li").map(textOf);
    assert.deepEqual(
      tiles,
      ["problems", "treatments", "fertilizers"].map(
        (key) => `${value.counts[key]}${value.counts_labels[key].en}`,
      ),
      mode,
    );
    const nav = find(tree, "nav");
    assert.equal(nav.props["aria-label"], "jumpLabel");
    assert.deepEqual(buttons(nav).map(textOf), [
      "① sections.soil.jump",
      "② sections.problems.jump",
      "③ sections.fertilizer.jump",
      "④ sections.next.jump",
    ]);
    const headings = findAll(tree, "h3").map(textOf);
    assert.deepEqual(headings, [
      "1sections.soil.title",
      "2sections.problems.title",
      "3sections.fertilizer.title",
      "4sections.next.title",
    ]);
    // Each heading leaves room for the sticky jump bar.
    for (const heading of findAll(tree, "h3"))
      assert.match(heading.props.className, /scroll-mt-/);
    assert.doesNotMatch(text, /lock/i, mode);
    assert.equal(find(tree, "LockIcon"), undefined, mode);
    // The expert alert of the fertilizer section, always.
    assert.match(text, new RegExp(value.fertilizer.expert_alert.title.en));
    assert.match(text, /technicalDetails/);
  }
});

test("the version line: a saved report shows its version and date, a live one Live report", () => {
  assert.match(
    textOf(renderView(reportOf("combined"))),
    /versionLine:\{"revision":1,"date":"[^"]+"\}/,
  );
  assert.match(textOf(renderView(reportOf("soil-test"))), /liveReport/);
});

test("① Your soil: lab tiles with a light and the level, the answers, and the tip without a soil test", () => {
  const Soil = component("SoilReportYourSoil");
  const tested = expand(Soil({ soil: reportOf("combined").soil }));
  assert.match(textOf(tested), /fromSoilTest/);
  assert.match(textOf(tested), /Nitrogen \(N\)Low8 kg\/ha/);
  assert.equal(find(tested, "span")?.props["aria-hidden"], "true");
  assert.match(textOf(tested), /whatYouTold/);
  assert.doesNotMatch(textOf(tested), /💡/);
  // A value that cannot be rated says the API's "Ask expert"; its reason waits for Technical details.
  const unrated = reportOf("combined").soil;
  unrated.lab[0] = {
    ...unrated.lab[0],
    state: "unclassified",
    light: null,
    level: both("Ask expert"),
    reason: both("The unit does not match."),
  };
  const tree = expand(Soil({ soil: unrated }));
  assert.match(textOf(tree), /Nitrogen \(N\)Ask expert/);
  assert.doesNotMatch(textOf(tree), /unit does not match/);
  const none = expand(Soil({ soil: reportOf("none").soil }));
  assert.match(textOf(none), /💡 A soil test is not required/);
});

test("② Problems: the first is open; one tap opens another; the intro uses the API's count", () => {
  const runtime = hooks();
  const Problems = reportModules(runtime.react)("SoilReportProblems").default;
  const value = reportOf("combined");
  const props = {
    count: value.counts.problems,
    problems: value.problems,
    treatments: value.treatments,
    onHowTo() {},
  };
  let tree = runtime.render(Problems, props);
  assert.match(textOf(tree), /problemsIntro:\{"count":3\}/);
  const cards = () => named(tree, "SoilReportProblemCard");
  assert.deepEqual(
    cards().map((card) => card.props.open),
    [true, false, false],
  );
  cards()[1].props.onToggle();
  tree = runtime.render(Problems, props);
  assert.deepEqual(
    cards().map((card) => card.props.open),
    [true, true, false],
  );
  cards()[0].props.onToggle();
  tree = runtime.render(Problems, props);
  assert.deepEqual(
    cards().map((card) => card.props.open),
    [false, true, false],
  );
  // No problems: the empty line.
  const empty = runtime.render(Problems, { ...props, problems: [], count: 0 });
  assert.match(textOf(empty), /noProblems/);
});

test("a problem card: number, colour, tags; open, the message, why chips, its treatments in order with reference lines", () => {
  const Card = component("SoilReportProblemCard");
  const value = reportOf("combined");
  const compaction = value.problems[2];
  const props = { treatments: value.treatments, onToggle() {}, onHowTo() {} };
  const closed = expand(Card({ ...props, problem: compaction, open: false }));
  assert.match(closed.props.className, /border-s-warning/);
  const head = find(closed, "button");
  assert.equal(head.props["aria-expanded"], false);
  assert.match(
    textOf(head),
    /^3Soil Compaction.*You told us.*treatmentCount:\{"count":3\}/,
  );
  assert.equal(named(closed, "SoilReportTreatmentCard").length, 0);

  const open = expand(Card({ ...props, problem: compaction, open: true }));
  const text = textOf(open);
  assert.match(text, /indicated by your soil assessment/);
  assert.match(text, /whyTitle📝Hard Soil/);
  // Deep ploughing and Gypsum check in full, then Nitrogen top-up as a line.
  const cards = findAll(open, "article").map((card) =>
    textOf(find(card, "h5")),
  );
  assert.deepEqual(cards, ["Gypsum check", "Deep ploughing"]);
  assert.match(text, /explainedAbove:\{"name":"Nitrogen top-up"\}/);
  assert.ok(text.indexOf("Gypsum check") < text.indexOf("Deep ploughing"));

  const red = expand(
    Card({ ...props, problem: value.problems[0], open: true }),
  );
  assert.match(red.props.className, /border-s-error/);
  assert.match(textOf(red), /whyTitle🧪Nitrogen \(N\): Low/);
  // No treatment: the API's text.
  const water = expand(
    Card({ ...props, problem: value.problems[1], open: true }),
  );
  assert.match(textOf(water), /No verified treatment is available/);
});

test("More about this problem opens the causes, effect, signs and how to confirm", () => {
  const runtime = hooks();
  const Card = reportModules(runtime.react)("SoilReportProblemCard").default;
  const value = reportOf("combined");
  const tree = Card({
    problem: value.problems[0],
    treatments: value.treatments,
    open: true,
    onToggle() {},
    onHowTo() {},
  });
  const details = named(tree, "ProblemDetails")[0];
  let panel = runtime.render(details.type, details.props);
  assert.equal(find(panel, "dl"), undefined);
  button(panel, "moreAboutProblem").props.onClick();
  panel = runtime.render(details.type, details.props);
  assert.equal(button(panel, "moreAboutProblem").props["aria-expanded"], true);
  assert.deepEqual(findAll(panel, "dt").map(textOf), [
    "details.causes",
    "details.cropImpact",
    "details.signs",
    "details.howToConfirm",
  ]);
});

test("a treatment card: name, timing, description, the alert, fertilizers (use any one) and How to do it", () => {
  const Card = component("SoilReportTreatmentCard");
  const calls = [];
  const value = reportOf("combined");
  const gypsum = expand(
    Card({ treatment: value.treatments["2"], onHowTo: (id) => calls.push(id) }),
  );
  const text = textOf(gypsum);
  assert.match(text, /^Gypsum checkNow/);
  assert.match(text, /👨‍🌾Get a soil test or ask an expert before doing this\./);
  assert.match(text, /fertilizerForThis/);
  assert.equal(findAll(gypsum, "CropImage").length, 1);
  button(gypsum, "howToDo").props.onClick();
  assert.deepEqual(calls, [2]);
  const plain = expand(
    Card({ treatment: value.treatments["3"], onHowTo() {} }),
  );
  assert.doesNotMatch(textOf(plain), /👨‍🌾/);
  const none = expand(Card({ treatment: value.treatments["1"], onHowTo() {} }));
  assert.doesNotMatch(textOf(none), /fertilizerForThis/);
});

test("the How to do it sheet: steps and precautions keep their line breaks, the fertilizer chips and Amount: ask expert; Listen reads them", () => {
  const modules = reportModules();
  const HowTo = modules("SoilReportHowTo");
  const treatment = howToTreatment();
  const tree = expand(HowTo.default({ treatment }));
  const steps = findAll(tree, "p").find((node) =>
    textOf(node).startsWith("1. Take"),
  );
  assert.equal(textOf(steps), "1. Take a sample.\n2. Send it to the lab.");
  assert.match(steps.props.className, /whitespace-pre-line/);
  const care = nodes(tree).find(
    (node) =>
      node.type === "div" && /border-error/.test(node.props.className ?? ""),
  );
  assert.match(textOf(care), /takeCare.*Wear gloves\.\nKeep away/s);
  assert.match(findAll(care, "div")[1].props.className, /whitespace-pre-line/);
  assert.match(textOf(tree), /👨‍🌾Get a soil test/);
  assert.match(textOf(tree), /fertilizerAnyOne.*Compost.*amountAskExpert/s);
  assert.equal(findAll(tree, "CropImage").length, 2);
  assert.equal(
    HowTo.howToListenText(treatment, reportText.main),
    "Gypsum check\n1. Take a sample.\n2. Send it to the lab.\nWear gloves.\nKeep away from children.",
  );
});

test("Listen speaks the text in the report's language, a second press stops, closing stops it; hidden without a voice", () => {
  const spoken = [];
  let cancelled = 0;
  const window = {
    speechSynthesis: {
      speak: (utterance) => spoken.push([utterance.text, utterance.lang]),
      cancel: () => cancelled++,
    },
  };
  class SpeechSynthesisUtterance {
    constructor(text) {
      this.text = text;
    }
  }
  const runtime = hooks();
  const modules = reportModules(
    runtime.react,
    {
      "./soilReportText": {
        useReportText: () => ({ ...reportText, hindi: true }),
      },
    },
    { window, SpeechSynthesisUtterance },
  );
  const Button = modules("SoilReportListenButton").default;
  let tree = runtime.render(Button, { text: "रिपोर्ट", label: "listenReport" });
  assert.equal(textOf(tree), "listenReport");
  assert.ok(find(tree, "VolumeIcon"));
  tree.props.onClick();
  assert.deepEqual(spoken, [["रिपोर्ट", "hi-IN"]]);
  tree = runtime.render(Button, { text: "रिपोर्ट", label: "listenReport" });
  assert.equal(tree.props["aria-pressed"], true);
  assert.match(textOf(tree), /stopListening/);
  tree.props.onClick();
  assert.equal(spoken.length, 1);
  const before = cancelled;
  runtime.unmount();
  assert.equal(cancelled, before + 1);
  // No voice in the browser: no button.
  const silent = reportModules(staticReact, {}, { window: {} });
  assert.equal(silent("SoilReportListenButton").default({ text: "x" }), null);
});

test("fertilizer products: 3 of 5 show, See 2 more shows all five in place, Show less folds them; a group without more_label has no button", () => {
  const runtime = hooks();
  const Group = reportModules(runtime.react)("SoilReportProductGroup").default;
  const props = {
    label: fiveProducts.label,
    items: fiveProducts.items,
    visibleCount: fiveProducts.visible_count,
    moreLabel: fiveProducts.more_label,
  };
  const names = (tree) =>
    findAll(find(tree, "ul"), "li").map((item) => textOf(find(item, "p")));
  let tree = runtime.render(Group, props);
  assert.match(
    textOf(find(tree, "h5")),
    /useAnyOne:\{"label":"For Nitrogen \(N\)"\}/,
  );
  assert.deepEqual(names(tree), ["Urea", "Neem coated urea", "DAP"]);
  const more = () => buttons(tree).at(-1);
  assert.match(textOf(more()), /See 2 more options/);
  assert.equal(more().props["aria-expanded"], false);
  more().props.onClick();
  tree = runtime.render(Group, props);
  assert.equal(names(tree).length, 5);
  assert.match(textOf(more()), /showLess/);
  more().props.onClick();
  tree = runtime.render(Group, props);
  assert.equal(names(tree).length, 3);
  // Every product keeps "Amount: ask expert" and no amount number.
  for (const item of findAll(find(tree, "ul"), "li")) {
    assert.match(textOf(item), /Amount: ask expert$/);
    assert.doesNotMatch(textOf(item), /\d/);
  }
  // No more_label, or no visible_count (older responses): everything, no button.
  const all = runtime.render(Group, { ...props, moreLabel: null });
  assert.equal(names(all).length, 5);
  assert.equal(buttons(all).length, 0);
  const older = hooks();
  const OlderGroup = reportModules(older.react)(
    "SoilReportProductGroup",
  ).default;
  const legacy = older.render(OlderGroup, {
    ...props,
    visibleCount: undefined,
  });
  assert.equal(names(legacy).length, 5);
  // A single product has no "use any one".
  const one = hooks();
  const Single = reportModules(one.react)("SoilReportProductGroup").default;
  assert.equal(
    textOf(
      find(
        one.render(Single, {
          label: both("For DAP"),
          items: [product(3, "DAP")],
        }),
        "h5",
      ),
    ),
    "For DAP",
  );
});

test("③ Fertilizer: the expert alert and basis note first, A/B/C in order, when to apply and Take care; no product amount", () => {
  const Fertilizer = component("SoilReportFertilizer");
  const fertilizer = reportOf("combined").fertilizer;
  const tree = expand(Fertilizer({ fertilizer }));
  const text = textOf(tree);
  const order = [
    "Ask an expert before using fertilizer",
    fertilizer.basis_note.en,
    "cropNeeds",
    "cropProducts",
    "treatmentProducts",
    "whenToApply",
    "Confirm the timing with your expert.",
    "takeCare",
  ].map((part) => text.indexOf(part));
  assert.ok(
    order.every((at) => at >= 0),
    JSON.stringify(order),
  );
  assert.deepEqual(
    [...order].sort((a, b) => a - b),
    order,
  );
  // A: soil test 🧪 with its light, general 📋, and the API's totals.
  const rows = findAll(findAll(tree, "ul")[0], "li").map(textOf);
  assert.match(
    rows[0],
    /Nitrogen \(N\)🧪Your soil: Low100 kg for your 1 Hectare/,
  );
  assert.match(rows[1], /📋General advice40 kg for your 1 Hectare/);
  assert.ok(findAll(findAll(tree, "ul")[0], "LightDot").length <= 1);
  // B: "Also gives" from the API; C: the treatment's alert under its products.
  assert.match(text, /DAPAlso gives Phosphate \(P2O5\)Amount: ask expert/);
  assert.match(text, /For Gypsum check.*👨‍🌾Get a soil test/s);
  assert.equal(
    findAll(tree, "li").filter((node) =>
      /Do not let fertilizer touch/.test(textOf(node)),
    ).length,
    1,
  );
});

test("fertilizer without a recommendation: the reason, with treatment products and precautions still shown", () => {
  const Fertilizer = component("SoilReportFertilizer");
  const fertilizer = {
    ...reportOf("combined").fertilizer,
    available: false,
    reason: both("Select a crop to see fertilizer advice."),
    basis_note: null,
    nutrients: [],
    crop_products: [],
  };
  const text = textOf(expand(Fertilizer({ fertilizer })));
  assert.match(
    text,
    /Ask an expert before using fertilizer.*Select a crop to see fertilizer advice\./s,
  );
  assert.doesNotMatch(text, /cropNeeds|cropProducts/);
  assert.match(text, /treatmentProducts.*For Nitrogen top-up/s);
  assert.match(
    text,
    /takeCare.*Do not let fertilizer touch the seed directly\./s,
  );
});

test("nutrient rows: Not needed, an unavailable nutrient in grey with Ask expert, and timing rows only with both fields", () => {
  const Nutrients = component("SoilReportNutrients");
  const [nitrogen, phosphate] = reportOf("combined").fertilizer.nutrients;
  const tree = expand(
    Nutrients({
      nutrients: [
        {
          ...nitrogen,
          not_needed: true,
          crop_total: "0",
          crop_total_label: both("Not needed"),
        },
        {
          ...phosphate,
          basis: "unavailable",
          basis_label: null,
          crop_total: null,
          crop_total_label: null,
          unavailable_label: both("Ask expert"),
        },
      ],
    }),
  );
  const rows = findAll(tree, "li");
  assert.match(textOf(rows[0]), /Not needed$/);
  assert.match(textOf(rows[1]), /Phosphate \(P2O5\)Ask expert$/);
  assert.match(find(rows[1], "span").props.className, /text-gray-500/);

  const Fertilizer = component("SoilReportFertilizer");
  const text = textOf(
    expand(
      Fertilizer({
        fertilizer: {
          ...reportOf("combined").fertilizer,
          timing: [
            { timing_label: both("At sowing"), name: both("Basal dose") },
            { name: both("No label") },
          ],
        },
      }),
    ),
  );
  assert.match(text, /At sowing · Basal dose/);
  assert.doesNotMatch(text, /No label/);
});

test("④ What next: steps in the API's order with ask expert first and ▶; the API's actions, Update report or Refresh", () => {
  const Next = component("SoilReportNextSteps");
  const calls = [];
  const handlers = {
    onHowTo: (id) => calls.push(["howTo", id]),
    onOpenSoilTest: () => calls.push("soilTest"),
    onAssessment: () => calls.push("assessment"),
    onUpdateReport: () => calls.push("update"),
    onRefresh: () => calls.push("refresh"),
  };
  const saved = expand(Next({ report: reportOf("combined"), ...handlers }));
  const steps = findAll(find(saved, "ol"), "li");
  assert.deepEqual(
    steps.map((step) => textOf(find(step, "p"))),
    ["Gypsum check", "Deep ploughing", "Nitrogen top-up"],
  );
  assert.match(textOf(steps[0]), /^1.*Now.*askExpertFirst/);
  assert.doesNotMatch(textOf(steps[2]), /askExpertFirst/);
  const play = find(steps[0], "button");
  assert.equal(play.props["aria-label"], 'howToFor:{"name":"Gypsum check"}');
  play.props.onClick();
  const actions = buttons(saved).slice(3);
  assert.deepEqual(actions.map(textOf), [
    "viewSoilTest",
    "newAssessment",
    "Update report",
  ]);
  actions.forEach((node) => node.props.onClick());
  assert.equal(
    find(saved, "Tooltip").props.content,
    reportOf("combined").regenerate_texts.hint.en,
  );

  const liveTree = expand(Next({ report: reportOf("none"), ...handlers }));
  assert.equal(find(liveTree, "ol"), undefined);
  const liveActions = buttons(liveTree);
  assert.deepEqual(liveActions.map(textOf), [
    "addSoilTest",
    "doAssessment",
    "refresh",
  ]);
  liveActions[2].props.onClick();
  // Without a handler a button is left out (no assessment on a crop without one).
  const bare = expand(Next({ report: reportOf("none"), onHowTo() {} }));
  assert.equal(buttons(bare).length, 0);
  assert.deepEqual(calls, [
    ["howTo", 2],
    "soilTest",
    "assessment",
    "update",
    "refresh",
  ]);
});

test("the notices: update_notice and new information with Update report, an older report with Open latest, the old test note", () => {
  const Notices = component("SoilReportNotices");
  const calls = [];
  const value = {
    ...reportOf("combined"),
    ...notices,
    soil: {
      ...reportOf("combined").soil,
      old_test_note: both("Your soil test is 2 years old."),
    },
  };
  const tree = expand(
    Notices({
      report: value,
      onUpdateReport: () => calls.push("update"),
      onOpenLatest: () => calls.push("latest"),
    }),
  );
  const banners = nodes(tree).filter((node) => node.props?.role === "status");
  assert.deepEqual(
    banners.map((banner) => textOf(find(banner, "p"))),
    [
      "Update the report to see the full report.",
      "New soil test results are available.",
      "This is an older report.",
      "Your soil test is 2 years old.",
    ],
  );
  // One Update report button, on the first notice that offers it.
  assert.equal(
    buttons(tree).filter((node) => /Update report/.test(textOf(node))).length,
    1,
  );
  buttons(tree).forEach((node) => node.props.onClick());
  assert.deepEqual(calls, ["update", "latest"]);
  // newer_evidence_notice alone gets the button; without new information it is hidden.
  const newer = expand(
    Notices({
      report: { ...value, update_notice: null, older_notice: null },
      onUpdateReport() {},
    }),
  );
  assert.match(textOf(button(newer, "Update report")), /Update report/);
  const quiet = expand(
    Notices({
      report: {
        ...value,
        newer_evidence_available: false,
        update_notice: null,
        older_notice: null,
        soil: reportOf("combined").soil,
      },
    }),
  );
  assert.equal(
    nodes(quiet).filter((node) => node.props?.role === "status").length,
    0,
  );
  // The examples carry no notices.
  for (const mode of modes)
    assert.equal(
      nodes(expand(Notices({ report: reportOf(mode) }))).filter(
        (node) => node.props?.role === "status",
      ).length,
      0,
      mode,
    );
});

test("the view offers Update report only for a saved report the API lets update", () => {
  const calls = [];
  const onUpdateReport = () => calls.push("update");
  const saved = renderView(
    { ...reportOf("combined"), ...notices },
    { onUpdateReport },
  );
  assert.ok(
    buttons(saved).filter((node) => /Update report/.test(textOf(node)))
      .length >= 2,
  );
  const locked = renderView(
    { ...reportOf("combined"), ...notices, can_regenerate: false },
    { onUpdateReport },
  );
  assert.equal(
    buttons(locked).filter((node) => /Update report/.test(textOf(node))).length,
    0,
  );
  const liveTree = renderView(reportOf("none"), {
    onUpdateReport,
    onRefresh() {},
  });
  assert.equal(
    buttons(liveTree).filter((node) => /Update report/.test(textOf(node)))
      .length,
    0,
  );
  assert.ok(button(liveTree, "refresh"));
});

test("the summary card: ready with basis, counts, three problems, new information and See full report", () => {
  const Card = component("SoilReportSummaryCard");
  const calls = [];
  const ready = { ...summaryOf("combined"), newer_evidence_available: true };
  const tree = expand(
    Card({ summary: ready, variant: "full", onView: () => calls.push("view") }),
  );
  const text = textOf(tree);
  assert.match(
    text,
    /^summaryTitleMade from your soil assessment and soil test · test: 20 Nov 2026/,
  );
  assert.match(text, /3Problems found3Treatments3Fertilizers/);
  const chips = findAll(findAll(tree, "ul")[1], "li").map(textOf);
  assert.deepEqual(chips, [
    "Nitrogen deficiency",
    "Waterlogging",
    "Soil Compaction",
  ]);
  assert.match(text, /newerEvidence/);
  button(tree, "seeFullReport").props.onClick();
  assert.deepEqual(calls, ["view"]);
  // Compact: no problems, no new-information line.
  const compact = expand(
    Card({ summary: ready, variant: "compact", onView() {} }),
  );
  assert.equal(findAll(compact, "ul").length, 1);
  assert.doesNotMatch(textOf(compact), /newerEvidence|Nitrogen deficiency/);
  assert.ok(button(compact, "seeFullReport"));
});

test("the summary card: none still opens the live report; missing offers Create report", () => {
  const Card = component("SoilReportSummaryCard");
  const calls = [];
  const none = expand(
    Card({
      summary: summaryOf("none"),
      variant: "full",
      onView: () => calls.push("view"),
    }),
  );
  assert.match(
    textOf(none),
    /Not enough information yet.*0Problems found0Treatments2Fertilizers/s,
  );
  button(none, "seeFullReport").props.onClick();

  const missing = {
    ...summaryOf("assessment"),
    status: "missing",
    basis: null,
    basis_line: null,
    counts: null,
    top_problems: [],
    version_label: null,
    can_create: true,
    report_id: null,
  };
  const tree = expand(
    Card({
      summary: missing,
      variant: "compact",
      onView() {},
      onCreate: () => calls.push("create"),
    }),
  );
  assert.match(textOf(tree), /noReportYet/);
  assert.equal(button(tree, "seeFullReport"), undefined);
  button(tree, "createReport").props.onClick();
  assert.deepEqual(calls, ["view", "create"]);
  const blocked = expand(
    Card({
      summary: { ...missing, can_create: false },
      variant: "compact",
      onCreate() {},
    }),
  );
  assert.equal(buttons(blocked).length, 0);
});

test("the timeline card, the summary and the report show the same three counts", () => {
  for (const mode of modes) {
    const value = reportOf(mode);
    assert.deepEqual(summaryOf(mode).counts, value.counts, mode);
    const Card = component("SoilReportSummaryCard");
    const card = textOf(
      expand(Card({ summary: summaryOf(mode), variant: "full" })),
    );
    const counts = `${value.counts.problems}Problems found${value.counts.treatments}Treatments${value.counts.fertilizers}Fertilizers`;
    assert.ok(card.includes(counts), mode);
    assert.ok(textOf(renderView(value)).includes(counts), mode);
  }
});

test("technical details stay closed until asked for, then show the measurements, rules, recommendation and versions", () => {
  const runtime = hooks();
  const Technical = reportModules(runtime.react)("SoilReportTechnical").default;
  const value = reportOf("combined");
  const props = { technical: value.technical, lab: value.soil.lab };
  let tree = runtime.render(Technical, props);
  assert.equal(find(tree, "button").props["aria-expanded"], false);
  assert.equal(textOf(tree).includes("technical.measurements"), false);
  find(tree, "button").props.onClick();
  tree = expand(runtime.render(Technical, props));
  const text = textOf(tree);
  assert.match(text, /technical\.measurements.*nitrogen: .*8.*kg_ha/s);
  assert.match(text, /technical\.matchedRules/);
  assert.match(text, /technical\.recommendation.*N: soil_test/s);
  assert.match(text, /technical\.versionLine:\{"engine":"4","snapshot":4\}/);
});

test("the report screen: the crop line, How to do it opens a sheet with Listen and OK, Update report asks first, missing offers Create report", () => {
  const runtime = hooks();
  let hookState;
  const calls = [];
  const Screen = load(
    base +
      "_components/smart-actions/soil-assessment/SoilAssessmentReportScreen.tsx",
    {
      react: runtime.react,
      "next-intl": intl,
      "@/icons": icons,
      "../../../crop-timeline/_components/TimelineDialogShell":
        "TimelineDialogShell",
      "../../../crops/_components/CropConfirmDialog": "CropConfirmDialog",
      "../../../crops/_components/CropUi": cropUi,
      "../soil-report/SoilReportHowTo": {
        __esModule: true,
        default: "SoilReportHowTo",
        howToListenText: (treatment) => `listen ${treatment.treatment_id}`,
      },
      "../soil-report/SoilReportListenButton": "SoilReportListenButton",
      "../soil-report/SoilReportStates": {
        SoilReportFailed: "SoilReportFailed",
        SoilReportPreparing: "SoilReportPreparing",
        SoilReportSkeleton: "SoilReportSkeleton",
      },
      "../soil-report/SoilReportView": "SoilReportView",
      "../soil-report/soilReportText": textModule,
      "../soil-report/useSoilReport": { useSoilReport: () => hookState },
    },
  ).default;
  const ready = (value) => ({
    state: { status: "ready", report: value },
    working: false,
    reload: () => calls.push("reload"),
    create: () => calls.push("create"),
    update: () => calls.push("update"),
  });
  const props = {
    source: { kind: "current", target: { type: "crop", id: 1 } },
    start: { mode: "load" },
    icon: "icon",
    subtitle: "fallback",
    onClose() {},
    onHistory: () => calls.push("history"),
    onOpenReport() {},
    onOpenSoilTest: () => calls.push("soilTest"),
    onAssessment: () => calls.push("assessment"),
  };
  hookState = ready(report());
  let tree = runtime.render(Screen, props);
  assert.equal(tree.props.subtitle, "Wheat · My farm · 1 Hectare");
  const view = () => find(tree, "SoilReportView");
  view().props.onRefresh();
  view().props.onOpenSoilTest();
  view().props.onAssessment();
  assert.deepEqual(buttons(tree.props.footer).map(textOf), [
    "allReports",
    "done",
  ]);

  view().props.onHowTo(2);
  tree = runtime.render(Screen, props);
  const sheet = named(tree, "HowToSheet")[0];
  const shell = sheet.type(sheet.props);
  assert.equal(shell.type, "TimelineDialogShell");
  assert.equal(shell.props.title, "Gypsum check");
  assert.equal(shell.props.subtitle, undefined);
  assert.equal(shell.props.size, "md");
  assert.equal(find(shell, "SoilReportHowTo").props.treatment.treatment_id, 2);
  assert.equal(
    find(shell.props.footer, "SoilReportListenButton").props.text,
    "listen 2",
  );
  button(shell.props.footer, "ok").props.onClick();
  tree = runtime.render(Screen, props);
  assert.equal(named(tree, "HowToSheet").length, 0);

  view().props.onUpdateReport();
  tree = runtime.render(Screen, props);
  const confirm = find(tree, "CropConfirmDialog");
  assert.equal(confirm.props.title, "Update this report?");
  assert.equal(confirm.props.confirmLabel, "Update report");
  confirm.props.onConfirm();
  tree = runtime.render(Screen, props);
  assert.equal(find(tree, "CropConfirmDialog"), undefined);

  hookState = { ...ready(null), state: { status: "missing" } };
  tree = runtime.render(Screen, props);
  assert.equal(tree.props.subtitle, "fallback");
  assert.match(textOf(find(tree, "CropNotice")), /noReportYet/);
  button(tree.props.footer, "createReport").props.onClick();
  assert.deepEqual(calls, [
    "reload",
    "soilTest",
    "assessment",
    "update",
    "create",
  ]);
});

test("Preparing says the answers are saved; the failure says nothing is lost and shows the reason", () => {
  const States = load(folder + "SoilReportStates.tsx", {
    "next-intl": intl,
    "@/icons": icons,
  });
  const preparing = expand(States.SoilReportPreparing());
  assert.equal(preparing.props.role, "status");
  assert.match(textOf(preparing), /^preparingTitleanswersSaved/);
  const failed = expand(States.SoilReportFailed({ message: "Server busy." }));
  assert.match(textOf(failed), /^failedTitleassessmentSaved.*Server busy\./);
});
