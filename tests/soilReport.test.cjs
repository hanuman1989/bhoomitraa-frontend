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
const byId = (tree, id) => nodes(tree).find((node) => node.props?.id === id);
const buttons = (tree) => findAll(tree, "button");
const button = (tree, label) =>
  buttons(tree).find((node) => textOf(node).includes(label));
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const translator = (key, params) =>
  params ? `${key}:${JSON.stringify(params)}` : key;
const intl = { useTranslations: () => translator };
const icons = new Proxy({}, { get: (_, name) => name });
/** useReportText for an English interface. */
const reportText = {
  main: (text) => text?.en ?? "",
  other: (text) => (text?.hi && text.hi !== text.en ? text.hi : ""),
  hindi: false,
};
const textModule = { useReportText: () => reportText };
const chips = {
  EvidenceChip: "EvidenceChip",
  LightDot: "LightDot",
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
    "../soil-assessment/SoilAssessmentImage": "SoilAssessmentImage",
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
    conditional: false,
    conditional_label: null,
    warning: null,
    details_title: null,
    details_unavailable: false,
    fertilizer_title: null,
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
/** Needs a soil test first: full content, a warning and its prerequisite; never a task. */
const informationOnly = (overrides = {}) =>
  treatment(5, {
    name: both("Agricultural Liming"),
    requires_soil_test: true,
    advisory: "information_only",
    advisory_label: both("Information only"),
    conditional: true,
    conditional_label: both("Do this only after a soil test confirms it."),
    warning,
    details_title: both("For information — after a soil test"),
    fertilizer_title: both("Possible products after a soil test"),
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

/** A soil-test value behind a finding: "Nitrogen: Low". */
const labValue = (code, label, status, statusLabel) => ({
  parameter_code: code,
  status,
  standard_code: `${code}_v1`,
  label: both(label),
  status_label: both(statusLabel),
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
    light: "red",
    matched_rules: [{ id: 1, version: 1, evidence: "reported" }],
    sources: ["assessment"],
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
    supporting_lab: [],
    contradicting_lab: [],
    lab_note: null,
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
/** A finding as the problems section sends it: without its treatments. */
const withoutTreatments = ({ treatment_groups, ...rest }) => rest;
/** Section 5 as the API builds it from the findings: each item points at a card in `treatments`. */
const byProblem = (findings) =>
  findings
    .filter((item) => item.treatment_groups.length > 0)
    .map((item) => ({
      soil_problem_id: item.soil_problem_id,
      name: item.name,
      groups: item.treatment_groups.map((group) => ({
        recommendation_type: group.recommendation_type,
        label: group.label,
        items: group.items.map((entry) => ({
          treatment_id: entry.treatment_id,
          reference: entry.reference,
        })),
      })),
    }));

const question = (key, text, answer) => ({ key, question: both(text), answer });
/** "What to do?": the four questions in the API's order. */
function whatToDo(answers = {}) {
  const {
    soil_status = {
      light: "yellow",
      status_label: both("Needs some care"),
      basis_sentence: both("Based on your assessment of 25 Nov 2026."),
      note: null,
    },
    problems = {
      items: [
        {
          soil_problem_id: 1,
          name: both("Problem 0"),
          evidence: "reported",
          evidence_label: both("Reported by you"),
          light: "red",
        },
      ],
      more_count: 0,
      empty_text: null,
    },
    what_when = {
      tasks: [
        {
          treatment_id: 2,
          name: both("Treatment 2"),
          timing_label: both("10 days before sowing"),
          for_label: both("For: Problem 0"),
        },
      ],
      more_count: 0,
      empty_text: null,
    },
    take_care = {
      lines: [both("Do these only after a soil test: Agricultural Liming.")],
    },
  } = answers;
  return {
    title: both("What to do?", "क्या करना है?"),
    questions: [
      question("soil_status", "How is my soil?", soil_status),
      question("problems", "What problems were found?", problems),
      question("what_when", "What should I do, and when?", what_when),
      question("take_care", "What should I be careful about?", take_care),
    ],
    listen_text: both("Needs some care. Problem 0."),
  };
}

const frame = (number, key, title, rest) => ({
  number,
  key,
  title: both(title),
  empty_state: null,
  ...rest,
});
/** One lab tile: rated, waiting for confirmation, not comparable or not tested. */
const lab = (code, label, state, overrides = {}) => ({
  parameter_code: code,
  label: both(label),
  state,
  value_label: null,
  status: null,
  status_label: both(
    {
      pending: "Waiting for your confirmation",
      unclassified: "Cannot be compared",
      not_tested: "Not tested",
    }[state] ?? "",
  ),
  light: "grey",
  reason: null,
  reason_label: null,
  standard_code: null,
  ...overrides,
});
const rated = (code, label, status, statusLabel, value, light) =>
  lab(code, label, "classified", {
    status,
    status_label: both(statusLabel),
    value_label: both(value),
    light,
    standard_code: `${code}_v1`,
  });
const notComparable = (code, label, value, reason, why) =>
  lab(code, label, "unclassified", {
    value_label: both(value),
    reason,
    reason_label: both(`Could not compare: ${why}`),
  });
const soilTestUse = (state, label = null, usedFor = []) => ({
  state,
  confirmed_count: state === "none" ? 0 : 2,
  classified_count: state === "used" ? 2 : 0,
  pending_count: state === "pending" ? 2 : 0,
  used_for: usedFor,
  label: label && both(label),
});

const basisLabels = {
  soil_test: "Soil test",
  general: "General",
  unavailable: "Not available",
};
const nutrient = (code, label, basis, overrides = {}) => ({
  nutrient_code: code,
  label: both(label),
  basis,
  basis_label: both(basisLabels[basis]),
  row_id: null,
  soil_status: null,
  status_label: null,
  standard_code: null,
  compared_standard_code: null,
  recommended_quantity: null,
  unit_code: null,
  area_unit_code: null,
  quantity_label: null,
  none_needed: false,
  none_needed_label: null,
  crop_total: null,
  crop_total_label: null,
  reason: null,
  reason_detail: null,
  reason_label: null,
  ...overrides,
});
/** An approved amount per hectare and its total for a 1 hectare crop. */
const amount = (quantity) => ({
  row_id: 1,
  recommended_quantity: quantity,
  unit_code: "kg",
  area_unit_code: "ha",
  quantity_label: both(`${quantity} kg per hectare`),
  crop_total: quantity,
  crop_total_label: both(`For your 1 Hectare crop: about ${quantity} kg`),
});
const soilTestRow = (code, label, status, quantity) =>
  nutrient(code, label, "soil_test", {
    ...amount(quantity),
    soil_status: status.toLowerCase(),
    status_label: both(status),
    standard_code: `${code}_v1`,
    compared_standard_code: `${code}_v1`,
  });
const generalRow = (code, label, quantity, reason, reasonLabel, extra = {}) =>
  nutrient(code, label, "general", {
    ...amount(quantity),
    reason,
    reason_label: both(reasonLabel),
    ...extra,
  });
const unavailableRow = (code, label) =>
  nutrient(code, label, "unavailable", {
    reason: "no_rows",
    reason_label: both("No approved advice for this nutrient"),
  });
const warningTitle = both("General advice — use with caution");
const fullWarning = {
  title: warningTitle,
  text: both(
    "No compatible soil laboratory test is available. Confirm suitability with a soil test or qualified agriculture expert before use.",
  ),
};
const partialWarning = (names) => ({
  title: warningTitle,
  text: both(
    `These nutrients use general advice because the soil test could not be used for them: ${names}. Confirm with an expert before use.`,
  ),
});
const urea = {
  id: 7,
  name: both("Urea"),
  composition_label: both("N 46 %"),
  supplies_label: both("Contains: Nitrogen (N)"),
  supplies: ["N"],
};
const compost = (overrides = {}) => ({
  id: 1,
  name: both("Compost"),
  image_url: "/storage/fertilizers/compost.jpg",
  image_missing: false,
  treatment_ids: [5],
  conditional: true,
  for_label: both("For: Agricultural Liming"),
  conditional_label: both("Only after a soil test"),
  ...overrides,
});
const amountNote = both(
  "Product amounts are not calculated: no approved rule turns nutrient amounts into product amounts yet. Never add general and soil-test amounts together.",
);
/** Section 6 of a report without a soil test: General rows with the full warning. */
const fertilizer = (overrides = {}) =>
  frame(6, "fertilizer", "Fertilizer guidance", {
    state: "available",
    states: [
      "approved_quantity_available",
      "product_info_only",
      "quantity_unavailable",
      "lab_confirmation_required",
      "expert_review_required",
    ],
    recommendation_id: 1,
    warning: fullWarning,
    soil_test_rows: [],
    general_rows: [
      generalRow("N", "Nitrogen (N)", "80", "no_soil_test", "No soil test"),
      generalRow("K2O", "Potash (K2O)", "40", "no_soil_test", "No soil test"),
    ],
    unavailable: [],
    crop_total_note: null,
    nutrient_products: [urea],
    nutrient_products_note: both(
      "Products that contain these nutrients. They are alternatives, not a plan: do not use them all together.",
    ),
    products: [compost()],
    product_quantity: {
      state: "unavailable",
      reason: "no_approved_allocation_rule",
    },
    product_amount_note: amountNote,
    timing: {
      state: "timeline",
      activities: [
        {
          activity_id: 41,
          title: content("Basal fertilizer"),
          stage: content("Sowing"),
          window_label: both("1 Dec 2026 – 5 Dec 2026"),
        },
      ],
      note: both(
        "Fertilizer activities from your crop timeline. The timeline does not say which nutrient to apply at each one.",
      ),
    },
    existing_plans: {
      items: [{ id: 3, name: content("DAP at sowing") }],
      note: both(
        "Fertilizer you already planned or applied is not subtracted from these amounts.",
      ),
    },
    update_report: false,
    ...overrides,
  });
const action = (key, available, label, extra = {}) => ({
  key,
  available,
  label: both(label),
  ...extra,
});

/** The 8 sections of an assessment-only report; `overrides` change one section each. */
function sections(overrides = {}) {
  const parts = {
    header: frame(1, "header", "Report header", {
      farm: { id: 1, name: "Home farm" },
      crop: { id: 1, name: both("Wheat", "गेहूं") },
      variety: both("HD 2967"),
      season: both("Rabi", "रबी"),
      district: both("Jaipur"),
      area: {
        scope: "crop_area",
        label: both("Crop area"),
        cultivated_area: "1",
        area_unit: "hectare",
        text: both("1 Hectare"),
      },
      generated_at: "2026-11-25T06:00:00+00:00",
      generated_at_label: both("25 Nov 2026"),
      assessed_at: "2026-11-25T06:00:00+00:00",
      assessed_at_label: both("25 Nov 2026"),
      soil_test: null,
      soil_test_date_label: both("Not available"),
    }),
    basis: frame(2, "basis", "Report basis", {
      basis: "assessment_only",
      label: both("Assessment only"),
      sentence: both(
        "Based on your assessment of 25 Nov 2026. No soil test values were used — that is okay, the report is complete.",
      ),
      soil_test_note: both(
        "A soil test is optional. It can make the fertilizer advice match your own soil.",
      ),
      soil_test: soilTestUse("none"),
    }),
    soil_condition: frame(3, "soil_condition", "Soil condition", {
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
      answers_empty_state: null,
      lab: [],
      lab_empty_state: both(
        "Lab nutrients (N, P, K, pH…) not tested. They cannot be seen by eye.",
      ),
    }),
    problems: frame(4, "problems", "Soil problems", { findings: [] }),
    treatments: frame(5, "treatments", "Soil treatments", { by_problem: [] }),
    fertilizer: fertilizer(),
    next_actions: frame(7, "next_actions", "Next actions", {
      actions: [
        action("add_soil_test", true, "Add soil test (optional)"),
        action("review_soil_test", false, "Review soil test"),
        action("new_assessment", true, "New assessment"),
        action("update_report", true, "Update report", { highlight: false }),
        action(
          "ask_expert",
          true,
          "Not sure? Ask your agriculture expert or KVK.",
        ),
      ],
    }),
    technical: frame(8, "technical", "Technical details", {
      collapsed: true,
      measurements: [],
      matched_rules: [],
      standards: [],
      recommendation: { id: 1, rows_used: [] },
      engine_version: "3",
      snapshot_version: 3,
      generated_at: "2026-11-25T06:00:00+00:00",
    }),
  };
  return Object.fromEntries(
    Object.entries(parts).map(([key, part]) => [
      key,
      { ...part, ...overrides[key] },
    ]),
  );
}

/** A saved assessment-only report; `sections` overrides single sections. */
function report(overrides = {}) {
  const { sections: changed = {}, ...rest } = overrides;
  const findings = rest.findings ?? [finding(0), finding(1)];
  return {
    id: 7,
    assessment_id: 31,
    basis: "assessment",
    engine_version: "3",
    version_label: "saved",
    title: both("Your soil report", "आपकी मिट्टी की रिपोर्ट"),
    generated_at: "2026-11-25T06:00:00+00:00",
    generated_at_label: both("25 Nov 2026"),
    revision: 1,
    updated_label: null,
    newer_evidence_available: false,
    newer_evidence_notice: null,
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
    answers: [],
    comparison: null,
    missing_categories: [],
    missing_notice: null,
    no_findings: null,
    findings,
    treatments: { 2: treatment(2), 5: informationOnly() },
    plan: [],
    plan_note: both("Nothing is added to your timeline unless you choose to."),
    treatments_available: true,
    not_checked: null,
    soil_test_cta: null,
    disclaimer: both(
      "A guide, not a laboratory result. It changes only when you choose Update report.",
    ),
    summary: whatToDo(),
    sections: sections({
      problems: { findings: findings.map(withoutTreatments) },
      treatments: { by_problem: byProblem(findings) },
      ...changed,
    }),
    ...rest,
  };
}
/** A live report: built from the latest information, with no id, version or history. */
const live = {
  id: null,
  assessment_id: null,
  version_label: "live",
  revision: null,
  can_regenerate: false,
  disclaimer: both(
    "A guide, not a laboratory result. It is made from your latest information each time you open it.",
  ),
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
  }
  const hook = fs.readFileSync(folder + "useSoilReport.ts", "utf8");
  assert.match(
    hook,
    /generateSoilReport,\s+getSoilHealthReport,\s+getSoilReport,\s+regenerateSoilReport,\s+updateSoilHealthReport,\s+\} from "@\/actions/,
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
  assert.equal(hindi.hindi, true);
  assert.equal(hindi.main(name), "जलभराव");
  assert.equal(hindi.other(name), "Waterlogging");
  assert.equal(hindi.main({ en: "Only English", hi: null }), "Only English");
  assert.equal(hindi.other({ en: "Same", hi: "Same" }), "");
  assert.equal(hindi.main(null), "");
  const english = textFor("en");
  assert.equal(english.hindi, false);
  assert.equal(english.main(name), "Waterlogging");
  assert.equal(english.other(name), "जलभराव");

  // The messages say which API language comes first.
  const messages = (locale) =>
    JSON.parse(fs.readFileSync(`src/messages/${locale}.json`, "utf8"))
      .farmerCropTimeline.smartActions.soilReport;
  assert.equal(messages("en").textLanguage, "en");
  assert.equal(messages("hi").textLanguage, "hi");
  const keys = (value, prefix = "") =>
    Object.entries(value).flatMap(([key, item]) =>
      typeof item === "object"
        ? keys(item, `${prefix}${key}.`)
        : [`${prefix}${key}`],
    );
  assert.deepEqual(keys(messages("hi")).sort(), keys(messages("en")).sort());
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

test("the timeline panel: Latest and count chips, three finding chips, +n more, the changes line, See what to do and All reports", () => {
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
  const view = button(tree, "seeWhatToDo");
  // Touch targets are at least 48px high; the arrow follows the reading direction.
  assert.match(view.props.className, /min-h-12/);
  assert.match(find(view, "ArrowRightIcon").props.className, /rtl:rotate-180/);
  view.props.onClick();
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
  assert.equal(button(tree, "seeWhatToDo"), undefined);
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

test("the timeline panel before any assessment still opens the crop's report: View soil report, a big touch target, no counts or history", () => {
  let viewed = 0;
  const tree = expand(
    Card({
      summary: null,
      variant: "timeline",
      onView: () => (viewed += 1),
      onHistory() {},
    }),
  );
  assert.equal(textOf(tree), "title · titleOthernoAssessmentYetviewSoilReport");
  assert.equal(find(tree, "h4").props.id, tree.props["aria-labelledby"]);
  const open = button(tree, "viewSoilReport");
  assert.match(open.props.className, /min-h-12/);
  assert.match(find(open, "ArrowRightIcon").props.className, /rtl:rotate-180/);
  open.props.onClick();
  assert.equal(viewed, 1);
  // Nothing claims an assessment, a count, a finding or a history.
  assert.equal(button(tree, "allReports"), undefined);
  assert.equal(button(tree, "createReport"), undefined);
  assert.equal(find(tree, "SummaryCountChip"), undefined);
  assert.doesNotMatch(textOf(tree), /fromAssessment|latest|nothingFound/);
  assert.equal(
    buttons(expand(Card({ summary: null, variant: "timeline" }))).length,
    0,
  );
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

test("the report view: What to do?, then the 8 sections by their number with their empty states, and the disclaimer", () => {
  const moves = [];
  const View = load(folder + "SoilReportView.tsx", {
    react: staticReact,
    "./SoilReportBasis": "SoilReportBasis",
    "./SoilReportDetails": "SoilReportDetails",
    "./SoilReportFertilizer": "SoilReportFertilizer",
    "./SoilReportHeader": "SoilReportHeader",
    "./SoilReportNextActions": "SoilReportNextActions",
    "./SoilReportProblems": "SoilReportProblems",
    "./SoilReportSection": {
      __esModule: true,
      default: "SoilReportSection",
      sectionHeadingId: (id) => `${id}-title`,
      showHeading: (id) => moves.push(id),
    },
    "./SoilReportSoilCondition": "SoilReportSoilCondition",
    "./SoilReportTechnical": "SoilReportTechnical",
    "./SoilReportTreatments": "SoilReportTreatments",
    "./SoilReportWhatToDo": "SoilReportWhatToDo",
    "./soilReportText": textModule,
  }).default;
  const value = report({
    missing_notice: both("Soil Colour: you answered Don't Know."),
    sections: {
      treatments: { empty_state: both("No treatment is available yet.") },
      next_actions: {
        actions: [
          action("review_soil_test", true, "Review soil test"),
          action("update_report", true, "Update report"),
        ],
      },
    },
  });
  // The API numbers the sections; the view follows the numbers.
  value.sections = { technical: value.sections.technical, ...value.sections };
  const handlers = {
    onHowTo() {},
    onOpenLatest() {},
    onOpenSoilTest() {},
    onNewAssessment() {},
    onUpdateReport() {},
    onRefresh() {},
  };
  const tree = View({ report: value, ...handlers });
  const [header, summaryBlock, list, disclaimer] = tree.props.children;
  assert.equal(header.type, "SoilReportHeader");
  assert.equal(header.props.onUpdateReport, handlers.onUpdateReport);
  assert.equal(summaryBlock.type, "SoilReportWhatToDo");
  assert.equal(summaryBlock.props.summary, value.summary);
  assert.equal(summaryBlock.props.onHowTo, handlers.onHowTo);
  assert.ok(list.every((section) => section.type === "SoilReportSection"));
  assert.deepEqual(
    [...list].map((section) => [
      section.props.number,
      section.props.id,
      section.props.children.type,
    ]),
    [
      [1, "id-header", "SoilReportDetails"],
      [2, "id-basis", "SoilReportBasis"],
      [3, "id-soil_condition", "SoilReportSoilCondition"],
      [4, "id-problems", "SoilReportProblems"],
      [5, "id-treatments", "SoilReportTreatments"],
      [6, "id-fertilizer", "SoilReportFertilizer"],
      [7, "id-next_actions", "SoilReportNextActions"],
      [8, "id-technical", "SoilReportTechnical"],
    ],
  );
  // An empty section stays, with the API's empty state.
  assert.equal(list[4].props.emptyState.en, "No treatment is available yet.");
  assert.equal(list[0].props.emptyState, null);
  const part = (key) =>
    list.find((section) => section.props.id === `id-${key}`).props.children
      .props;
  assert.equal(part("basis").soilTestAction.key, "review_soil_test");
  assert.equal(part("soil_condition").missingNotice, value.missing_notice);
  // Section 5 is built from its own section (by_problem), the report's cards and section 4's findings.
  assert.equal(part("treatments").section, value.sections.treatments);
  assert.equal(part("treatments").treatments, value.treatments);
  assert.equal(part("treatments").findings, value.sections.problems.findings);
  assert.equal(part("treatments").onUpdateReport, handlers.onUpdateReport);
  assert.equal(part("fertilizer").onUpdateReport, handlers.onUpdateReport);
  assert.equal(part("next_actions").live, false);
  assert.equal(part("next_actions").updateHint, value.regenerate_texts.hint);
  assert.equal(part("next_actions").onRefresh, handlers.onRefresh);
  assert.equal(disclaimer.props.children, value.disclaimer.en);

  // "+ n more" moves to the section's heading.
  summaryBlock.props.onShowSection("treatments");
  assert.deepEqual(moves, ["id-treatments-title"]);

  // A report the API cannot update offers no Update report anywhere.
  const fixed = View({
    report: report({ ...live }),
    ...handlers,
  });
  const fixedList = fixed.props.children[2];
  assert.equal(fixed.props.children[0].props.onUpdateReport, undefined);
  for (const key of ["treatments", "fertilizer", "next_actions"])
    assert.equal(
      fixedList.find((section) => section.props.id === `id-${key}`).props
        .children.props.onUpdateReport,
      undefined,
      key,
    );
  assert.equal(
    fixedList.find((section) => section.props.id === "id-next_actions").props
      .children.props.live,
    true,
  );
});

test("a numbered section shows its number, title and empty state; its heading takes focus when moved to", () => {
  const moves = [];
  const Section = load(
    folder + "SoilReportSection.tsx",
    { "./soilReportText": textModule },
    {
      document: {
        getElementById: (id) => (
          moves.push(["find", id]),
          {
            focus: (options) => moves.push(["focus", options.preventScroll]),
            scrollIntoView: (options) =>
              moves.push(["scroll", options.block, options.behavior]),
          }
        ),
      },
      matchMedia: () => ({ matches: true }),
    },
  );
  const tree = Section.default({
    id: "report-problems",
    number: 4,
    title: both("Soil problems"),
    emptyState: both("No problems were found."),
  });
  assert.equal(tree.props["aria-labelledby"], "report-problems-title");
  const heading = find(tree, "h3");
  assert.equal(heading.props.id, "report-problems-title");
  assert.equal(heading.props.tabIndex, -1);
  assert.equal(textOf(tree), "4Soil problemsNo problems were found.");
  // Reduced motion: no animation.
  Section.showHeading("report-problems-title");
  assert.deepEqual(moves, [
    ["find", "report-problems-title"],
    ["focus", true],
    ["scroll", "start", "auto"],
  ]);
});

test("the report header: a saved report shows its version and, with newer information, the banner with Update report", () => {
  const Header = load(folder + "SoilReportHeader.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilReportChips": chips,
    "./soilReportText": textModule,
  }).default;
  let updates = 0;
  const notice = both(
    "Your soil test has new confirmed values. Update the report to use them.",
  );
  const saved = Header({
    report: report({
      revision: 2,
      generated_at_label: both("6 Dec 2026"),
      newer_evidence_available: true,
      newer_evidence_notice: notice,
    }),
    onUpdateReport: () => (updates += 1),
  });
  const text = textOf(saved);
  assert.match(text, /Your soil reportआपकी मिट्टी की रिपोर्ट/);
  assert.match(text, /versionLine:\{"revision":2,"date":"6 Dec 2026"\}/);
  assert.match(text, /Your soil test has new confirmed values\./);
  const update = button(saved, "Update report");
  assert.match(update.props.className, /^primary .*min-h-12/);
  assert.ok(find(update, "RefreshIcon"));
  update.props.onClick();
  assert.equal(updates, 1);
  assert.equal(find(saved, "ReportChip"), undefined);
  // Without Update report the banner still says why the report is behind.
  const fixed = Header({
    report: report({
      newer_evidence_available: true,
      newer_evidence_notice: notice,
    }),
  });
  assert.match(textOf(fixed), /new confirmed values/);
  assert.equal(button(fixed, "Update report"), undefined);

  // Live: the label, no version, no banner, no "up to date".
  const current = Header({
    report: report({
      ...live,
      newer_evidence_available: true,
      newer_evidence_notice: notice,
    }),
    onUpdateReport() {},
  });
  assert.equal(textOf(find(current, "ReportChip")), "liveReport");
  assert.doesNotMatch(
    textOf(current),
    /versionLine|new confirmed values|upToDate|Update report/,
  );
});

test("an older report offers Open latest report", () => {
  const Header = load(folder + "SoilReportHeader.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "../../../crops/_components/CropUi": cropUi,
    "./SoilReportChips": chips,
    "./soilReportText": textModule,
  }).default;
  let latest = 0;
  const tree = Header({
    report: report({
      is_latest: false,
      latest_report: { assessment_id: 32, report_id: 9 },
      older_notice: both("Older report from your assessment on 24 Nov 2026."),
    }),
    onOpenLatest: () => (latest += 1),
  });
  assert.match(textOf(tree), /^Older report from your assessment/);
  button(tree, "openLatest").props.onClick();
  assert.equal(latest, 1);
  assert.doesNotMatch(textOf(Header({ report: report() })), /openLatest/);
});

test("What to do? answers four questions in the API order, with Listen, a word beside every light, How to do it and + n more", () => {
  const WhatToDo = reportModules(staticReact, {
    "./SoilReportListenButton": "SoilReportListenButton",
  })("SoilReportWhatToDo").default;
  const howTo = [];
  const shown = [];
  const value = report({
    summary: whatToDo({
      problems: { ...whatToDo().questions[1].answer, more_count: 2 },
      what_when: { ...whatToDo().questions[2].answer, more_count: 1 },
    }),
  });
  const raw = WhatToDo({
    summary: value.summary,
    findings: value.findings,
    onHowTo: (id) => howTo.push(id),
    onShowSection: (key) => shown.push(key),
  });
  const tree = expand(raw);
  assert.match(textOf(find(tree, "h3")), /^What to do\?$/);
  assert.deepEqual(
    findAll(tree, "h4").map((node) => textOf(node)),
    [
      "1How is my soil?",
      "2What problems were found?",
      "3What should I do, and when?",
      "4What should I be careful about?",
    ],
  );
  assert.equal(
    find(tree, "SoilReportListenButton").props.text,
    "Needs some care. Problem 0.",
  );
  // The status: an icon and a colour, and always the word.
  assert.match(
    textOf(tree),
    /Needs some careBased on your assessment of 25 Nov 2026\./,
  );
  assert.ok(find(tree, "AlertIcon"));
  // Each problem: its light, name, priority (from the finding) and evidence.
  assert.deepEqual(
    named(raw, "LightDot").map((dot) => dot.props.light),
    ["red"],
  );
  assert.match(textOf(tree), /Problem 0High priorityReported by you/);
  // Tasks with When, What, For and How to do it.
  assert.match(
    textOf(tree),
    /10 days before sowingTreatment 2For: Problem 0howToDo/,
  );
  button(tree, "howToDo").props.onClick();
  assert.deepEqual(howTo, [2]);
  button(tree, 'more:{"count":2}').props.onClick();
  button(tree, 'more:{"count":1}').props.onClick();
  assert.deepEqual(shown, ["problems", "treatments"]);
  assert.match(
    textOf(tree),
    /Do these only after a soil test: Agricultural Liming\.$/,
  );

  // Nothing found: the API's texts; no How to do it without the sheet.
  const empty = expand(
    WhatToDo({
      summary: whatToDo({
        soil_status: {
          light: "grey",
          status_label: both("We cannot tell yet"),
          basis_sentence: both("No assessment and no usable soil test yet."),
          note: null,
        },
        problems: {
          items: [],
          more_count: 0,
          empty_text: both("Do the soil assessment to check for problems."),
        },
        what_when: {
          tasks: [],
          more_count: 0,
          empty_text: both("Nothing to do now."),
        },
      }),
      findings: [],
      onShowSection() {},
    }),
  );
  assert.ok(find(empty, "CircleHelpIcon"));
  assert.match(
    textOf(empty),
    /We cannot tell yet.*Do the soil assessment to check for problems\..*Nothing to do now\./,
  );
  assert.equal(button(empty, "howToDo"), undefined);
  assert.equal(button(empty, "more"), undefined);
});

test("Listen reads the text aloud in the report's language; a second press stops it; nothing where the browser cannot speak", () => {
  const spoken = [];
  let cancelled = 0;
  class Utterance {
    constructor(text) {
      this.text = text;
    }
  }
  const window = {
    speechSynthesis: {
      speak: (utterance) => spoken.push(utterance),
      cancel: () => (cancelled += 1),
    },
  };
  const runtime = hooks();
  const { useListen } = load(
    folder + "useListen.ts",
    {
      react: runtime.react,
      "./soilReportText": {
        useReportText: () => ({ ...reportText, hindi: true }),
      },
    },
    { window, SpeechSynthesisUtterance: Utterance },
  );
  let listen = runtime.render(useListen);
  assert.equal(listen.supported, true);
  listen.toggle("मिट्टी की देखभाल करें");
  listen = runtime.render(useListen);
  assert.equal(listen.speaking, true);
  assert.deepEqual(
    spoken.map((utterance) => [utterance.text, utterance.lang]),
    [["मिट्टी की देखभाल करें", "hi-IN"]],
  );
  // Stop.
  listen.toggle("मिट्टी की देखभाल करें");
  listen = runtime.render(useListen);
  assert.equal(listen.speaking, false);
  assert.equal(spoken.length, 1);
  assert.equal(cancelled, 2);
  // The voice finishing resets the button.
  listen.toggle("Again");
  spoken[1].onend();
  assert.equal(runtime.render(useListen).speaking, false);

  const toggled = [];
  const Button = (state) =>
    load(folder + "SoilReportListenButton.tsx", {
      "next-intl": intl,
      "@/icons": icons,
      "../../../crops/_components/CropUi": cropUi,
      "./useListen": {
        useListen: () => ({ ...state, toggle: (text) => toggled.push(text) }),
      },
    }).default;
  assert.equal(Button({ supported: false })({ text: "Hello" }), null);
  const playing = Button({ supported: true, speaking: true })({
    text: "Hello",
  });
  assert.equal(playing.props["aria-pressed"], true);
  assert.match(playing.props.className, /min-h-12/);
  assert.equal(textOf(playing), "stopListening");
  playing.props.onClick();
  assert.deepEqual(toggled, ["Hello"]);
});

test("section 1: the farm, crop, area and dates; a value the API does not have is left out", () => {
  const Details = reportModules()("SoilReportDetails").default;
  const header = sections().header;
  const rows = (section) =>
    findAll(expand(Details({ section })), "div").map((row) => textOf(row));
  assert.deepEqual(rows(header), [
    "details.farmHome farm",
    "details.cropWheat",
    "details.varietyHD 2967",
    "details.seasonRabi",
    "details.districtJaipur",
    "details.area1 Hectare · Crop area",
    "details.reportDate25 Nov 2026",
    "details.assessmentDate25 Nov 2026",
    "details.soilTestDateNot available",
  ]);
  const tested = rows({
    ...header,
    variety: null,
    soil_test: {
      soil_test_id: 1,
      date: "2026-11-20",
      date_label: both("20 Nov 2026"),
      age_label: both("less than a month"),
      is_old: false,
      area_scope: "crop_area",
      area_label: both("Crop area"),
    },
    soil_test_date_label: both("20 Nov 2026"),
  });
  assert.ok(!tested.some((row) => row.startsWith("details.variety")));
  assert.deepEqual(tested.slice(-2), [
    "details.soilTestDate20 Nov 2026 · less than a month",
    "details.soilTestAreaCrop area",
  ]);
});

test("section 2: the basis badge and sentence, how the soil test took part, and the API's soil test button", () => {
  const Basis = reportModules()("SoilReportBasis").default;
  let opened = 0;
  const pending = {
    ...sections().basis,
    basis: "combined",
    label: both("Assessment + soil test"),
    sentence: both("Based on your assessment and your soil test."),
    soil_test_note: null,
    soil_test: soilTestUse(
      "pending",
      "Your soil test values are waiting for your confirmation, so they were not used.",
    ),
  };
  const tree = expand(
    Basis({
      section: pending,
      soilTestAction: action("review_soil_test", true, "Review soil test"),
      onOpenSoilTest: () => (opened += 1),
    }),
  );
  assert.equal(
    textOf(tree),
    "Assessment + soil testBased on your assessment and your soil test.Your soil test values are waiting for your confirmation, so they were not used.Review soil test",
  );
  // Saved but not used is never shown as used.
  const usage = findAll(tree, "p")[1];
  assert.match(usage.props.className, /warning/);
  button(tree, "Review soil test").props.onClick();
  assert.equal(opened, 1);

  const used = expand(
    Basis({
      section: {
        ...pending,
        soil_test: soilTestUse(
          "used",
          "Your soil test was used for: soil condition, fertilizer guidance.",
          ["soil_condition", "fertilizer"],
        ),
      },
    }),
  );
  assert.match(findAll(used, "p")[1].props.className, /success/);
  assert.equal(buttons(used).length, 0);
  // No soil test: the optional line, no usage line.
  const none = expand(
    Basis({
      section: sections().basis,
      soilTestAction: action("add_soil_test", true, "Add soil test (optional)"),
      onOpenSoilTest() {},
    }),
  );
  assert.match(textOf(none), /A soil test is optional\./);
  assert.equal(findAll(none, "p").length, 2);
  assert.ok(button(none, "Add soil test (optional)"));
});

test("section 3, lab tiles: rated, waiting, cannot be compared with the reason, not tested; one never hides another", () => {
  const SoilCondition = reportModules()("SoilReportSoilCondition").default;
  const section = {
    ...sections().soil_condition,
    lab: [
      rated("nitrogen", "Nitrogen", "low", "Low", "8 kg/ha", "red"),
      lab("phosphorus", "Phosphorus", "pending", {
        value_label: both("12 kg/ha"),
      }),
      notComparable(
        "potassium",
        "Potassium",
        "15 ppm",
        "unit_mismatch",
        "unit does not match the standard",
      ),
      lab("organic_carbon", "Organic Carbon", "not_tested"),
    ],
    lab_empty_state: null,
  };
  const tree = expand(
    SoilCondition({
      section,
      missingNotice: both("Soil Colour: you answered Don't Know."),
    }),
  );
  const [answers, tiles] = findAll(tree, "ul");
  assert.match(textOf(answers), /Soil Colourमिट्टी का रंगDon't Knowपता नहीं/);
  assert.equal(
    find(answers, "SoilAssessmentImage").props.imageKey,
    "soil_color_unknown",
  );
  assert.equal(
    textOf(find(tree, "CropNotice")),
    "Soil Colour: you answered Don't Know.",
  );
  const items = findAll(tiles, "li");
  assert.deepEqual(
    items.map((item) => textOf(item)),
    [
      "NitrogenLow8 kg/ha",
      "PhosphorusWaiting for your confirmation12 kg/ha",
      "PotassiumCannot be compared15 ppmCould not compare: unit does not match the standard",
      "Organic CarbonNot tested",
    ],
  );
  // Every light has its word beside it.
  assert.deepEqual(
    items
      .map(
        (item) =>
          findAll(item, "span").find((span) => span.props["aria-hidden"]).props
            .className,
      )
      .map((className) => className.match(/bg-(error|gray)-\d+/)[0]),
    ["bg-error-500", "bg-gray-400", "bg-gray-400", "bg-gray-400"],
  );

  // Nothing to show: the API's empty texts, never an empty list.
  const empty = expand(
    SoilCondition({
      section: {
        ...section,
        answers: [],
        answers_empty_state: both(
          "Soil assessment not completed. You can do it any time.",
        ),
        lab: [],
        lab_empty_state: both("Lab nutrients (N, P, K, pH…) not tested."),
      },
      missingNotice: null,
    }),
  );
  assert.equal(
    textOf(empty),
    "answersTitleSoil assessment not completed. You can do it any time.labTitleLab nutrients (N, P, K, pH…) not tested.",
  );
  assert.equal(findAll(empty, "ul").length, 0);
});

test("section 4, problems: all closed at first; open, the soil test's note, the no-treatment note, its values, why it is shown and the facts", () => {
  const runtime = hooks();
  const Problems = reportModules(runtime.react)("SoilReportProblems").default;
  const confirm = finding(1, {
    evidence: "requires_confirmation",
    evidence_label: both("Needs confirmation"),
    sources: ["assessment", "soil_test"],
    contradicting_lab: [labValue("nitrogen", "Nitrogen", "high", "Good")],
    lab_note: both(
      "Your soil assessment pointed to this problem, but your soil test does not show it. Check the field again or ask an agriculture expert before treating it.",
    ),
    // Section 5 lists only problems with treatments: this one's note is here.
    treatment_groups: [],
    no_treatments_notice: both(
      "No verified treatment is available for this problem yet. Ask your local agriculture expert.",
    ),
  });
  const section = {
    ...sections().problems,
    findings: [
      withoutTreatments(
        finding(0, {
          evidence: "lab_supported",
          evidence_label: both("Confirmed by soil test"),
          supporting_lab: [labValue("nitrogen", "Nitrogen", "low", "Low")],
        }),
      ),
      withoutTreatments(confirm),
    ],
  };
  const render = () => expand(runtime.render(Problems, { section }));
  let tree = render();
  const toggles = () =>
    findAll(tree, "h4").map((heading) => find(heading, "button"));
  assert.deepEqual(
    toggles().map((toggle) => [toggle.props.id, toggle.props["aria-expanded"]]),
    [
      ["id0-problem-0", false],
      ["id0-problem-1", false],
    ],
  );
  // Closed rows still say the problem, its priority and how it is known.
  assert.match(
    textOf(toggles()[1]),
    /Problem 1Problem 1 \(hi\)High priorityNeeds confirmation/,
  );
  assert.doesNotMatch(textOf(tree), /About problem/);

  toggles()[1].props.onClick();
  tree = render();
  assert.deepEqual(
    toggles().map((toggle) => toggle.props["aria-expanded"]),
    [false, true],
  );
  assert.equal(byId(tree, "id0-problem-0-panel"), undefined);
  const panel = byId(tree, "id0-problem-1-panel");
  const text = textOf(panel);
  assert.match(
    text,
    /^About problem 1Your soil assessment pointed to this problem, but your soil test does not show it\./,
  );
  assert.equal(find(panel, "CropNotice").props.warning, true);
  assert.match(
    text,
    /before treating it.No verified treatment is available for this problem yet. Ask your local agriculture expert.soilTestShows/,
  );
  assert.match(text, /soilTestShowsNitrogen:Good/);
  assert.match(text, /whyTitleSoil Problems: White Surface Deposits/);
  // Empty facts are left out.
  assert.deepEqual(
    findAll(panel, "dt").map((node) => textOf(node)),
    ["causes", "signs"],
  );
  // A problem is never dismissed.
  assert.doesNotMatch(textOf(tree), /No action needed/i);

  toggles()[0].props.onClick();
  tree = render();
  const supported = byId(tree, "id0-problem-0-panel");
  assert.match(textOf(supported), /soilTestShowsNitrogen:Low/);
  // Lab support needs no note, and a problem with treatments has no no-treatment note.
  assert.equal(find(supported, "CropNotice"), undefined);
  assert.doesNotMatch(textOf(supported), /No verified treatment/);

  // No findings: the section shows only its empty state.
  assert.equal(
    reportModules()("SoilReportProblems").default({
      section: { ...section, findings: [] },
    }),
    null,
  );
});

test("section 5 follows by_problem: each card once from the treatments map, rows that move to it, the soil test's note and conditional cards kept", () => {
  const moves = [];
  const Treatments = reportModules(
    staticReact,
    {},
    {
      document: {
        getElementById: (id) => ({
          focus: () => moves.push(id),
          scrollIntoView() {},
        }),
      },
      matchMedia: () => ({ matches: false }),
    },
  )("SoilReportTreatments").default;
  const item = (id, isReference = false) => ({
    treatment_id: id,
    reference: isReference,
  });
  const group = (type, label, items) => ({
    recommendation_type: type,
    label: both(label),
    items,
  });
  const ploughing = treatment(3, {
    name: both("Deep ploughing"),
    timing_label: both("Between seasons"),
  });
  const treatments = {
    2: treatment(2),
    3: ploughing,
    5: informationOnly({ owner_finding_index: 1 }),
  };
  const findings = [
    finding(0),
    finding(1, {
      evidence: "requires_confirmation",
      lab_note: both("Your soil test does not show this. Check first."),
    }),
    finding(2),
  ].map(withoutTreatments);
  const section = frame(5, "treatments", "Soil treatments", {
    by_problem: [
      {
        soil_problem_id: 1,
        name: both("Problem 0"),
        groups: [group("primary", "Main treatment", [item(2), item(3)])],
      },
      {
        soil_problem_id: 2,
        name: both("Problem 1"),
        groups: [
          group("confirmation", "Confirm first", [item(5)]),
          // Treatment 2 again, not marked as a reference: still never a second card.
          group("primary", "Main treatment", [item(3, true), item(2)]),
        ],
      },
      {
        soil_problem_id: 3,
        name: both("Problem 2"),
        groups: [group("primary", "Main treatment", [item(99)])],
      },
    ],
  });
  const howTo = [];
  let uploads = 0;
  const tree = expand(
    Treatments({
      section,
      treatments,
      findings,
      onHowTo: (id) => howTo.push(id),
      onOpenSoilTest: () => (uploads += 1),
    }),
  );
  assert.deepEqual(
    findAll(tree, "h4").map((heading) => [heading.props.id, textOf(heading)]),
    [
      ["id-treatments-1", 'treatmentsFor:{"problem":"Problem 0"}'],
      ["id-treatments-2", 'treatmentsFor:{"problem":"Problem 1"}'],
      ["id-treatments-3", 'treatmentsFor:{"problem":"Problem 2"}'],
    ],
  );
  const text = textOf(tree);
  assert.match(
    text,
    /Main treatmentTreatment 2.*Deep ploughing.*Your soil test does not show this\. Check first\.Confirm firstDo not use this.*Do this only after a soil test confirms it\..*Main treatmentreferenceRow/,
  );
  // The soil test's note sits above the treatments of the problem it questions, and only there.
  const notes = findAll(tree, "CropNotice");
  assert.deepEqual(
    notes.map((note) => [note.props.warning, textOf(note)]),
    [[true, "Your soil test does not show this. Check first."]],
  );
  // Three cards, each once; the conditional one stays visible with Upload soil test.
  for (const card of buttons(tree).filter((node) => textOf(node) === "howToDo"))
    card.props.onClick();
  assert.deepEqual(howTo, [2, 3, 5]);
  button(tree, "uploadSoilTest").props.onClick();
  assert.equal(uploads, 1);
  // Both repeats under Problem 1 are rows that move to Problem 0, where the cards are.
  const rows = buttons(tree).filter((node) =>
    textOf(node).startsWith("referenceRow"),
  );
  assert.deepEqual(
    rows.map((row) => textOf(row)),
    [
      'referenceRow:{"name":"Deep ploughing","problem":"Problem 0"}Between seasons',
      'referenceRow:{"name":"Treatment 2","problem":"Problem 0"}10 days before sowing',
    ],
  );
  for (const row of rows) row.props.onClick();
  assert.deepEqual(moves, ["id-treatments-1", "id-treatments-1"]);
  // A treatment missing from the map is left out; the group shows nothing else.
  assert.doesNotMatch(text, /99/);

  // A reference whose card is nowhere shows the card instead of a row to nothing.
  const alone = expand(
    Treatments({
      section: frame(5, "treatments", "Soil treatments", {
        by_problem: [
          {
            soil_problem_id: 2,
            name: both("Problem 1"),
            groups: [group("primary", "Main treatment", [item(3, true)])],
          },
        ],
      }),
      treatments: { 3: { ...ploughing, owner_finding_index: 7 } },
      findings,
      onHowTo() {},
    }),
  );
  assert.ok(button(alone, "howToDo"));
  assert.equal(button(alone, "referenceRow"), undefined);
});

function treatmentCard(props) {
  const TreatmentCard = reportModules()("SoilReportTreatmentCard").default;
  return expand(TreatmentCard({ onShowProblem() {}, onHowTo() {}, ...props }));
}

test("a treatment card: photo, name, timing, type, expert chip, the problems it helps, the products by name and How to do it", () => {
  const howTo = [];
  const tree = treatmentCard({
    treatment: treatment(2, {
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
    }),
    onHowTo: (id) => howTo.push(id),
  });
  assert.equal(find(tree, "CropImage").props.src, "/storage/a.jpg");
  assert.match(textOf(find(tree, "figcaption")), /photos:\{"count":2\}/);
  assert.equal(
    textOf(tree),
    'photos:{"count":2}Treatment 2Treatment 2 (hi)10 days before sowing · Around 22 Oct 2026OrganicAsk an expert firstFor: Waterlogging, Soil CompactionShort 2anyOneOfTheseComposthowToDo',
  );
  // The steps and precautions are in the How to do it sheet, not on the card.
  assert.doesNotMatch(textOf(tree), /Apply 2|Careful 2|About 2/);
  const open = button(tree, "howToDo");
  assert.match(open.props.className, /min-h-12/);
  open.props.onClick();
  assert.deepEqual(howTo, [2]);
});

test("an information-only card: the warning first, its prerequisite, products without quantities, How to do it and Upload soil test", () => {
  const howTo = [];
  let uploads = 0;
  const tree = treatmentCard({
    treatment: informationOnly(),
    onHowTo: (id) => howTo.push(id),
    onOpenSoilTest: () => (uploads += 1),
  });
  const text = textOf(tree);
  assert.ok(
    text.startsWith(
      "Do not use this without a soil test. Get your soil tested first.Agricultural Liming",
    ),
    text,
  );
  assert.ok(find(tree, "AlertIcon"));
  assert.deepEqual(
    findAll(tree, "span")
      .filter((node) => /rounded-full border/.test(node.props.className))
      .map((chip) => textOf(chip)),
    [
      "Information only",
      "10 days before sowing · Around 22 Oct 2026",
      "Organic",
    ],
  );
  // A conditional treatment is never a task to do now.
  assert.match(text, /Do this only after a soil test confirms it\./);
  assert.match(
    text,
    /Raises soil pH\.Possible products after a soil testAgricultural lime/,
  );
  // No photo for information only, and no quantities anywhere.
  assert.equal(find(tree, "figure"), undefined);
  assert.doesNotMatch(text, /kg|quantity:|dose|per acre|per hectare/i);
  button(tree, "howToDo").props.onClick();
  button(tree, "uploadSoilTest").props.onClick();
  assert.deepEqual(howTo, [5]);
  assert.equal(uploads, 1);
  // Without a Soil Test action there is no upload button.
  assert.equal(
    button(treatmentCard({ treatment: informationOnly() }), "uploadSoilTest"),
    undefined,
  );
});

test("a card from a report built before v2 offers Update report instead of How to do it", () => {
  let asked = 0;
  const tree = treatmentCard({
    treatment: versionOneCard(),
    onOpenSoilTest() {},
    onUpdateReport: () => (asked += 1),
  });
  assert.match(
    textOf(tree),
    /Raises soil pH\.detailsInUpdatedReportupdateReportuploadSoilTest$/,
  );
  assert.equal(button(tree, "howToDo"), undefined);
  button(tree, "updateReport").props.onClick();
  assert.equal(asked, 1);
  // When the report cannot be updated, only the text remains.
  const fixed = treatmentCard({ treatment: versionOneCard() });
  assert.equal(button(fixed, "updateReport"), undefined);
  assert.match(textOf(fixed), /detailsInUpdatedReport$/);

  // Reference: one row that moves to the problem describing it.
  const shown = [];
  const row = treatmentCard({
    treatment: treatment(3, {
      name: both("Deep ploughing"),
      timing_label: both("Between seasons"),
    }),
    describedUnder: both("Waterlogging"),
    onShowProblem: () => shown.push("moved"),
  });
  assert.match(
    textOf(row),
    /referenceRow:\{"name":"Deep ploughing","problem":"Waterlogging"\}Between seasons/,
  );
  assert.match(find(row, "ArrowRightIcon").props.className, /rtl:rotate-180/);
  row.props.onClick();
  assert.deepEqual(shown, ["moved"]);
});

test("the How to do it sheet: when, the prerequisite, what it is, the steps, the benefits, Take care, photos and products; Listen reads it", () => {
  const HowTo = reportModules()("SoilReportHowTo");
  const tree = expand(HowTo.default({ treatment: informationOnly() }));
  assert.equal(
    textOf(tree),
    [
      "10 days before sowing · Around 22 Oct 2026",
      "Do this only after a soil test confirms it.",
      "Do not use this without a soil test. Get your soil tested first.",
      "Raises soil pH.",
      "Lime neutralises acid soil.",
      "howToApplySpread and mix into the topsoil",
      "benefitsBetter root growth",
      "expectedImprovementpH rises over a season",
      "takeCareDo not mix with urea",
      "Possible products after a soil testAgricultural lime",
      "Quantity depends on your crop, area and product.",
    ].join(""),
  );
  const takeCare = findAll(tree, "div").find((node) =>
    textOf(node).startsWith("takeCare"),
  );
  assert.match(takeCare.props.className, /bg-error-50/);
  // Line breaks the admin typed are kept.
  assert.ok(
    findAll(tree, "p").some((node) =>
      /whitespace-pre-line/.test(node.props.className),
    ),
  );
  assert.deepEqual(
    findAll(tree, "CropImage").map((image) => image.props.src),
    ["/storage/soil-treatments/lime.jpg", "/storage/fertilizers/lime.jpg"],
  );
  // Empty sections are left out.
  const plain = textOf(expand(HowTo.default({ treatment: treatment(2) })));
  assert.doesNotMatch(plain, /benefits|expectedImprovement|Do this only/);

  assert.equal(
    HowTo.howToListenText(informationOnly(), reportText.main),
    "Agricultural Liming\nDo this only after a soil test confirms it.\nRaises soil pH.\nSpread and mix into the topsoil\nDo not mix with urea",
  );
});

const Fertilizer = (props) =>
  expand(reportModules()("SoilReportFertilizer").default(props));

test("section 6, fertilizer: what is available, soil-test and General rows apart (the warning with General), products as any one, timing, plans and treatment products", () => {
  const section = fertilizer({
    warning: partialWarning("Potash (K2O)"),
    soil_test_rows: [
      soilTestRow("P2O5", "Phosphate (P2O5)", "Okay", "50"),
      // An approved zero.
      nutrient("N", "Nitrogen (N)", "soil_test", {
        ...amount("0"),
        soil_status: "high",
        status_label: both("Good"),
        standard_code: "N_v1",
        none_needed: true,
        none_needed_label: both("None needed"),
        crop_total_label: null,
      }),
    ],
    general_rows: [
      generalRow(
        "K2O",
        "Potash (K2O)",
        "40",
        "unclassified",
        "Could not compare: test method not known",
      ),
      // The status is known but no row is approved for it.
      generalRow(
        "S",
        "Sulphur (S)",
        "20",
        "no_status_row",
        "Status-specific recommendation unavailable for “Low”",
        { status_label: both("Low"), reason_detail: "low" },
      ),
    ],
    unavailable: [unavailableRow("Zn", "Zinc (Zn)")],
    nutrient_products: [urea],
    products: [
      compost(),
      compost({
        id: 7,
        name: both("Urea"),
        conditional: false,
        conditional_label: both("Can be used"),
        for_label: both("For: Treatment 2"),
      }),
    ],
  });
  const tree = Fertilizer({ section });
  const text = textOf(tree);
  assert.deepEqual(
    findAll(find(tree, "ul"), "li").map((chip) => textOf(chip)),
    [
      "fertilizerStates.approved_quantity_available",
      "fertilizerStates.product_info_only",
      "fertilizerStates.quantity_unavailable",
      "fertilizerStates.lab_confirmation_required",
      "fertilizerStates.expert_review_required",
    ],
  );
  assert.deepEqual(
    findAll(tree, "h4").map((heading) => textOf(heading)),
    [
      "soilTestRows",
      "generalRows",
      "unavailableRows",
      "anyOneOfThese",
      "timingTitle",
      "alreadyPlanned",
      "treatmentProductsTitle",
    ],
  );
  /** The block whose own heading is `title`. */
  const group = (title) =>
    findAll(tree, "div").find((node) =>
      [node.props.children]
        .flat()
        .some((child) => child?.type === "h4" && textOf(child) === title),
    );
  const rows = (title) =>
    findAll(find(group(title), "ul"), "li").map((row) => textOf(row));
  // Plain words only: the standard's code stays in the technical details.
  assert.deepEqual(rows("soilTestRows"), [
    "Phosphate (P2O5)OkaySoil test50 kg per hectareFor your 1 Hectare crop: about 50 kg",
    "Nitrogen (N)GoodSoil testNone needed",
  ]);
  assert.doesNotMatch(text, /_v1|standardCode/);
  // The warning heads General advice, the group it is about, above its rows.
  assert.ok(
    textOf(group("generalRows")).startsWith(
      `generalRows${section.warning.title.en}${section.warning.text.en}Potash (K2O)General`,
    ),
  );
  assert.doesNotMatch(textOf(group("soilTestRows")), /use with caution/);
  // Each General row says why first, so its amount is never read as the soil test's.
  assert.deepEqual(rows("generalRows"), [
    "Potash (K2O)GeneralCould not compare: test method not known40 kg per hectareFor your 1 Hectare crop: about 40 kg",
    "Sulphur (S)LowGeneralStatus-specific recommendation unavailable for “Low”20 kg per hectareFor your 1 Hectare crop: about 20 kg",
  ]);
  const statusUnavailable = findAll(group("generalRows"), "p").find(
    (node) =>
      textOf(node) === "Status-specific recommendation unavailable for “Low”",
  );
  assert.match(statusUnavailable.props.className, /\btext-warning-800\b/);
  assert.match(statusUnavailable.props.className, /dark:text-warning-200/);
  // A General row is tinted; a missing amount is never shown, never 0.
  assert.ok(
    findAll(find(group("generalRows"), "ul"), "li").every((row) =>
      /bg-warning-25/.test(row.props.className),
    ),
  );
  assert.deepEqual(rows("unavailableRows"), [
    "Zinc (Zn)Not availableNo approved advice for this nutrient",
  ]);
  assert.doesNotMatch(text, /\b0 kg/);
  // Products containing a needed nutrient: any one, with the API's note.
  assert.match(
    text,
    /anyOneOfTheseUreaContains: Nitrogen \(N\)N 46 %Products that contain these nutrients\. They are alternatives, not a plan/,
  );
  assert.match(text, new RegExp(escape(amountNote.en)));
  assert.match(
    text,
    /timingTitleBasal fertilizerSowing1 Dec 2026 – 5 Dec 2026Fertilizer activities from your crop timeline\./,
  );
  assert.match(
    text,
    /alreadyPlannedDAP at sowingFertilizer you already planned or applied is not subtracted/,
  );
  // Treatment products: listed once, the shared one says it is also above.
  assert.match(
    text,
    /treatmentProductsTitleCompostFor: Agricultural LimingOnly after a soil testUreaFor: Treatment 2 · alsoListedAboveCan be used$/,
  );
  // No cost or price anywhere, and nothing to update.
  assert.doesNotMatch(text, /cost|price|₹|rupee/i);
  assert.equal(buttons(tree).length, 0);
});

test("fertilizer without a soil test: the full warning and General rows only; a conflict shows only its state; timing may need confirmation", () => {
  const general = textOf(Fertilizer({ section: fertilizer() }));
  assert.match(
    general,
    new RegExp(
      `generalRows${escape(fullWarning.title.en + fullWarning.text.en)}Nitrogen`,
    ),
  );
  assert.doesNotMatch(general, /soilTestRows|unavailableRows/);
  assert.match(general, /Nitrogen \(N\)GeneralNo soil test80 kg per hectare/);

  const conflict = Fertilizer({
    section: fertilizer({
      state: "conflicting",
      states: ["conflicting"],
      warning: null,
      general_rows: [],
      nutrient_products: [],
      nutrient_products_note: null,
      products: [],
      timing: null,
      existing_plans: null,
    }),
  });
  assert.equal(textOf(conflict), "fertilizerStates.conflicting");
  assert.match(find(conflict, "span").props.className, /error/);

  const unconfirmed = Fertilizer({
    section: fertilizer({
      timing: {
        state: "requires_confirmation",
        activities: [],
        note: both(
          "Timing requires confirmation: your crop timeline has no fertilizer activity.",
        ),
      },
    }),
  });
  const note = findAll(unconfirmed, "p").find((node) =>
    textOf(node).startsWith("Timing requires confirmation"),
  );
  assert.match(note.props.className, /bg-warning-50/);

  // A report built before fertilizer guidance: Update report shows it.
  let asked = 0;
  const legacy = Fertilizer({
    section: fertilizer({
      state: "update_needed",
      states: [],
      warning: null,
      general_rows: [],
      nutrient_products: [],
      products: [],
      timing: null,
      existing_plans: null,
      update_report: true,
    }),
    onUpdateReport: () => (asked += 1),
  });
  button(legacy, "updateReport").props.onClick();
  assert.equal(asked, 1);
});

test("section 7, next actions: only what the API offers; Update report for a saved report, Refresh for a live one; the expert line", () => {
  const NextActions = reportModules()("SoilReportNextActions").default;
  const calls = [];
  const section = {
    ...sections().next_actions,
    actions: [
      action("add_soil_test", false, "Add soil test (optional)"),
      action("review_soil_test", true, "Review soil test", {
        pending_count: 2,
      }),
      action("new_assessment", true, "New assessment"),
      action("update_report", true, "Update report", { highlight: true }),
      action(
        "ask_expert",
        true,
        "Not sure? Ask your agriculture expert or KVK.",
      ),
    ],
  };
  const handlers = {
    onOpenSoilTest: () => calls.push("soil test"),
    onNewAssessment: () => calls.push("assessment"),
    onUpdateReport: () => calls.push("update"),
    onRefresh: () => calls.push("refresh"),
  };
  const hint = both(
    "Uses your same answers with the latest verified guidance.",
  );
  const saved = expand(
    NextActions({ section, live: false, updateHint: hint, ...handlers }),
  );
  assert.deepEqual(
    buttons(saved).map((node) => textOf(node)),
    ["Review soil test", "New assessment", "Update report"],
  );
  assert.ok(
    buttons(saved).every((node) => /min-h-12/.test(node.props.className)),
  );
  const tooltip = find(saved, "Tooltip");
  assert.equal(tooltip.props.content, hint.en);
  const update = button(tooltip, "Update report");
  assert.equal(update.props["aria-describedby"], tooltip.props.id);
  // New information: Update report is the main button.
  assert.match(update.props.className, /^primary/);
  for (const node of buttons(saved)) node.props.onClick();
  assert.deepEqual(calls, ["soil test", "assessment", "update"]);
  assert.equal(
    textOf(find(saved, "p")),
    "Not sure? Ask your agriculture expert or KVK.",
  );

  // Live: Refresh instead of Update report; a button without its handler is left out.
  calls.length = 0;
  const current = expand(
    NextActions({
      section,
      live: true,
      updateHint: hint,
      onUpdateReport: handlers.onUpdateReport,
      onRefresh: handlers.onRefresh,
    }),
  );
  assert.deepEqual(
    buttons(current).map((node) => textOf(node)),
    ["refresh"],
  );
  button(current, "refresh").props.onClick();
  assert.deepEqual(calls, ["refresh"]);
});

test("section 8, technical details: closed until asked for, then what the report used", () => {
  const runtime = hooks();
  const Technical = reportModules(runtime.react)("SoilReportTechnical").default;
  const section = {
    ...sections().technical,
    measurements: [
      {
        parameter_code: "nitrogen",
        reported_value: "8",
        unit_code: "kg_ha",
        reporting_basis: "available_n",
        test_method: "alkaline_permanganate",
        qualifier: "eq",
        confirmed: true,
        state: "classified",
        status: "low",
        standard_code: "n_v1",
        reason: null,
      },
    ],
    standards: [{ code: "n_v1", source: "ICAR", source_reference: null }],
    matched_rules: [
      {
        soil_problem_id: 2,
        evidence: "lab_supported",
        rules: [{ id: 2, version: 1, evidence: "lab_supported" }],
      },
    ],
    recommendation: {
      id: 1,
      rows_used: [
        {
          nutrient_code: "N",
          row_id: 2,
          soil_status: "low",
          standard_code: "n_v1",
        },
      ],
    },
  };
  let tree = runtime.render(Technical, { section });
  let toggle = find(tree, "button");
  assert.equal(textOf(toggle), "showTechnical");
  assert.equal(toggle.props["aria-expanded"], false);
  assert.equal(findAll(tree, "li").length, 0);
  toggle.props.onClick();
  tree = expand(runtime.render(Technical, { section }));
  toggle = find(tree, "button");
  assert.equal(textOf(toggle), "hideDetails");
  assert.equal(toggle.props["aria-expanded"], true);
  assert.deepEqual(
    findAll(tree, "li").map((item) => textOf(item)),
    [
      "nitrogen: eq · 8 · kg_ha · available_n · alkaline_permanganate · technical.confirmed · classified · low · n_v1",
      "n_v1 · ICAR",
      'technical.problemRules:{"problem":2,"evidence":"lab_supported","rules":"#2 v1"}',
    ],
  );
  assert.match(
    textOf(tree),
    /technical\.recommendationRows:\{"id":1,"rows":"N = low · n_v1 \(#2\)"\}.*technical\.versionLine:\{"engine":"3","snapshot":3,"generated":"2026-11-25T06:00:00\+00:00"\}/,
  );
});

test("the report screen: How to do it opens a sheet with Listen and OK; All reports whenever there is history; Refresh and Update report", () => {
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
    create() {},
    update: () => calls.push("update"),
  });
  const props = {
    source: assessment(),
    start: { mode: "load" },
    icon: "icon",
    onClose() {},
    onHistory: () => calls.push("history"),
    onOpenReport() {},
  };
  hookState = ready(report());
  let tree = runtime.render(Screen, props);
  const view = () => find(tree, "SoilReportView");
  const sheet = () => named(tree, "HowToSheet")[0];
  assert.equal(view().props.onRefresh(), 1);
  assert.equal(sheet(), undefined);
  // The footer: All assessments & reports, then Done.
  assert.deepEqual(
    buttons(tree.props.footer).map((node) => textOf(node)),
    ["allReports", "done"],
  );
  button(tree.props.footer, "allReports").props.onClick();

  view().props.onHowTo(5);
  tree = runtime.render(Screen, props);
  const shell = sheet().type(sheet().props);
  assert.equal(shell.type, "TimelineDialogShell");
  assert.equal(shell.props.title, "Agricultural Liming");
  assert.equal(shell.props.size, "md");
  assert.equal(find(shell, "SoilReportHowTo").props.treatment.treatment_id, 5);
  assert.equal(
    find(shell.props.footer, "SoilReportListenButton").props.text,
    "listen 5",
  );
  button(shell.props.footer, "ok").props.onClick();
  tree = runtime.render(Screen, props);
  assert.equal(sheet(), undefined);

  // Update report asks first.
  view().props.onUpdateReport();
  tree = runtime.render(Screen, props);
  const confirm = find(tree, "CropConfirmDialog");
  assert.equal(confirm.props.confirmLabel, "Update report");
  confirm.props.onConfirm();
  tree = runtime.render(Screen, props);
  assert.equal(find(tree, "CropConfirmDialog"), undefined);
  assert.deepEqual(calls, ["reload", "history", "update"]);

  // All reports follows the history, not the kind of report: a live report
  // of a crop with earlier assessments offers it, and no history hides it.
  hookState = ready(report(live));
  tree = runtime.render(Screen, props);
  assert.deepEqual(
    buttons(tree.props.footer).map((node) => textOf(node)),
    ["allReports", "done"],
  );
  tree = runtime.render(Screen, { ...props, onHistory: undefined });
  assert.deepEqual(
    buttons(tree.props.footer).map((node) => textOf(node)),
    ["done"],
  );
  hookState = ready(report());
  tree = runtime.render(Screen, { ...props, onHistory: undefined });
  assert.deepEqual(
    buttons(tree.props.footer).map((node) => textOf(node)),
    ["done"],
  );
});

/**
 * The report in the modes the backend builds (its examples A–F and the
 * soil-test cases of the v3 corrections), rendered with every real section.
 */
const labFinding = finding(0, {
  name: both("Nitrogen deficiency"),
  evidence: "lab_supported",
  evidence_label: both("Confirmed by soil test"),
  evidence_all: ["lab_supported"],
  sources: ["soil_test"],
  supporting_options: [],
  supporting_lab: [labValue("nitrogen", "Nitrogen", "low", "Low")],
});
const soilTestFertilizer = fertilizer({
  states: [
    "approved_quantity_available",
    "product_info_only",
    "quantity_unavailable",
  ],
  warning: null,
  soil_test_rows: [
    soilTestRow("N", "Nitrogen (N)", "Low", "100"),
    soilTestRow("K2O", "Potash (K2O)", "Okay", "40"),
  ],
  general_rows: [],
  unavailable: [unavailableRow("P2O5", "Phosphate (P2O5)")],
});
const withLab = (labCards, rest = {}) => ({
  soil_condition: {
    ...sections().soil_condition,
    lab: labCards,
    lab_empty_state: null,
    ...rest,
  },
});
const limitedSummary = whatToDo({
  soil_status: {
    light: "grey",
    status_label: both("We cannot tell yet"),
    basis_sentence: both(
      "No assessment and no usable soil test yet. General crop guidance only.",
    ),
    note: null,
  },
  problems: {
    items: [],
    more_count: 0,
    empty_text: both("Do the soil assessment to check for problems."),
  },
  what_when: {
    tasks: [],
    more_count: 0,
    empty_text: both("Do the soil assessment first to see treatments."),
  },
});
const limited = (fertilizerSection) =>
  report({
    ...live,
    findings: [],
    summary: limitedSummary,
    sections: {
      basis: {
        basis: "limited",
        label: both("Limited information"),
        sentence: both(
          "No assessment and no usable soil test yet. General crop guidance only.",
        ),
      },
      soil_condition: {
        answers: [],
        answers_empty_state: both(
          "Soil assessment not completed. You can do it any time.",
        ),
      },
      problems: {
        findings: [],
        empty_state: both(
          "Do the soil assessment or add a soil test to check for problems.",
        ),
      },
      treatments: {
        empty_state: both("Do the soil assessment first to see treatments."),
      },
      fertilizer: fertilizerSection,
    },
  });
const modes = {
  "assessment only": report(),
  "soil test only": report({
    ...live,
    findings: [labFinding],
    sections: {
      basis: {
        basis: "lab_only",
        label: both("Soil test only"),
        sentence: both(
          "Based on your soil test of 20 Nov 2026. Assessment not done.",
        ),
        soil_test_note: null,
        soil_test: soilTestUse(
          "used",
          "Your soil test was used for: soil condition, soil problems, fertilizer guidance.",
          ["soil_condition", "problems", "fertilizer"],
        ),
      },
      ...withLab(
        [
          rated("nitrogen", "Nitrogen", "low", "Low", "8 kg/ha", "red"),
          notComparable(
            "phosphorus",
            "Phosphorus",
            "12 ppm",
            "unit_mismatch",
            "unit does not match the standard",
          ),
          rated(
            "potassium",
            "Potassium",
            "medium",
            "Okay",
            "15 kg/ha",
            "yellow",
          ),
        ],
        {
          answers: [],
          answers_empty_state: both(
            "Soil assessment not completed. You can do it any time.",
          ),
        },
      ),
      fertilizer: soilTestFertilizer,
    },
  }),
  combined: report({
    findings: [
      labFinding,
      finding(1, {
        evidence: "requires_confirmation",
        evidence_label: both("Needs confirmation"),
        contradicting_lab: [labValue("nitrogen", "Nitrogen", "low", "Low")],
        lab_note: both(
          "Your soil assessment pointed to this problem, but your soil test does not show it.",
        ),
      }),
    ],
    newer_evidence_available: true,
    newer_evidence_notice: both("Your soil test has new confirmed values."),
    sections: {
      ...withLab([
        rated("nitrogen", "Nitrogen", "low", "Low", "8 kg/ha", "red"),
        rated("potassium", "Potassium", "medium", "Okay", "15 kg/ha", "yellow"),
        lab("phosphorus", "Phosphorus", "not_tested"),
      ]),
      fertilizer: soilTestFertilizer,
    },
  }),
  "fully compatible": report({
    findings: [labFinding],
    sections: {
      ...withLab([
        rated("nitrogen", "Nitrogen", "low", "Low", "8 kg/ha", "red"),
        rated("phosphorus", "Phosphorus", "high", "Good", "25 kg/ha", "green"),
        rated("potassium", "Potassium", "medium", "Okay", "15 kg/ha", "yellow"),
      ]),
      fertilizer: fertilizer({
        ...soilTestFertilizer,
        unavailable: [],
        soil_test_rows: [
          ...soilTestFertilizer.soil_test_rows,
          soilTestRow("P2O5", "Phosphate (P2O5)", "Good", "30"),
        ],
      }),
    },
  }),
  "partially compatible": report({
    sections: {
      ...withLab([
        lab("nitrogen", "Nitrogen", "pending", {
          value_label: both("8 kg/ha"),
        }),
        rated(
          "phosphorus",
          "Phosphorus",
          "medium",
          "Okay",
          "12 kg/ha",
          "yellow",
        ),
        notComparable(
          "potassium",
          "Potassium",
          "15 kg/ha",
          "method_unknown",
          "test method not known",
        ),
      ]),
      fertilizer: fertilizer({
        warning: partialWarning("Nitrogen (N), Potash (K2O)"),
        soil_test_rows: [soilTestRow("P2O5", "Phosphate (P2O5)", "Okay", "50")],
        general_rows: [
          generalRow(
            "N",
            "Nitrogen (N)",
            "80",
            "pending",
            "Value not confirmed yet",
          ),
          generalRow(
            "K2O",
            "Potash (K2O)",
            "40",
            "unclassified",
            "Could not compare: test method not known",
          ),
        ],
      }),
    },
  }),
  "missing metadata": report({
    sections: withLab([
      notComparable(
        "nitrogen",
        "Nitrogen",
        "8 kg/ha",
        "basis_unknown",
        "reporting basis not known",
      ),
      notComparable(
        "potassium",
        "Potassium",
        "15 kg/ha",
        "method_unknown",
        "test method not known",
      ),
    ]),
  }),
  "unsupported measurement": report({
    sections: withLab([
      rated("nitrogen", "Nitrogen", "low", "Low", "8 kg/ha", "red"),
      notComparable(
        "zinc",
        "Zinc",
        "0.4 ppm",
        "no_standard",
        "no approved standard for this crop",
      ),
      notComparable(
        "phosphorus",
        "Phosphorus",
        "12 ppm",
        "unit_mismatch",
        "unit does not match the standard",
      ),
    ]),
  }),
  "limited, crop": limited(fertilizer()),
  "limited, farm": limited(
    fertilizer({
      state: "no_crop",
      states: [],
      warning: null,
      general_rows: [],
      nutrient_products: [],
      nutrient_products_note: null,
      products: [],
      timing: null,
      existing_plans: null,
      empty_state: both("Select a crop to see crop fertilizer guidance."),
    }),
  ),
  // A saved report from before v2: the API still presents the 8 sections;
  // its treatment kept only a short description and fertilizer needs an update.
  "saved before v2": report({
    engine_version: "1",
    revision: 3,
    findings: [
      finding(0, {
        treatment_groups: [
          {
            recommendation_type: "confirmation",
            label: both("Confirm first"),
            help: both("Check before treating."),
            items: [versionOneCard()],
          },
        ],
      }),
    ],
    treatments: { 5: versionOneCard() },
    sections: {
      fertilizer: fertilizer({
        state: "update_needed",
        states: [],
        warning: null,
        general_rows: [],
        nutrient_products: [],
        nutrient_products_note: null,
        products: [],
        timing: null,
        existing_plans: null,
        update_report: true,
        empty_state: both("Update the report to see fertilizer guidance."),
      }),
    },
  }),
};

test("every report mode renders What to do? and all 8 sections, each with its content or empty state; no cost and no dismissed problem", () => {
  const View = reportModules(staticReact, {
    "./SoilReportListenButton": "SoilReportListenButton",
  })("SoilReportView").default;
  for (const [name, value] of Object.entries(modes)) {
    const tree = expand(View({ report: value, onHowTo() {} }));
    const text = textOf(tree);
    assert.deepEqual(
      findAll(tree, "h4")
        .slice(0, 4)
        .map((node) => textOf(node)),
      [
        "1How is my soil?",
        "2What problems were found?",
        "3What should I do, and when?",
        "4What should I be careful about?",
      ],
      name,
    );
    const numbered = findAll(tree, "section").filter((node) =>
      node.props["aria-labelledby"]?.endsWith("-title"),
    );
    assert.deepEqual(
      numbered.map((node) => textOf(find(node, "h3"))),
      [
        "1Report header",
        "2Report basis",
        "3Soil condition",
        "4Soil problems",
        "5Soil treatments",
        "6Fertilizer guidance",
        "7Next actions",
        "8Technical details",
      ],
      name,
    );
    numbered.forEach((section, index) => {
      const part = Object.values(value.sections)[index];
      if (part.empty_state)
        assert.match(textOf(section), new RegExp(escape(part.empty_state.en)));
      // A section is never blank: its content or its empty state.
      assert.ok(textOf(section).length > textOf(find(section, "h3")).length);
    });
    assert.ok(text.endsWith(value.disclaimer.en), name);
    assert.doesNotMatch(text, /No action needed/i, name);
    assert.doesNotMatch(text, /cost|price|₹|rupee/i, name);
    // Live and saved are told apart.
    if (value.version_label === "live") {
      assert.match(text, /liveReport/, name);
      assert.doesNotMatch(text, /versionLine|upToDate/, name);
    } else assert.match(text, /versionLine/, name);
  }
  // A lab value that cannot be compared never hides the others.
  const lab = textOf(
    expand(View({ report: modes["unsupported measurement"], onHowTo() {} })),
  );
  assert.match(
    lab,
    /NitrogenLow8 kg\/haZincCannot be compared0\.4 ppmCould not compare: no approved standard for this cropPhosphorusCannot be compared12 ppm/,
  );

  // A report saved before v2: the API's own version number, never one made
  // up; its old treatment card and fertilizer section offer Update report.
  let updates = 0;
  const old = expand(
    View({
      report: modes["saved before v2"],
      onHowTo() {},
      onUpdateReport: () => (updates += 1),
    }),
  );
  const oldText = textOf(old);
  assert.match(oldText, /versionLine:\{"revision":3,/);
  assert.match(
    oldText,
    /Confirm firstDo not use this without a soil test.*Raises soil pH\.detailsInUpdatedReportupdateReport/,
  );
  assert.match(oldText, /Update the report to see fertilizer guidance\./);
  for (const update of buttons(old).filter(
    (node) => textOf(node) === "updateReport",
  ))
    update.props.onClick();
  assert.ok(updates >= 2);
  // A live report has no version number at all.
  assert.doesNotMatch(
    textOf(expand(View({ report: modes["soil test only"], onHowTo() {} }))),
    /versionLine|revision/,
  );

  // Combined: the problem the soil test disagrees with keeps its treatments,
  // under the soil test's note.
  const combined = textOf(
    expand(View({ report: modes.combined, onHowTo() {} })),
  );
  assert.match(
    combined,
    /treatmentsFor:\{"problem":"Problem 1"\}Your soil assessment pointed to this problem, but your soil test does not show it\.Confirm first/,
  );
});

test("Preparing says the answers are saved; the failure says nothing is lost and shows the reason", () => {
  const States = load(folder + "SoilReportStates.tsx", {
    "next-intl": intl,
    "@/icons": icons,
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
});
