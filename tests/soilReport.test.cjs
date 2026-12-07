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
/** A component of the same file, found by its function name. */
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
/** Renders the module's own small components too (they only use staticReact). */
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
const reportText = {
  main: (text) => text?.en ?? "",
  other: (text) => (text?.hi && text.hi !== text.en ? text.hi : ""),
};
const textModule = { useReportText: () => reportText };
const chips = {
  EvidenceChip: "EvidenceChip",
  PriorityChip: "PriorityChip",
  ReportChip: "ReportChip",
  SummaryCountChip: "SummaryCountChip",
};
const cropUi = {
  CropImage: "CropImage",
  CropNotice: "CropNotice",
  cropButton: "button",
  cropPrimary: "primary",
};
const both = (en, hi = `${en} (hi)`) => ({ en, hi });
const content = (text) => ({ en: text, hi: text && `${text} (hi)` });

function summary(overrides = {}) {
  return {
    assessment_id: 31,
    report_id: 7,
    status: "ready",
    assessed_at: "2026-11-25T06:00:00+00:00",
    assessed_at_label: both("25 Nov 2026"),
    area_scope: "crop_area",
    area_label: both("Crop area"),
    generated_at: "2026-11-25T06:00:00+00:00",
    generated_at_label: both("25 Nov 2026"),
    findings_count: 5,
    treatments_count: 4,
    locked_count: 1,
    summary_label: both("5 problems found"),
    top_findings: ["Salinity", "Waterlogging", "Soil Compaction"].map(
      (name, index) => ({
        soil_problem_id: index + 1,
        name: both(name),
        evidence: "reported",
        evidence_label: both("Reported by you"),
        image_url: index === 0 ? "/storage/soil-problems/salinity.jpg" : null,
        image_missing: false,
      }),
    ),
    more_count: 2,
    can_create: false,
    changes: null,
    ...overrides,
  };
}
const missing = () =>
  summary({
    report_id: null,
    status: "missing",
    findings_count: null,
    treatments_count: null,
    locked_count: null,
    summary_label: both("No report yet"),
    top_findings: [],
    more_count: 0,
    can_create: true,
  });

function treatment(id, overrides = {}) {
  return {
    reference: false,
    treatment_id: id,
    slug: `treatment-${id}`,
    name: both(`Treatment ${id}`),
    type: "organic",
    type_label: both("Organic"),
    timing: { application_timing: "before_sowing", application_days: 10 },
    plan_key: "before_sowing",
    timing_label: both("10 days before sowing"),
    timing_date_label: both("Around 22 Oct 2026"),
    requires_soil_test: false,
    requires_expert_review: false,
    expert_review_label: null,
    advisory: "recommended",
    advisory_label: both("Recommended"),
    warning: null,
    details_title: null,
    details_unavailable: false,
    fertilizer_title: null,
    locked: false,
    locked_notice: null,
    content: {
      short_description: content(`Short ${id}`),
      description: content(`About ${id}`),
      benefits: content(null),
      application_guidance: content(`Apply ${id}`),
      precautions: content(`Careful ${id}`),
      expected_improvement: content(null),
    },
    image_urls: [],
    missing_images_count: 0,
    fertilizer_options: [],
    products_note: null,
    owner_finding_index: 0,
    helps_problem_ids: [1],
    for_problems_label: both("For: Waterlogging"),
    ...overrides,
  };
}
const warning = both(
  "Do not use this without a soil test. Get your soil tested first.",
);
/** Needs a soil test first: full content, a warning, never in the plan. */
const informationOnly = (overrides = {}) =>
  treatment(5, {
    name: both("Agricultural Liming"),
    requires_soil_test: true,
    advisory: "information_only",
    advisory_label: both("Information only"),
    warning,
    details_title: both("For information — after a soil test"),
    fertilizer_title: both("Possible products after a soil test"),
    locked: true,
    locked_notice: warning,
    content: {
      short_description: content("Raises soil pH."),
      description: content("Lime neutralises acid soil."),
      benefits: content("Better root growth"),
      application_guidance: content("Spread and mix into the topsoil"),
      precautions: content("Do not mix with urea"),
      expected_improvement: content("pH rises over a season"),
    },
    image_urls: ["/storage/soil-treatments/lime.jpg"],
    fertilizer_options: [
      {
        id: 4,
        name: both("Agricultural lime"),
        image_url: "/storage/fertilizers/lime.jpg",
        image_missing: false,
      },
    ],
    products_note: both("Quantity depends on your crop, area and product."),
    ...overrides,
  });
/** The same treatment in a report built before v2: only the short description was kept. */
const versionOneCard = () =>
  informationOnly({
    details_title: null,
    details_unavailable: true,
    fertilizer_title: null,
    content: { short_description: content("Raises soil pH.") },
    image_urls: [],
    fertilizer_options: [],
    products_note: null,
  });
const reference = () => ({
  reference: true,
  treatment_id: 3,
  name: both("Deep ploughing"),
  timing_label: both("Between seasons"),
  owner_index: 0,
  owner_name: both("Waterlogging"),
});

function finding(index, overrides = {}) {
  return {
    index,
    soil_problem_id: index + 1,
    slug: `problem-${index}`,
    name: both(`Problem ${index}`),
    type: "physical",
    type_label: both("Physical"),
    priority: "high",
    priority_label: both("High priority"),
    evidence: "reported",
    evidence_label: both("Reported by you"),
    evidence_all: ["reported"],
    matched_rules: [{ id: 1, version: 1, evidence: "reported" }],
    supporting_options: [
      {
        id: 50,
        category: "soil_problems",
        category_label: both("Soil Problems"),
        name: both("White Surface Deposits"),
        image_url: "/images/soil-assessment/white.jpg",
        image_missing: false,
      },
    ],
    content: {
      short_description: content(`About problem ${index}`),
      possible_causes: content("Poor drainage"),
      crop_impact: content(null),
      identification_signs: content("Standing water"),
      confirmation_guidance: content(null),
    },
    image_url: null,
    image_missing: true,
    treatments_count: 2,
    treatment_groups: [
      {
        recommendation_type: "confirmation",
        label: both("Confirm first"),
        help: both("Check before treating."),
        items: [informationOnly()],
      },
      {
        recommendation_type: "primary",
        label: both("Main treatment"),
        help: both("Start here."),
        items: [treatment(2), reference()],
      },
    ],
    no_treatments_notice: null,
    ...overrides,
  };
}

function report(overrides = {}) {
  return {
    id: 7,
    assessment_id: 31,
    basis: "assessment",
    engine_version: "1",
    title: both("Your soil report", "आपकी मिट्टी की रिपोर्ट"),
    generated_at: "2026-11-25T06:00:00+00:00",
    generated_at_label: both("25 Nov 2026"),
    revision: 1,
    updated_label: null,
    can_regenerate: true,
    regenerate_texts: {
      button: both("Update report"),
      confirm_title: both("Update this report?"),
      confirm_text: both("Your answers stay the same."),
      hint: both("Uses your same answers with the latest verified guidance."),
    },
    assessed_at: "2026-11-25T06:00:00+00:00",
    assessed_at_label: both("25 Nov 2026"),
    assessed_at_time_label: both("25 Nov 2026, 11:30 AM"),
    area_scope: "crop_area",
    area_label: both("Crop area"),
    is_latest: true,
    latest_report: null,
    older_notice: null,
    counts: { findings: 2, treatments: 3, locked: 1 },
    locked_label: both("Need a soil test first"),
    summary_label: both("2 problems found"),
    basis_note: both("Based on your answers."),
    answers: [
      {
        category: "soil_color",
        label: both("Soil Colour", "मिट्टी का रंग"),
        value: both("Don't Know", "पता नहीं"),
        option_ids: [26],
        image_key: "soil_color_unknown",
        image_url: null,
        image_missing: false,
      },
    ],
    comparison: null,
    missing_categories: [],
    missing_notice: null,
    no_findings: null,
    findings: [finding(0), finding(1)],
    treatments: {},
    plan: [
      {
        key: "before_sowing",
        label: both("Before sowing"),
        items: [
          {
            treatment_id: 2,
            name: both("Field drainage"),
            timing_label: both("10 days before sowing"),
            timing_date_label: both("Around 22 Oct 2026"),
            for_problems_label: both("For: Waterlogging"),
          },
        ],
      },
    ],
    plan_note: both("Nothing is added to your timeline unless you choose to."),
    treatments_available: true,
    not_checked: {
      title: both("Not checked in this report"),
      text: both("A soil test measures pH."),
    },
    soil_test_cta: {
      text: both("Get your soil tested and upload the report."),
    },
    disclaimer: both("A guide, not a laboratory result."),
    ...overrides,
  };
}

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
  }
  const hook = fs.readFileSync(folder + "useSoilReport.ts", "utf8");
  assert.match(
    hook,
    /generateSoilReport,\s+getSoilReport,\s+regenerateSoilReport,\s+\} from "@\/actions/,
  );
});

test("report texts follow the interface language: the other language for names, English when a text is missing", () => {
  const textFor = (language) =>
    load(folder + "soilReportText.ts", {
      "next-intl": {
        useTranslations: () => (key) =>
          key === "textLanguage" ? language : key,
      },
    }).useReportText();
  const hindi = textFor("hi");
  const name = { en: "Waterlogging", hi: "जलभराव" };
  assert.equal(hindi.main(name), "जलभराव");
  assert.equal(hindi.other(name), "Waterlogging");
  assert.equal(hindi.main({ en: "Only English", hi: null }), "Only English");
  assert.equal(hindi.other({ en: "Same", hi: "Same" }), "");
  assert.equal(hindi.main(null), "");
  const english = textFor("en");
  assert.equal(english.main(name), "Waterlogging");
  assert.equal(english.other(name), "जलभराव");

  // The messages say which API language comes first.
  const messages = (locale) =>
    JSON.parse(fs.readFileSync(`src/messages/${locale}.json`, "utf8"))
      .farmerCropTimeline.smartActions.soilReport;
  assert.equal(messages("en").textLanguage, "en");
  assert.equal(messages("hi").textLanguage, "hi");
  assert.deepEqual(
    Object.keys(messages("hi")).sort(),
    Object.keys(messages("en")).sort(),
  );
});

const Card = load(folder + "SoilReportSummaryCard.tsx", {
  react: staticReact,
  "next-intl": intl,
  "@/icons": icons,
  "../../../crops/_components/CropUi": cropUi,
  "../soil-assessment/SoilAssessmentImage": "SoilAssessmentImage",
  "./SoilReportChips": chips,
  "./soilReportText": textModule,
}).default;

test("the timeline panel: Latest and count chips, three finding chips, +n more, the changes line and both buttons", () => {
  const calls = [];
  const tree = expand(
    Card({
      summary: summary({
        changes: {
          since: "2026-11-24T06:00:00+00:00",
          since_label: both("24 Nov 2026"),
          added: [{ soil_problem_id: 1, name: both("Salinity") }],
          removed: [{ soil_problem_id: 9, name: both("Hardpan") }],
        },
      }),
      variant: "timeline",
      onView: () => calls.push("view"),
      onHistory: () => calls.push("history"),
      onCreate: () => calls.push("create"),
    }),
  );
  const text = textOf(tree);
  assert.match(text, /title · titleOther/);
  assert.match(
    text,
    /fromAssessment:\{"date":"25 Nov 2026","area":"Crop area"\}/,
  );
  assert.equal(textOf(find(tree, "ReportChip")), "latest");
  assert.ok(find(tree, "SummaryCountChip"));
  const items = findAll(tree, "li");
  assert.deepEqual(
    items.slice(0, 3).map((item) => textOf(item)),
    ["Salinity", "Waterlogging", "Soil Compaction"],
  );
  assert.equal(findAll(tree, "EvidenceChip").length, 3);
  assert.equal(
    find(tree, "SoilAssessmentImage").props.imageUrl,
    "/storage/soil-problems/salinity.jpg",
  );
  assert.equal(textOf(items[3]), 'more:{"count":2}');
  assert.match(text, /changesSince:\{"date":"24 Nov 2026"\}/);
  assert.match(
    text,
    /changesNew:\{"names":"Salinity"\} · changesRemoved:\{"names":"Hardpan"\}/,
  );
  button(tree, "viewReport").props.onClick();
  button(tree, "allReports").props.onClick();
  assert.deepEqual(calls, ["view", "history"]);
  assert.equal(button(tree, "createReport"), undefined);
});

test("the timeline panel without a report offers Create report, and an empty report says nothing points to a problem", () => {
  let created = 0;
  const tree = expand(
    Card({
      summary: missing(),
      variant: "timeline",
      onView() {},
      onHistory() {},
      onCreate: () => (created += 1),
    }),
  );
  assert.match(textOf(tree), /noReportYet/);
  assert.equal(button(tree, "viewReport"), undefined);
  assert.equal(button(tree, "allReports"), undefined);
  button(tree, "createReport").props.onClick();
  assert.equal(created, 1);

  const empty = expand(
    Card({
      summary: summary({ top_findings: [], more_count: 0, changes: null }),
      variant: "timeline",
      onView() {},
    }),
  );
  assert.match(textOf(empty), /nothingFound/);
  assert.equal(findAll(empty, "li").length, 0);
});

test("the saved summary banner and the history footer row show the findings and View report or Create report", () => {
  const banner = expand(
    Card({ summary: summary(), variant: "banner", onView() {} }),
  );
  assert.match(
    textOf(banner),
    /bannerTitle:\{"summary":"5 problems found"\}Salinity, Waterlogging, Soil Compaction more:\{"count":2\}/,
  );
  assert.match(button(banner, "viewReport").props.className, /^primary/);

  const ready = expand(
    Card({
      summary: summary({ top_findings: [], more_count: 0 }),
      variant: "history",
      onView() {},
      onCreate() {},
    }),
  );
  assert.match(textOf(ready), /nothingFound/);
  assert.ok(button(ready, "viewReport"));
  const older = expand(
    Card({
      summary: missing(),
      variant: "history",
      onView() {},
      onCreate() {},
    }),
  );
  assert.match(textOf(older), /savedBeforeReports/);
  // In history, Create report is the quieter button.
  assert.match(button(older, "createReport").props.className, /^button/);
  // Without callbacks (e.g. a read-only place) no button is shown.
  assert.equal(
    buttons(expand(Card({ summary: summary(), variant: "history" }))).length,
    0,
  );
});

function reportHook(responses, start, assessmentId = 31) {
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
    "@/actions/account/farm-crop-timeline": {
      getSoilReport: respond("getSoilReport"),
      generateSoilReport: respond("generateSoilReport"),
      regenerateSoilReport: respond("regenerateSoilReport"),
    },
  });
  const props = {
    target,
    assessmentId,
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
  hook.render({ assessmentId: 32 });
  await settle();
  release({ success: true, message: "", data: report({ id: 7 }) });
  await settle();
  result = hook.render({ assessmentId: 32 });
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

class ApiError extends Error {
  constructor(message, status = 500, errors = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

test("regenerateSoilReport posts to the regenerate route of either prefix; 429 asks to wait a minute", async () => {
  const calls = [];
  let reply = () => ({ status: true, data: report(), message: "Updated." });
  const api = load("src/lib/apis/account/farm-crop-timeline.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (path, options) => {
        calls.push([path, options]);
        return reply();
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

  reply = () => {
    throw new ApiError("Too many requests. Please try again later.", 429);
  };
  assert.deepEqual(clone(await actions.regenerateSoilReport(target, 31)), {
    success: false,
    message: "smartActions.soilReport.updateThrottled",
  });
  reply = () => {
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

const reportParts = {
  "./SoilReportComparison": "SoilReportComparison",
  "./SoilReportHeader": "SoilReportHeader",
  "./SoilReportPlan": "SoilReportPlan",
  "./SoilReportProblemList": "SoilReportProblemList",
  "./SoilReportProblemSection": "SoilReportProblemSection",
  "./SoilReportStates": { SoilReportNoFindings: "SoilReportNoFindings" },
  "./SoilReportTreatmentCard": { UploadSoilTest: "UploadSoilTest" },
};

test("the report view keeps the API order, opens only the first problem, and moves to a problem from the overview", () => {
  const runtime = hooks();
  const moves = [];
  const heading = {
    focus: (options) => moves.push(["focus", options.preventScroll]),
    scrollIntoView: (options) => moves.push(["scroll", options.behavior]),
  };
  const View = load(
    folder + "SoilReportView.tsx",
    {
      react: runtime.react,
      "../../../crops/_components/CropUi": cropUi,
      "./soilReportText": textModule,
      ...reportParts,
    },
    {
      document: {
        getElementById: (id) => (moves.push(["find", id]), heading),
      },
      matchMedia: () => ({ matches: true }),
    },
  ).default;
  const value = report({
    comparison: { title: both("Compared with 24 Nov 2026") },
    missing_notice: both("Soil Colour: you answered Don't Know."),
  });
  const onUpdateReport = () => {};
  const props = {
    report: value,
    onUploadSoilTest() {},
    onOpenLatest() {},
    onUpdateReport,
  };
  let tree = runtime.render(View, props);
  const order = [tree.props.children]
    .flat(2)
    .filter(Boolean)
    .map((node) => node.type);
  assert.deepEqual(order, [
    "SoilReportHeader",
    "SoilReportComparison",
    "CropNotice",
    "SoilReportProblemList",
    "SoilReportPlan",
    "SoilReportProblemSection",
    "SoilReportProblemSection",
    "section",
    "p",
  ]);
  const sections = () => findAll(tree, "SoilReportProblemSection");
  assert.deepEqual(
    sections().map((section) => section.props.open),
    [true, false],
  );
  assert.ok(find(tree, "UploadSoilTest"));
  // Not checked: the API texts, then Upload soil test report.
  assert.equal(
    textOf(find(tree, "section")),
    "Not checked in this reportA soil test measures pH.Get your soil tested and upload the report.",
  );
  // Update report reaches the header and every problem section.
  assert.equal(
    find(tree, "SoilReportHeader").props.onUpdateReport,
    onUpdateReport,
  );
  assert.ok(
    sections().every(
      (section) => section.props.onUpdateReport === onUpdateReport,
    ),
  );

  find(tree, "SoilReportProblemList").props.onSelect(1);
  tree = runtime.render(View, props);
  assert.deepEqual(
    sections().map((section) => section.props.open),
    [true, true],
  );
  // Focus and scroll go to the second problem's heading (reduced motion: no animation).
  assert.deepEqual(moves, [
    ["find", sections()[1].props.headingId],
    ["focus", true],
    ["scroll", "auto"],
  ]);
  sections()[0].props.onToggle();
  tree = runtime.render(View, props);
  assert.deepEqual(
    sections().map((section) => section.props.open),
    [false, true],
  );

  // No findings: the no-problems block, no overview, plan or sections; no upload without Soil Test.
  const empty = runtime.render(
    load(folder + "SoilReportView.tsx", {
      react: hooks().react,
      "../../../crops/_components/CropUi": cropUi,
      "./soilReportText": textModule,
      ...reportParts,
    }).default,
    {
      report: report({
        findings: [],
        plan: [],
        no_findings: {
          title: both("No problems found from your answers"),
          text: both("This does not mean your soil is fully healthy."),
        },
      }),
    },
  );
  assert.ok(find(empty, "SoilReportNoFindings"));
  // Without Soil Test the call to upload is left out too.
  assert.doesNotMatch(textOf(empty), /Get your soil tested/);
  for (const part of [
    "SoilReportProblemList",
    "SoilReportPlan",
    "SoilReportProblemSection",
    "UploadSoilTest",
  ])
    assert.equal(find(empty, part), undefined, part);
});

test("Update report is not offered when the API says the report cannot be updated", () => {
  const runtime = hooks();
  const View = load(folder + "SoilReportView.tsx", {
    react: runtime.react,
    "../../../crops/_components/CropUi": cropUi,
    "./soilReportText": textModule,
    ...reportParts,
  }).default;
  const tree = runtime.render(View, {
    report: report({ can_regenerate: false }),
    onUpdateReport() {},
  });
  assert.equal(find(tree, "SoilReportHeader").props.onUpdateReport, undefined);
  assert.ok(
    findAll(tree, "SoilReportProblemSection").every(
      (section) => section.props.onUpdateReport === undefined,
    ),
  );
});

test("the report header: older notice with Open latest report, View answers, title in both languages and three counts", () => {
  const runtime = hooks();
  const Header = load(folder + "SoilReportHeader.tsx", {
    react: runtime.react,
    "next-intl": intl,
    "@/components/common/Tooltip": "Tooltip",
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "../soil-assessment/SoilAssessmentImage": "SoilAssessmentImage",
    "./soilReportText": textModule,
  }).default;
  let latest = 0;
  const props = {
    report: report({
      is_latest: false,
      latest_report: { assessment_id: 32, report_id: 9 },
      older_notice: both("Older report from your assessment on 24 Nov 2026."),
      generated_at_label: both("5 Dec 2026"),
    }),
    onOpenLatest: () => (latest += 1),
  };
  let tree = runtime.render(Header, props);
  assert.match(textOf(tree), /Older report from your assessment/);
  button(tree, "openLatest").props.onClick();
  assert.equal(latest, 1);
  assert.match(
    textOf(tree),
    /basedOn:\{"date":"25 Nov 2026, 11:30 AM","area":"Crop area"\}createdOn:\{"date":"5 Dec 2026"\}/,
  );
  assert.match(
    textOf(tree),
    /Your soil reportआपकी मिट्टी की रिपोर्टBased on your answers\./,
  );
  const tiles = named(tree, "CountTile");
  assert.deepEqual(
    tiles.map((tile) => [tile.props.value, tile.props.label]),
    [
      [2, "countFindings"],
      [3, "countTreatments"],
      // The third tile's label comes from the API.
      [1, "Need a soil test first"],
    ],
  );
  assert.equal(named(tree, "ReportAnswers")[0], undefined);
  const toggle = button(tree, "viewAnswers");
  assert.equal(toggle.props["aria-expanded"], false);
  toggle.props.onClick();
  tree = runtime.render(Header, props);
  assert.equal(button(tree, "hideAnswers").props["aria-expanded"], true);
  const answers = expand(named(tree, "ReportAnswers")[0]);
  assert.match(textOf(answers), /Soil Colourमिट्टी का रंगDon't Knowपता नहीं/);
  assert.equal(
    find(answers, "SoilAssessmentImage").props.imageKey,
    "soil_color_unknown",
  );

  // The latest report has no notice, and no "created on" when it matches the assessment.
  const current = runtime.render(Header, { report: report() });
  assert.doesNotMatch(textOf(current), /openLatest|createdOn/);
  // Without onUpdateReport there is no Update report button.
  assert.equal(button(current, "Update report"), undefined);
  assert.equal(find(current, "Tooltip"), undefined);
});

test("the report header offers Update report with its hint, and shows the version line of an updated report", () => {
  const Header = load(folder + "SoilReportHeader.tsx", {
    react: hooks().react,
    "next-intl": intl,
    "@/components/common/Tooltip": "Tooltip",
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "../soil-assessment/SoilAssessmentImage": "SoilAssessmentImage",
    "./soilReportText": textModule,
  }).default;
  let asked = 0;
  const tree = Header({
    report: report({
      revision: 2,
      generated_at_label: both("6 Dec 2026"),
      updated_label: both("Updated on 6 Dec 2026 · version 2"),
    }),
    onUpdateReport: () => (asked += 1),
  });
  const tooltip = find(tree, "Tooltip");
  assert.equal(
    tooltip.props.content,
    "Uses your same answers with the latest verified guidance.",
  );
  const update = button(tooltip, "Update report");
  // The hint adds information, so the button points at it.
  assert.equal(update.props["aria-describedby"], tooltip.props.id);
  assert.ok(find(update, "RefreshIcon"));
  update.props.onClick();
  assert.equal(asked, 1);
  // The version line replaces "created on" under the strip.
  assert.match(textOf(tree), /Updated on 6 Dec 2026 · version 2/);
  assert.doesNotMatch(textOf(tree), /createdOn/);
});

test("the comparison lists New, No longer found and Still found with the API labels", () => {
  const Comparison = load(folder + "SoilReportComparison.tsx", {
    "next-intl": intl,
    "./SoilReportChips": chips,
    "./soilReportText": textModule,
  }).default;
  const value = {
    title: both("Compared with your assessment on 24 Nov 2026"),
    labels: {
      added: both("New"),
      removed: both("No longer found"),
      still: both("Still found"),
    },
    added: [{ soil_problem_id: 3, name: both("Salinity") }],
    removed: [],
    still: [
      { soil_problem_id: 1, name: both("Waterlogging") },
      { soil_problem_id: 2, name: both("Soil Compaction") },
    ],
  };
  const tree = Comparison({ comparison: value });
  assert.equal(
    textOf(tree),
    "Compared with your assessment on 24 Nov 2026NewSalinityStill foundWaterlogging, Soil Compaction",
  );
  const same = Comparison({
    comparison: { ...value, added: [], still: [] },
  });
  assert.match(textOf(same), /changesNone/);
});

test("the overview rows and the plan columns come from the API", () => {
  const List = load(folder + "SoilReportProblemList.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../soil-assessment/SoilAssessmentImage": "SoilAssessmentImage",
    "./SoilReportChips": chips,
    "./soilReportText": textModule,
  }).default;
  const selected = [];
  const list = List({
    findings: [finding(0), finding(1)],
    onSelect: (index) => selected.push(index),
  });
  assert.equal(buttons(list).length, 2);
  assert.match(
    textOf(buttons(list)[1]),
    /Problem 1Problem 1 \(hi\)treatmentsCount:\{"count":2\}/,
  );
  assert.ok(find(buttons(list)[1], "PriorityChip"));
  assert.ok(find(buttons(list)[1], "EvidenceChip"));
  buttons(list)[1].props.onClick();
  assert.deepEqual(selected, [1]);

  const Plan = load(folder + "SoilReportPlan.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "./soilReportText": textModule,
  }).default;
  const value = report();
  const plan = Plan({ plan: value.plan, note: value.plan_note });
  assert.equal(
    textOf(plan),
    "planTitleBefore sowingField drainageFor: Waterlogging10 days before sowing · Around 22 Oct 2026Nothing is added to your timeline unless you choose to.",
  );
});

test("a problem section shows why it is shown, its facts and its treatment groups in API order", () => {
  const Section = load(folder + "SoilReportProblemSection.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "../soil-assessment/SoilAssessmentImage": "SoilAssessmentImage",
    "./SoilReportChips": chips,
    "./SoilReportTreatmentCard": "SoilReportTreatmentCard",
    "./soilReportText": textModule,
  }).default;
  let toggled = 0;
  const props = {
    finding: finding(0),
    headingId: "problem-0",
    open: true,
    onToggle: () => (toggled += 1),
    onShowProblem() {},
    onUploadSoilTest() {},
    onUpdateReport() {},
  };
  const tree = expand(Section(props));
  const toggle = find(tree, "button");
  assert.equal(toggle.props.id, "problem-0");
  assert.equal(toggle.props["aria-expanded"], true);
  toggle.props.onClick();
  assert.equal(toggled, 1);
  const text = textOf(tree);
  assert.match(text, /whyTitle.*Soil Problems: White Surface Deposits/);
  // Empty facts are left out.
  assert.deepEqual(
    findAll(tree, "dt").map((node) => textOf(node)),
    ["causes", "signs"],
  );
  assert.match(
    text,
    /treatmentsFor:\{"problem":"Problem 0"\}Confirm firstCheck before treating\.Main treatmentStart here\./,
  );
  const cards = findAll(tree, "SoilReportTreatmentCard");
  assert.deepEqual(
    cards.map((card) => card.props.entry.treatment_id),
    [5, 2, 3],
  );
  assert.equal(typeof cards[0].props.onUploadSoilTest, "function");
  assert.equal(cards[0].props.onUpdateReport, props.onUpdateReport);

  const closed = expand(Section({ ...props, open: false }));
  assert.equal(find(closed, "SoilReportTreatmentCard"), undefined);
  const none = expand(
    Section({
      ...props,
      finding: finding(0, {
        treatment_groups: [],
        no_treatments_notice: both("No verified treatment is available yet."),
      }),
    }),
  );
  assert.equal(
    textOf(find(none, "CropNotice")),
    "No verified treatment is available yet.",
  );
});

test("treatment cards: full with details and products, and a reference row", () => {
  const runtime = hooks();
  const TreatmentCard = load(folder + "SoilReportTreatmentCard.tsx", {
    react: runtime.react,
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilReportChips": chips,
    "./soilReportText": textModule,
  }).default;
  const full = treatment(2, {
    requires_expert_review: true,
    expert_review_label: both("Ask an expert first"),
    image_urls: ["/storage/a.jpg", "/storage/b.jpg"],
    helps_problem_ids: [1, 2],
    for_problems_label: both("For: Waterlogging, Soil Compaction"),
    fertilizer_options: [
      {
        id: 1,
        name: both("Compost"),
        image_url: "/storage/compost.jpg",
        image_missing: false,
      },
    ],
    products_note: both("Quantity depends on your crop."),
  });
  const element = TreatmentCard({ entry: full, onShowProblem() {} });
  let tree = expand(runtime.render(element.type, element.props));
  assert.equal(find(tree, "CropImage").props.src, "/storage/a.jpg");
  assert.match(textOf(find(tree, "figcaption")), /photos:\{"count":2\}/);
  assert.match(
    textOf(tree),
    /Treatment 2Treatment 2 \(hi\)10 days before sowing · Around 22 Oct 2026OrganicAsk an expert firstFor: Waterlogging, Soil CompactionShort 2/,
  );
  const toggle = button(tree, "showDetails");
  assert.equal(toggle.props["aria-expanded"], false);
  assert.doesNotMatch(textOf(tree), /Apply 2/);
  toggle.props.onClick();
  tree = expand(runtime.render(element.type, element.props));
  const details = textOf(tree);
  // Empty sections (benefits, expected improvement) are left out.
  assert.match(
    details,
    /hideDetailsAbout 2howToApplyApply 2precautionsCareful 2productOptionsCompostQuantity depends on your crop\./,
  );
  assert.doesNotMatch(details, /benefits|expectedImprovement/);
  const precautions = findAll(tree, "p").find(
    (node) => textOf(node) === "precautions",
  );
  assert.match(precautions.props.className, /text-error-700/);

  // Reference: one row that moves to the problem describing it.
  const shown = [];
  const row = expand(
    TreatmentCard({
      entry: reference(),
      onShowProblem: (index) => shown.push(index),
    }),
  );
  assert.match(
    textOf(row),
    /referenceRow:\{"name":"Deep ploughing","problem":"Waterlogging"\}Between seasons/,
  );
  row.props.onClick();
  assert.deepEqual(shown, [0]);
});

function treatmentCardModule() {
  const runtime = hooks();
  const TreatmentCard = load(folder + "SoilReportTreatmentCard.tsx", {
    react: runtime.react,
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilReportChips": chips,
    "./soilReportText": textModule,
  }).default;
  /** Renders the card with its own small components expanded. */
  return (props) => {
    const element = TreatmentCard({ onShowProblem() {}, ...props });
    return expand(runtime.render(element.type, element.props));
  };
}

test("an information-only card: warning first, details closed, then every section, photos and products without quantities", () => {
  const render = treatmentCardModule();
  let uploads = 0;
  const props = {
    entry: informationOnly(),
    onUploadSoilTest: () => (uploads += 1),
  };
  let tree = render(props);
  // The warning is always shown, with an icon, before the name.
  const text = textOf(tree);
  assert.ok(
    text.startsWith(
      "Do not use this without a soil test. Get your soil tested first.Agricultural Liming",
    ),
    text,
  );
  assert.ok(find(tree, "AlertIcon"));
  const chipTexts = findAll(tree, "ReportChip").map((chip) => textOf(chip));
  assert.deepEqual(chipTexts, [
    "Information only",
    "10 days before sowing · Around 22 Oct 2026",
    "Organic",
  ]);
  assert.match(text, /Raises soil pH\./);
  // Collapsed: the toggle uses the API title; nothing of the details yet.
  const toggle = button(tree, "For information — after a soil test");
  assert.equal(toggle.props["aria-expanded"], false);
  assert.doesNotMatch(text, /Spread and mix|Agricultural lime/);
  button(tree, "uploadSoilTest").props.onClick();
  assert.equal(uploads, 1);

  toggle.props.onClick();
  tree = render(props);
  assert.equal(button(tree, "hideDetails").props["aria-expanded"], true);
  const details = textOf(tree);
  assert.match(
    details,
    /Lime neutralises acid soil\.benefitsBetter root growthhowToApplySpread and mix into the topsoilprecautionsDo not mix with ureaexpectedImprovementpH rises over a season/,
  );
  assert.match(
    details,
    /Possible products after a soil testAgricultural limeQuantity depends on your crop, area and product\./,
  );
  assert.deepEqual(
    findAll(tree, "CropImage").map((image) => image.props.src),
    ["/storage/soil-treatments/lime.jpg", "/storage/fertilizers/lime.jpg"],
  );
  // No quantities, dose or per-area amounts anywhere on the card.
  assert.doesNotMatch(details, /kg|quantity:|dose|per acre|per hectare/i);
  assert.ok(button(tree, "uploadSoilTest"));

  // Without a Soil Test action there is no upload button.
  const noSoilTest = render({ entry: informationOnly() });
  assert.equal(button(noSoilTest, "uploadSoilTest"), undefined);
});

test("a v1 information-only card offers Update report instead of the details", () => {
  const render = treatmentCardModule();
  let asked = 0;
  const tree = render({
    entry: versionOneCard(),
    onUploadSoilTest() {},
    onUpdateReport: () => (asked += 1),
  });
  assert.match(
    textOf(tree),
    /^Do not use this without a soil test\..*Raises soil pH\.detailsInUpdatedReportupdateReport$/,
  );
  assert.equal(button(tree, "For information"), undefined);
  assert.equal(button(tree, "showDetails"), undefined);
  assert.equal(button(tree, "uploadSoilTest"), undefined);
  button(tree, "updateReport").props.onClick();
  assert.equal(asked, 1);
  // When the report cannot be updated, only the text remains.
  const fixed = render({ entry: versionOneCard() });
  assert.equal(button(fixed, "updateReport"), undefined);
  assert.match(textOf(fixed), /detailsInUpdatedReport$/);
});

test("Preparing says the answers are saved; the failure says nothing is lost and shows the reason", () => {
  const States = load(folder + "SoilReportStates.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "./soilReportText": textModule,
  });
  const preparing = expand(States.SoilReportPreparing());
  assert.equal(preparing.props.role, "status");
  assert.match(
    textOf(preparing),
    /preparingTitlepreparingTitleOtheranswersSaved/,
  );
  const failed = expand(States.SoilReportFailed({ message: "Server busy." }));
  assert.match(
    textOf(failed),
    /failedTitlefailedTitleOtherassessmentSaved.*Server busy\./,
  );
  const none = States.SoilReportNoFindings({
    noFindings: {
      title: both("No problems found from your answers"),
      text: both("This does not mean your soil is fully healthy."),
    },
  });
  assert.match(textOf(none), /No problems found from your answers/);
});
