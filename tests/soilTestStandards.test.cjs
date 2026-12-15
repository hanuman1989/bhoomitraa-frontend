const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const jsx = require("react/jsx-runtime");
const rhf = require("react-hook-form");
const { renderToStaticMarkup } = require("react-dom/server");

const root =
  "src/app/[locale]/(admin)/admin/(pages)/soil-test-standards/_components/";
const clone = (value) => JSON.parse(JSON.stringify(value));
/** Values built inside vm contexts have other prototypes; compare plain copies. */
const same = (actual, expected, message) =>
  assert.deepEqual(clone(actual), clone(expected), message);

/** Transpiles one TS file; "./X" imports load sibling files with the same dependencies. */
function load(file, dependencies = {}, globals = {}) {
  const loadedModule = { exports: {} };
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText,
    {
      module: loadedModule,
      exports: loadedModule.exports,
      URLSearchParams,
      Intl,
      ...globals,
      require(name) {
        if (name === "react/jsx-runtime") return jsx;
        if (Object.hasOwn(dependencies, name)) return dependencies[name];
        if (name.startsWith("./")) {
          const base = root + name.slice(2);
          const path = [".tsx", ".ts"]
            .map((extension) => base + extension)
            .find((candidate) => fs.existsSync(candidate));
          if (path) return load(path, dependencies, globals);
        }
        throw Error(`Unexpected dependency ${name}`);
      },
    },
  );
  return loadedModule.exports;
}

const ApiError = load("src/lib/api/ApiError.ts").ApiError;
const t = (key, args) => (args ? `${key}:${JSON.stringify(args)}` : key);
const translations = {
  getTranslations: async () => t,
  getLocale: async () => "en",
};
const intl = {
  useTranslations: () => t,
  useLocale: () => "en",
};
const Icon = () => jsx.jsx("span", {});
const Passthrough = ({ children }) => jsx.jsx(jsx.Fragment, { children });
const ui = {
  react: React,
  "react-hook-form": rhf,
  "next-intl": intl,
  "@/icons": new Proxy({}, { get: () => Icon }),
  "@/components/admin/ui/table": {
    Table: ({ children }) => jsx.jsx("table", { children }),
    TableHeader: ({ children }) => jsx.jsx("thead", { children }),
    TableBody: ({ children }) => jsx.jsx("tbody", { children }),
    TableRow: ({ children }) => jsx.jsx("tr", { children }),
    TableCell: ({ isHeader, ...props }) =>
      jsx.jsx(isHeader ? "th" : "td", props),
  },
  "@/components/admin/common/ComponentCard": {
    __esModule: true,
    default: ({ title, desc, children }) =>
      jsx.jsxs("section", { children: [title, desc, children] }),
  },
  "@/components/admin/form/input/InputField": {
    __esModule: true,
    default: (props) => jsx.jsx("input", props),
  },
  "@/components/admin/form/Label": {
    __esModule: true,
    default: ({ children, ...props }) =>
      jsx.jsx("label", { ...props, children }),
  },
};

const statuses = [
  ["low", "red", 1],
  ["medium", "amber", 2],
  ["high", "green", 3],
  ["strongly_acidic", "red", 10],
  ["slightly_acidic", "green", 11],
  ["neutral", "green", 12],
].map(([code, light, order]) => ({
  code,
  name: { en: `Backend ${code}`, hi: `हिंदी ${code}` },
  light,
  order,
}));
const options = {
  parameters: [
    {
      code: "nitrogen",
      label: "Nitrogen (N)",
      units: [{ code: "kg_ha", label: "kg/ha" }],
      bases: [{ code: "available_n", label: "Available N" }],
      methods: ["alkaline_permanganate"],
      statuses: ["low", "medium", "high"],
      nutrient_code: "N",
    },
    {
      code: "phosphorus",
      label: "Phosphorus (P)",
      units: [{ code: "kg_ha", label: "kg/ha" }],
      bases: [{ code: "available_p", label: "Available P" }],
      methods: ["olsen", "bray_1"],
      statuses: ["low", "medium", "high"],
      nutrient_code: "P2O5",
    },
    {
      code: "soil_ph",
      label: "Soil pH",
      units: [{ code: "unitless", label: "(no unit)" }],
      bases: [{ code: "water_suspension", label: "Water suspension" }],
      methods: ["ph_water_1_2"],
      statuses: ["strongly_acidic", "slightly_acidic", "neutral"],
      nutrient_code: null,
    },
  ],
  methods: [
    { code: "alkaline_permanganate", label: "Alkaline permanganate" },
    { code: "olsen", label: "Olsen" },
    { code: "bray_1", label: "Bray-1" },
    { code: "ph_water_1_2", label: "pH in water (1:2)" },
  ],
  statuses,
  lights: ["red", "amber", "green", "grey"],
  region_scopes: ["all", "specific"],
  states: [
    { id: 12, name: "Rajasthan" },
    { id: 33, name: "Tamil Nadu" },
  ],
  nutrients: [
    { code: "N", label: "Nitrogen (N)" },
    { code: "P2O5", label: "Phosphate (P2O5)" },
    { code: "K2O", label: "Potash (K2O)" },
  ],
  knowledge_sources: [{ id: 3, title: "Methods Manual" }],
};
const row = (
  status_code,
  min_operator,
  min_value,
  max_operator,
  max_value,
) => ({
  status_code,
  min_operator,
  min_value,
  max_operator,
  max_value,
  light_override: "",
});
const nitrogenRanges = [
  row("low", "", "", "<", "280"),
  row("medium", ">=", "280", "<=", "560"),
  row("high", ">", "560", "", ""),
];
const record = {
  id: 13,
  code: "nitrogen_rajasthan",
  parameter_code: "nitrogen",
  parameter_label: "Nitrogen (N)",
  unit_code: "kg_ha",
  unit_label: "kg/ha",
  reporting_basis: "available_n",
  reporting_basis_label: "Available N",
  test_method: "alkaline_permanganate",
  test_method_label: "Alkaline permanganate",
  region_scope: "specific",
  regions: [{ id: 12, name: "Rajasthan" }],
  nutrient_codes: ["N"],
  ranges: [
    {
      id: 40,
      status_code: "low",
      status_name: { en: "Low", hi: "कम" },
      min_value: null,
      min_operator: null,
      max_value: "250",
      max_operator: "<",
      light_override: null,
      light: "red",
      sort_order: 0,
    },
    {
      id: 41,
      status_code: "medium",
      status_name: { en: "Medium", hi: "मध्यम" },
      min_value: "250",
      min_operator: ">=",
      max_value: "500",
      max_operator: "<=",
      light_override: "amber",
      light: "amber",
      sort_order: 1,
    },
  ],
  knowledge_source: { id: 3, title: "Methods Manual" },
  review_notes: "Rajasthan state lab norms, 2024.",
  is_verified: true,
  is_active: true,
  created_at: null,
  updated_at: null,
};

const ranges = load(root + "standardRanges.ts");
const form = load(root + "standardForm.ts");
const bounds = (...rows) => rows.map(ranges.rangeBounds);

test("contains respects each operator at the boundary", () => {
  const [low, medium] = bounds(nitrogenRanges[0], nitrogenRanges[1]);
  assert.equal(ranges.contains(low, 279.99), true);
  assert.equal(ranges.contains(low, 280), false, "< 280 excludes 280");
  assert.equal(ranges.contains(medium, 280), true, ">= 280 includes 280");
  assert.equal(ranges.contains(medium, 560), true, "<= 560 includes 560");
  const [high] = bounds(nitrogenRanges[2]);
  assert.equal(ranges.contains(high, 560), false, "> 560 excludes 560");
  assert.equal(ranges.contains(high, 1e9), true, "an open max has no limit");
  assert.equal(ranges.contains(low, -5), true, "an open min has no limit");
});

test("overlap finds shared stretches and a shared inclusive point only", () => {
  const touching = bounds(
    row("low", "", "", "<", "280"),
    row("medium", ">=", "280", "<", "560"),
  );
  assert.equal(ranges.overlaps(...touching), false);
  const sharedPoint = bounds(
    row("low", "", "", "<=", "280"),
    row("medium", ">=", "280", "<", "560"),
  );
  assert.equal(ranges.overlaps(...sharedPoint), true);
  const stretch = bounds(
    row("low", ">=", "0", "<", "300"),
    row("medium", ">=", "280", "<", "560"),
  );
  assert.equal(ranges.overlaps(...stretch), true);
  same(ranges.overlappingPairs([...stretch, null]), [[0, 1]]);
});

test("gaps find pH 5.5 to 5.6 and a single uncovered point", () => {
  const ph = bounds(
    row("strongly_acidic", ">=", "4.6", "<=", "5.5"),
    row("slightly_acidic", ">=", "5.6", "<=", "6.5"),
    row("neutral", ">", "6.5", "<=", "7.5"),
  );
  same(ranges.gaps(ph), [{ from: 5.5, to: 5.6 }]);
  const point = bounds(
    row("low", "", "", "<", "280"),
    row("high", ">", "280", "", ""),
  );
  same(ranges.gaps(point), [{ from: 280, to: 280 }]);
  same(ranges.gaps(bounds(...nitrogenRanges)), []);
  const nested = bounds(
    row("low", ">=", "0", "<=", "100"),
    row("medium", ">=", "10", "<=", "20"),
    row("high", ">", "100", "", ""),
  );
  same(ranges.gaps(nested), [], "a nested range is no gap");
});

test("classify returns a level, a gap or an overlap", () => {
  const nitrogen = bounds(...nitrogenRanges);
  same(ranges.classify(nitrogen, 280), { kind: "level", index: 1 });
  same(ranges.classify(nitrogen, 600), { kind: "level", index: 2 });
  const ph = bounds(
    row("strongly_acidic", ">=", "4.6", "<=", "5.5"),
    row("slightly_acidic", ">=", "5.6", "<=", "6.5"),
  );
  same(ranges.classify(ph, 5.55), { kind: "gap" });
  const overlapping = bounds(
    row("low", "", "", "<=", "280"),
    row("medium", ">=", "280", "", ""),
  );
  same(ranges.classify(overlapping, 280), {
    kind: "overlap",
    indexes: [0, 1],
  });
  assert.equal(
    ranges.rangeBounds(row("", "", "", "<", "1")),
    null,
    "a row without a level is not placed",
  );
});

test("row errors cover every preview rule", () => {
  const errors = ranges.allRowErrors([
    row("", "", "", "", ""),
    row("low", "", "5", "<", ""),
    row("medium", ">=", "9", "<=", "3"),
    row("high", ">", "4", "<", "4"),
    row("low", ">=", "0", "<=", "1"),
  ]);
  same(errors, [
    ["level", "bound"],
    ["minOperator", "maxValue"],
    ["minAboveMax"],
    ["empty"],
    ["duplicate"],
  ]);
  same(ranges.rowErrors(row("low", ">=", "4", "<=", "4")), []);
});

test("a parameter change resets dependent fields and filters levels", () => {
  const values = {
    ...form.formDefaults(null),
    unit_code: "kg_ha",
    reporting_basis: "available_n",
    test_method: "alkaline_permanganate",
    nutrient_codes: ["N", "K2O"],
    ranges: [
      row("low", "", "", "<", "1"),
      row("", "", "", "", ""),
      row("strongly_acidic", ">=", "4", "<", "5"),
    ],
  };
  const ph = form.parameterChanges(values, options.parameters[2]);
  assert.equal(ph.unit_code, "unitless", "a single unit is picked");
  assert.equal(ph.reporting_basis, "water_suspension");
  assert.equal(ph.test_method, "ph_water_1_2");
  same(
    ph.ranges.map((range) => range.status_code),
    ["", "strongly_acidic"],
    "levels of other parameters go; blank rows stay",
  );
  same(ph.nutrient_codes, [], "a soil condition has no nutrient");
  const phosphorus = form.parameterChanges(values, options.parameters[1]);
  assert.equal(phosphorus.test_method, "", "two methods: the admin chooses");
  same(phosphorus.nutrient_codes, ["P2O5"]);
});

test("Add all levels adds the missing levels in parameter order", () => {
  const added = form.missingLevelRows(options.parameters[0], [
    row("medium", "", "", "", ""),
  ]);
  same(
    added.map((range) => range.status_code),
    ["low", "high"],
  );
  same(added[0], row("low", "", "", "", ""));
  same(form.missingLevelRows(undefined, []), []);
});

test("the payload matches the contract: numbers, nulls and row order", () => {
  const values = form.formDefaults(record);
  values.ranges.push(row("high", ">", "500", "", ""));
  values.review_notes = "  ";
  const update = form.toPayload(values, false);
  assert.equal("parameter_code" in update, false, "left out on update");
  same(clone(update), {
    unit_code: "kg_ha",
    reporting_basis: "available_n",
    test_method: "alkaline_permanganate",
    region_scope: "specific",
    region_ids: [12],
    nutrient_codes: ["N"],
    knowledge_source_id: 3,
    review_notes: null,
    ranges: [
      {
        status_code: "low",
        min_value: null,
        min_operator: null,
        max_value: 250,
        max_operator: "<",
        light_override: null,
      },
      {
        status_code: "medium",
        min_value: 250,
        min_operator: ">=",
        max_value: 500,
        max_operator: "<=",
        light_override: "amber",
      },
      {
        status_code: "high",
        min_value: 500,
        min_operator: ">",
        max_value: null,
        max_operator: null,
        light_override: null,
      },
    ],
  });
  assert.equal(
    update.ranges.some((range) => "sort_order" in range),
    false,
    "Laravel takes the sort order from the row order",
  );
  const create = form.toPayload(
    { ...values, region_scope: "all", test_method: "" },
    true,
  );
  assert.equal(create.parameter_code, "nitrogen");
  same(clone(create.region_ids), []);
  assert.equal(create.test_method, null);
});

test("Laravel error keys map to their fields and range rows", () => {
  assert.equal(form.formErrorPath("ranges.2.min_value"), "ranges.2.min_value");
  assert.equal(form.formErrorPath("ranges.1"), "ranges.1.status_code");
  assert.equal(form.formErrorPath("ranges.0.unknown"), "ranges.0.status_code");
  assert.equal(form.formErrorPath("ranges"), "root.ranges");
  assert.equal(form.formErrorPath("region_ids.0"), "region_ids");
  assert.equal(form.formErrorPath("nutrient_codes"), "nutrient_codes");
  assert.equal(form.formErrorPath("knowledge_source_id"), "knowledge_source");
  assert.equal(form.formErrorPath("test_method"), "test_method");
  assert.equal(form.formErrorPath("sort_order"), null, "form-level message");
});

test("the active-conflict preview follows Laravel's activation rule", () => {
  const values = form.formDefaults(record);
  const other = { ...record, id: 99, code: "nitrogen_rajasthan_2" };
  assert.equal(
    form.activeConflict(values, [other], 13),
    "nitrogen_rajasthan_2",
  );
  assert.equal(form.activeConflict(values, [record], 13), null, "not itself");
  assert.equal(
    form.activeConflict({ ...values, region_ids: [33] }, [other], 13),
    null,
    "no shared state",
  );
  assert.equal(
    form.activeConflict({ ...values, test_method: "" }, [other], 13),
    null,
    "another method",
  );
  const india = { ...other, region_scope: "all", regions: [] };
  assert.equal(
    form.activeConflict({ ...values, region_scope: "all" }, [india], null),
    "nitrogen_rajasthan_2",
  );
});

test("failure messages prefer the API reason", () => {
  assert.equal(
    form.failureMessage(
      {
        success: false,
        message: "Validation failed.",
        errors: { is_active: ["Active standard nitrogen_in covers it."] },
      },
      "fallback",
    ),
    "Active standard nitrogen_in covers it.",
  );
  assert.equal(
    form.failureMessage({ success: false, message: "" }, "fallback"),
    "fallback",
  );
});

/** Renders a component inside a real react-hook-form. */
function renderWithForm(Component, values, props = {}, formOptions = {}) {
  function Wrapper() {
    const methods = rhf.useForm({ defaultValues: values, ...formOptions });
    return jsx.jsx(Component, {
      form: methods,
      options,
      busy: false,
      ...props,
    });
  }
  return renderToStaticMarkup(jsx.jsx(Wrapper, {}));
}

test("range rows show preview errors and API errors under the row", () => {
  const Card = load(root + "StandardRangesCard.tsx", ui).default;
  const values = {
    ...form.formDefaults(null),
    parameter_code: "nitrogen",
    unit_code: "kg_ha",
    ranges: [row("low", ">=", "9", "<=", "3"), row("medium", "", "", "", "")],
  };
  const html = renderWithForm(
    Card,
    values,
    {},
    {
      errors: {
        ranges: [
          undefined,
          { min_value: { type: "server", message: "Overlaps row 1." } },
        ],
      },
    },
  );
  assert.match(html, /errors\.minAboveMax/);
  assert.match(html, /errors\.bound/);
  assert.match(html, /Overlaps row 1\./);
  assert.match(
    html,
    /aria-invalid="true"[^>]*aria-label="row:\{&quot;row&quot;:2\}: minValue"/,
  );
  assert.doesNotMatch(
    html,
    /disabled=""[^>]*>addAll/,
    "levels can still be added",
  );
});

test("the number line draws equal segments, gap steps and one gap note", () => {
  const Card = load(root + "StandardRangesCard.tsx", ui).default;
  const values = {
    ...form.formDefaults(null),
    parameter_code: "soil_ph",
    unit_code: "unitless",
    ranges: [
      row("slightly_acidic", ">=", "5.6", "<=", "6.5"),
      row("strongly_acidic", ">=", "4.6", "<=", "5.5"),
      row("neutral", ">=", "6.6", "<=", "7.5"),
    ],
  };
  const html = renderWithForm(Card, values);
  const items = [
    ...html.matchAll(
      /role="listitem" aria-label="([^"]+)"[^>]*style="flex-grow:([\d.]+)/g,
    ),
  ].map(([, label, grow]) => [label.replace(/&quot;/g, '"'), Number(grow)]);
  same(
    items,
    [
      [
        'segmentBoth:{"level":"Backend strongly_acidic","min":"≥ 4.6","max":"≤ 5.5"}',
        1,
      ],
      ['gapSegment:{"from":"5.5","to":"5.6"}', 0.3],
      [
        'segmentBoth:{"level":"Backend slightly_acidic","min":"≥ 5.6","max":"≤ 6.5"}',
        1,
      ],
      ['gapSegment:{"from":"6.5","to":"6.6"}', 0.3],
      [
        'segmentBoth:{"level":"Backend neutral","min":"≥ 6.6","max":"≤ 7.5"}',
        1,
      ],
    ],
    "levels in range order, equal shares, gaps narrow",
  );
  const notes = [
    ...html.matchAll(/gaps:\{&quot;list&quot;:&quot;([^&]+)&quot;\}/g),
  ];
  same(
    notes.map(([, list]) => list),
    ["5.5–5.6, 6.5–6.6"],
    "one note for all gaps",
  );
});

test("soil conditions (OC, pH, EC) disable the nutrient list", () => {
  const Link = load(root + "StandardNutrientLink.tsx", ui).default;
  const ph = renderWithForm(Link, {
    ...form.formDefaults(null),
    parameter_code: "soil_ph",
  });
  assert.match(
    ph,
    /soilCondition:\{&quot;parameter&quot;:&quot;Soil pH&quot;\}/,
  );
  const boxes = [...ph.matchAll(/<input type="checkbox"[^>]*>/g)];
  assert.equal(boxes.length, 3);
  assert.ok(boxes.every(([box]) => box.includes('disabled=""')));

  const nitrogen = renderWithForm(Link, {
    ...form.formDefaults(null),
    parameter_code: "nitrogen",
    nutrient_codes: ["N", "K2O"],
  });
  assert.ok(
    [...nitrogen.matchAll(/<input type="checkbox"[^>]*>/g)].every(
      ([box]) => !box.includes('disabled=""'),
    ),
  );
  assert.match(nitrogen, /matches/, "the own nutrient is marked");
  assert.ok(
    nitrogen.indexOf(">N<") < nitrogen.indexOf(">P2O5<"),
    "the own nutrient comes first",
  );
  assert.match(
    nitrogen,
    /mismatch:\{&quot;code&quot;:&quot;K2O&quot;,&quot;expected&quot;:&quot;N&quot;\}/,
  );
  const none = renderWithForm(Link, {
    ...form.formDefaults(null),
    parameter_code: "nitrogen",
  });
  assert.match(none, /noneLinked/);
});

/** Minimal hook harness to call components and their handlers without a DOM. */
function hooks() {
  const slots = [];
  let cursor = 0,
    pending = Promise.resolve();
  return {
    reset() {
      cursor = 0;
    },
    done: () => pending,
    react: {
      useRef(initial) {
        const index = cursor++;
        return (slots[index] ??= { current: initial });
      },
      useState(initial) {
        const index = cursor++;
        slots[index] ??= { value: initial };
        return [
          slots[index].value,
          (value) =>
            (slots[index].value =
              typeof value === "function" ? value(slots[index].value) : value),
        ];
      },
      useTransition: () => [
        false,
        (callback) => {
          pending = Promise.resolve(callback());
        },
      ],
    },
  };
}
/** Lets an un-awaited submit handler finish. */
const flush = () => new Promise((resolve) => setImmediate(resolve));
function findAll(element, predicate) {
  if (!element || typeof element !== "object") return [];
  return [
    ...(predicate(element) ? [element] : []),
    ...[element.props?.children ?? []]
      .flat(Infinity)
      .flatMap((child) => findAll(child, predicate)),
  ];
}
function text(element) {
  if (typeof element === "string" || typeof element === "number")
    return String(element);
  if (!element || typeof element !== "object") return "";
  return [element.props?.children ?? []].flat(Infinity).map(text).join("");
}

/** An impact result as the server action returns it. */
const impactOf = (recommendations, items = [], active = recommendations) => ({
  success: true,
  data: {
    recommendations,
    active_recommendations: active,
    items,
    levels_in_use: [],
  },
});
/** Renders function components too, so dialog content can be read. */
function expand(node) {
  if (Array.isArray(node)) return node.map(expand);
  if (!node || typeof node !== "object" || !("props" in node)) return node;
  if (typeof node.type === "function") return expand(node.type(node.props));
  if (node.props.children === undefined) return node;
  return {
    ...node,
    props: { ...node.props, children: expand(node.props.children) },
  };
}
function rowActionsHarness(
  standard,
  result = { success: true, message: "Done" },
  impactResult = impactOf(0),
) {
  const harness = hooks(),
    impactCalls = [],
    calls = [],
    toasts = [],
    modal = { open: false };
  const MenuItem = ({ disabled, children }) =>
    jsx.jsx("div", { "data-disabled": disabled, children });
  const Dialog = (props) => jsx.jsx("dialog", props);
  const RowActions = load(root + "SoilTestStandardRowActions.tsx", {
    react: harness.react,
    "@headlessui/react": {
      Menu: Passthrough,
      MenuButton: (props) => jsx.jsx("button", props),
      MenuItems: Passthrough,
      MenuItem,
    },
    "next-intl": intl,
    "react-hot-toast": {
      __esModule: true,
      default: {
        success: (message) => toasts.push(["success", message]),
        error: (message) => toasts.push(["error", message]),
      },
    },
    "@/i18n/navigation": {
      Link: (props) => jsx.jsx("a", props),
      useRouter: () => ({ refresh: () => calls.push(["refresh"]) }),
    },
    "@/icons": ui["@/icons"],
    "@/hooks/useModal": {
      useModal: () => ({
        isOpen: modal.open,
        openModal: () => (modal.open = true),
        closeModal: () => (modal.open = false),
      }),
    },
    "@/actions/admin/soilTestStandards": {
      deleteSoilTestStandard: async (id) => {
        calls.push(["delete", id]);
        return result;
      },
      runSoilTestStandardAction: async (id, action) => {
        calls.push([action, id]);
        return result;
      },
      getSoilTestStandardImpact: async (id) => {
        impactCalls.push(id);
        if (impactResult instanceof Error) throw impactResult;
        return impactResult;
      },
    },
    "@/components/admin/common/ProductConfirmDialog": {
      __esModule: true,
      default: Dialog,
    },
  }).default;
  const render = () => {
    harness.reset();
    return RowActions({ standard });
  };
  const item = (tree, label) =>
    findAll(
      tree,
      (node) => node.type === MenuItem && text(node).startsWith(label),
    )[0];
  /** The dialog element with its content components rendered. */
  const dialog = () => {
    const found = findAll(render(), (node) => node.type === Dialog)[0];
    return (
      found && {
        ...found,
        props: { ...found.props, children: expand(found.props.children) },
      }
    );
  };
  /** Opens the menu item's dialog and lets the impact call finish. */
  async function open(label) {
    findAll(
      item(render(), label),
      (node) => node.type === "button",
    )[0].props.onClick();
    await flush();
    return dialog();
  }
  return {
    harness,
    calls,
    impactCalls,
    toasts,
    modal,
    render,
    item,
    dialog,
    open,
  };
}

test("list actions are enabled or disabled by the standard's state", () => {
  const draft = rowActionsHarness({
    ...record,
    test_method: null,
    is_verified: false,
    is_active: false,
  });
  let tree = draft.render();
  assert.equal(draft.item(tree, "actions.verify").props.disabled, true);
  assert.equal(draft.item(tree, "actions.activate").props.disabled, true);
  assert.match(
    text(draft.item(tree, "actions.activate")),
    /actionHelp\.activate/,
  );
  assert.equal(draft.item(tree, "actions.delete").props.disabled, undefined);

  const ready = rowActionsHarness({
    ...record,
    is_verified: true,
    is_active: false,
  });
  tree = ready.render();
  assert.ok(ready.item(tree, "actions.unverify"));
  assert.equal(ready.item(tree, "actions.activate").props.disabled, false);
});

test("verify and activate run at once; unverify, deactivate and delete confirm", async () => {
  const ready = rowActionsHarness({
    ...record,
    is_verified: true,
    is_active: false,
  });
  let tree = ready.render();
  findAll(
    ready.item(tree, "actions.activate"),
    (node) => node.type === "button",
  )[0].props.onClick();
  await ready.harness.done();
  same(ready.calls, [["activate", 13], ["refresh"]]);
  same(ready.impactCalls, [], "no impact for activate");
  assert.equal(ready.modal.open, false);

  for (const [label, standard] of [
    ["actions.unverify", record],
    ["actions.deactivate", record],
    ["actions.delete", { ...record, is_active: false }],
  ]) {
    const live = rowActionsHarness(standard);
    const dialog = await live.open(label);
    assert.equal(live.modal.open, true, `${label} asks first`);
    same(live.calls, [], "nothing runs before confirming");
    same(live.impactCalls, [13]);
    assert.match(dialog.props.description, /confirm\./);
    assert.equal(dialog.props.confirmDisabled, false);
    dialog.props.onConfirm();
    await live.harness.done();
    assert.equal(live.calls[0][1], 13);
  }
});

test("blocked actions show the API reason in the toast and dialog", async () => {
  const blocked = rowActionsHarness(
    { ...record, is_active: false },
    {
      success: false,
      message: "Validation failed.",
      errors: { code: ["A fertilizer recommendation uses it."] },
    },
  );
  (await blocked.open("actions.delete")).props.onConfirm();
  await blocked.harness.done();
  same(blocked.toasts, [["error", "A fertilizer recommendation uses it."]]);
  assert.equal(blocked.modal.open, true, "the dialog stays open");
  assert.match(
    blocked.dialog().props.description,
    /A fertilizer recommendation uses it\./,
  );
});

test("the confirm dialog loads the impact and lists at most five, with +n more from the total", async () => {
  const items = Array.from({ length: 7 }, (_, index) => ({
    id: index + 1,
    crop: index === 0 ? null : `Crop ${index}`,
    nutrients: index === 1 ? ["N", "P2O5"] : ["N"],
    is_active: true,
  }));
  const live = rowActionsHarness(record, undefined, impactOf(8, items, 3));
  findAll(
    live.item(live.render(), "actions.unverify"),
    (node) => node.type === "button",
  )[0].props.onClick();
  let dialog = live.dialog();
  assert.equal(dialog.props.confirmDisabled, true, "waits for the impact");
  assert.match(text(dialog), /impact\.loading/);
  dialog.props.onConfirm();
  await flush();
  same(live.calls, [], "confirm does nothing while loading");
  dialog = live.dialog();
  const content = text(dialog);
  assert.equal(dialog.props.confirmDisabled, false);
  assert.match(content, /impact\.summary:\{"count":8,"active":3\}/);
  assert.equal(content.match(/impact\.item:/g).length, 5);
  assert.match(
    content,
    /impact\.item:\{"crop":"impact\.unknownCrop:\{\\"id\\":1\}"/,
  );
  assert.match(content, /"crop":"Crop 1","nutrients":"N, P2O5"/);
  assert.doesNotMatch(content, /Crop 5/);
  assert.match(content, /impact\.more:\{"count":3\}/);

  const empty = await rowActionsHarness(record).open("actions.deactivate");
  assert.match(text(empty), /impact\.none/);
  assert.doesNotMatch(text(empty), /impact\.more/);

  const failing = rowActionsHarness(record, undefined, {
    success: false,
    message: "Server error.",
  });
  const failed = await failing.open("actions.deactivate");
  assert.match(text(failed), /impact\.failed/);
  assert.equal(failed.props.confirmDisabled, false, "still allowed");
  failed.props.onConfirm();
  await failing.harness.done();
  same(failing.calls[0], ["deactivate", 13]);

  const thrown = await rowActionsHarness(
    record,
    undefined,
    new Error("offline"),
  ).open("actions.unverify");
  assert.match(text(thrown), /impact\.failed/);
});

test("delete is disabled when the standard is active or used by recommendations", async () => {
  const active = rowActionsHarness(record);
  let dialog = await active.open("actions.delete");
  assert.equal(dialog.props.confirmDisabled, true);
  assert.match(text(dialog), /impact\.deleteActive/);
  dialog.props.onConfirm();
  await flush();
  same(active.calls, [], "nothing is deleted");

  const used = rowActionsHarness(
    { ...record, is_active: false },
    undefined,
    impactOf(2, [{ id: 4, crop: "Wheat", nutrients: ["N"], is_active: false }]),
  );
  dialog = await used.open("actions.delete");
  assert.equal(dialog.props.confirmDisabled, true);
  assert.match(text(dialog), /impact\.deleteInUse:\{"count":2\}/);

  const unused = rowActionsHarness({ ...record, is_active: false });
  dialog = await unused.open("actions.delete");
  assert.equal(dialog.props.confirmDisabled, false);
  assert.doesNotMatch(text(dialog), /impact\.delete/);
});

function formHarness(
  standard,
  result,
  { dirtyFields = {}, impact = impactOf(0) } = {},
) {
  const harness = hooks(),
    toasts = [],
    errors = [],
    navigation = [],
    resets = [];
  const values = form.formDefaults(standard);
  const stubs = {};
  const stub = (name) => {
    stubs[name] = (props) => jsx.jsx(name, props);
    return { __esModule: true, default: stubs[name] };
  };
  const Form = load(
    root + "SoilTestStandardForm.tsx",
    {
      react: harness.react,
      "react-hook-form": {
        useForm: () => ({
          control: {},
          getValues: () => values,
          setError: (path, error) => errors.push([path, error.message]),
          clearErrors: () => {},
          reset: (next) => resets.push(next),
          handleSubmit: (submit) => () => submit(values),
          formState: {
            errors: {},
            isSubmitting: false,
            isDirty: false,
            dirtyFields,
          },
        }),
        useWatch: () => [],
      },
      "next-intl": intl,
      "react-hot-toast": {
        __esModule: true,
        default: Object.assign((message) => toasts.push(["warning", message]), {
          success: (message) => toasts.push(["success", message]),
          error: (message) => toasts.push(["error", message]),
        }),
      },
      "@/i18n/navigation": {
        useRouter: () => ({
          replace: (href) => navigation.push(["replace", href]),
          refresh: () => navigation.push(["refresh"]),
          push: (href) => navigation.push(["push", href]),
        }),
      },
      "@/components/admin/common/ProductConfirmDialog": stub("dialog"),
      "@/icons": ui["@/icons"],
      "@/actions/admin/soilTestStandards": {
        saveSoilTestStandard: async (id, payload) => {
          navigation.push(["save", id, payload.ranges.length]);
          return result;
        },
        getSoilTestStandardImpact: async (id) => {
          navigation.push(["impact", id]);
          return impact;
        },
      },
      "./StandardBasicFields": stub("basic"),
      "./StandardRegionScope": stub("region"),
      "./StandardRangesCard": stub("ranges"),
      "./StandardNutrientLink": stub("nutrients"),
      "./StandardSourceFields": stub("source"),
      "./StandardPublication": stub("publication"),
      "./StandardSummary": stub("summary"),
      "./useLeaveGuard": {
        useLeaveGuard: () => ({ confirming: false, leave() {} }),
      },
    },
    { requestAnimationFrame: () => {} },
  ).default;
  const render = () => {
    harness.reset();
    return Form({ standard, options, activeStandards: [] });
  };
  const dialog = () =>
    findAll(render(), (node) => node.type === stubs.dialog)[0];
  return { render, dialog, toasts, errors, navigation, resets, stubs };
}

test("a 422 maps field errors to range rows and other fields", async () => {
  const form422 = formHarness(record, {
    success: false,
    message: "Validation failed.",
    errors: {
      "ranges.1.min_value": ["Overlaps range 1."],
      "region_ids.0": ["Choose a state."],
      ranges: ["Add at least one range."],
      foo: ["Unknown field."],
    },
  });
  const tree = form422.render();
  tree.props.onSubmit({});
  await flush();
  same(form422.errors, [
    ["ranges.1.min_value", "Overlaps range 1."],
    ["region_ids", "Choose a state."],
    ["root.ranges", "Add at least one range."],
    ["root.server", "Unknown field."],
  ]);
  same(form422.toasts, [["error", "Validation failed."]]);
});

test("API warnings are shown after an update and the returned state is kept", async () => {
  const warnings = [
    "Gap between 280 and 300: a value there stays unclassified.",
    "Active standard nitrogen_in covers the same parameter, method and region. Only one can be active.",
  ];
  const saved = formHarness(record, {
    success: true,
    message: "Soil test standard updated successfully.",
    data: { ...record, is_verified: false, is_active: false, warnings },
  });
  saved.render().props.onSubmit({});
  await flush();
  same(saved.toasts, [
    ["success", "Soil test standard updated successfully. form.reverification"],
    ["warning", warnings.join("\n")],
  ]);
  const tree = saved.render();
  const items = findAll(tree, (node) => node.type === "li").map(text);
  same(items, warnings);
  const publication = findAll(
    tree,
    (node) => node.type === saved.stubs.publication,
  )[0];
  same([publication.props.verified, publication.props.active], [false, false]);
  same(saved.navigation, [["save", 13, 2], ["refresh"]]);
});

test("after create the form goes to the edit page", async () => {
  const created = formHarness(null, {
    success: true,
    message: "Created.",
    data: { ...record, id: 21, warnings: [] },
  });
  created.render().props.onSubmit({});
  await flush();
  same(created.navigation, [
    ["save", null, 0],
    ["replace", "/admin/soil-test-standards/21/edit"],
  ]);
});

const updated = {
  success: true,
  message: "Updated.",
  data: { ...record, is_verified: false, is_active: false, warnings: [] },
};

test("a scientific save of a verified or active standard confirms first and shows the impact", async () => {
  const light = { ranges: [null, { light_override: true }] };
  const f = formHarness(record, updated, {
    dirtyFields: light,
    impact: impactOf(4),
  });
  f.render().props.onSubmit({});
  let dialog = f.dialog();
  assert.equal(dialog.props.description, "form.scientificReset");
  assert.equal(dialog.props.confirmDisabled, true);
  assert.match(text(dialog), /impact\.loading/);
  await flush();
  same(f.navigation, [["impact", 13]], "nothing is saved yet");
  dialog = f.dialog();
  assert.equal(dialog.props.confirmDisabled, false);
  assert.match(text(dialog), /form\.scientificImpact:\{"count":4\}/);
  dialog.props.onConfirm();
  await flush();
  same(f.navigation, [["impact", 13], ["save", 13, 2], ["refresh"]]);
  assert.equal(f.dialog(), undefined, "the dialog closes");

  // Only the first sentence when nothing uses it; a note when impact fails.
  const unused = formHarness(record, updated, { dirtyFields: light });
  unused.render().props.onSubmit({});
  await flush();
  assert.equal(text(unused.dialog()), "");
  const failed = formHarness(record, updated, {
    dirtyFields: { test_method: true },
    impact: { success: false, message: "Server error." },
  });
  failed.render().props.onSubmit({});
  await flush();
  assert.match(text(failed.dialog()), /impact\.failed/);
  assert.equal(failed.dialog().props.confirmDisabled, false);

  // Active only (not verified) still asks.
  const activeOnly = formHarness({ ...record, is_verified: false }, updated, {
    dirtyFields: { region_ids: [true] },
  });
  activeOnly.render().props.onSubmit({});
  await flush();
  assert.ok(activeOnly.dialog());
});

test("notes-only saves and unverified, inactive standards save without a confirm", async () => {
  for (const [standard, dirtyFields] of [
    [record, { review_notes: true, knowledge_source: { id: true } }],
    [
      { ...record, is_verified: false, is_active: false },
      { ranges: [{ min_value: true }], unit_code: true },
    ],
  ]) {
    const f = formHarness(standard, updated, { dirtyFields });
    f.render().props.onSubmit({});
    await flush();
    assert.equal(f.dialog(), undefined);
    same(f.navigation, [["save", 13, 2], ["refresh"]]);
  }
});

test("scientificChange covers ranges (light included), method, unit, basis, regions and nutrients only", () => {
  for (const dirty of [
    { ranges: [null, { light_override: true }] },
    { ranges: [null, { status_code: true }] },
    { test_method: true },
    { unit_code: true },
    { reporting_basis: true },
    { region_scope: true },
    { region_ids: [null, true] },
    { nutrient_codes: [true] },
  ])
    assert.equal(form.scientificChange(dirty), true, JSON.stringify(dirty));
  for (const dirty of [
    {},
    { review_notes: true },
    { knowledge_source: { id: true } },
    { ranges: [null, {}] },
  ])
    assert.equal(form.scientificChange(dirty), false, JSON.stringify(dirty));
});

function serviceHarness(responses = []) {
  const calls = [],
    invalidations = [];
  const service = load("src/lib/apis/admin/soilTestStandards.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (url, options = {}) => {
        calls.push({ url, options });
        const next = responses.shift();
        if (next instanceof ApiError) throw next;
        return next;
      },
    },
  });
  const errorHandler = load("src/lib/api/handleActionError.ts", {
    "server-only": {},
    "next/navigation": { unstable_rethrow() {} },
    "next-intl/server": translations,
    "@/lib/api/ApiError": { ApiError },
  });
  const actions = load("src/actions/admin/soilTestStandards.ts", {
    "next/cache": { revalidatePath: (...args) => invalidations.push(args) },
    "next-intl/server": translations,
    "@/lib/auth/dal": { requireAdmin: async () => ({ id: 1 }) },
    "@/lib/apis/admin/soilTestStandards": service,
    "@/lib/api/handleActionError": errorHandler,
  });
  return { actions, calls, invalidations };
}

test("actions use the contract's routes and methods", async () => {
  const ok = { status: true, data: record, message: "OK" };
  const { actions, calls } = serviceHarness([
    ok,
    ok,
    ok,
    { status: true, data: null, message: "Deleted." },
  ]);
  const payload = form.toPayload(form.formDefaults(record), true);
  await actions.saveSoilTestStandard(null, { ...payload, extra: 1 });
  await actions.saveSoilTestStandard(13, payload);
  await actions.runSoilTestStandardAction(13, "unverify");
  const deleted = await actions.deleteSoilTestStandard(13);
  same(
    calls.map(({ url, options }) => [url, options.method]),
    [
      ["/admin/soil-test-standards", "POST"],
      ["/admin/soil-test-standards/13", "PUT"],
      ["/admin/soil-test-standards/13/unverify", "POST"],
      ["/admin/soil-test-standards/13", "DELETE"],
    ],
  );
  assert.equal(
    "extra" in calls[0].options.data,
    false,
    "unknown fields dropped",
  );
  assert.equal(calls[0].options.data.parameter_code, "nitrogen");
  assert.equal("parameter_code" in calls[1].options.data, false);
  assert.equal(deleted.message, "Deleted.");
  const refused = await actions.runSoilTestStandardAction(13, "publish");
  assert.equal(refused.success, false, "only the four routes");
});

test("a 422 from activate returns the conflicting code", async () => {
  const conflict = new ApiError("Validation failed.", 422, {
    is_active: [
      "Active standard nitrogen_rajasthan_2 already covers this parameter, method and region. Deactivate it first.",
    ],
  });
  const { actions } = serviceHarness([conflict]);
  const result = await actions.runSoilTestStandardAction(13, "activate");
  assert.equal(result.success, false);
  assert.match(form.failureMessage(result, "fallback"), /nitrogen_rajasthan_2/);
});

test("the impact action reads GET /admin/soil-test-standards/{id}/impact", async () => {
  const impact = impactOf(1).data;
  const { actions, calls } = serviceHarness([
    { status: true, data: impact, message: "OK" },
  ]);
  const result = await actions.getSoilTestStandardImpact(13);
  same(
    calls.map(({ url, options }) => [url, options.method ?? "GET"]),
    [["/admin/soil-test-standards/13/impact", "GET"]],
  );
  same(result.data, impact);
  assert.equal((await actions.getSoilTestStandardImpact(0)).success, false);
});

test("list filters come from the URL and unknown values are dropped", async () => {
  const listed = [];
  const Content = load(root + "SoilTestStandardsContent.tsx", {
    "next-intl/server": translations,
    "@/i18n/navigation": { redirect: () => {} },
    "@/lib/auth/dal": { requireAdmin: async () => ({}) },
    "@/lib/apis/admin/soilTestStandards": {
      soilTestStandardsAPI: {
        options: async () => ({ status: true, data: options }),
        list: async (params) => {
          listed.push(params);
          return {
            status: true,
            data: [],
            pagination: { current_page: 1, last_page: 1, total: 0 },
          };
        },
      },
    },
    "@/lib/api/handleActionError": {},
    "@/lib/api/ApiError": { ApiError },
    "./SoilTestStandardsFilters": { __esModule: true, default: () => null },
    "./SoilTestStandardsList": { __esModule: true, default: () => null },
    "./SoilTestStandardLoadError": { __esModule: true, default: () => null },
  }).default;
  const tree = await Content({
    searchParams: Promise.resolve({
      parameter_code: "nitrogen",
      region_id: "33",
      status: "verified",
      search: " nitrogen_t ",
      page: "2",
    }),
  });
  same(listed[0], {
    parameter_code: "nitrogen",
    region_id: "33",
    status: "verified",
    search: "nitrogen_t",
    page: 2,
  });
  const list = findAll(tree, (node) => node.props?.result)[0];
  assert.equal(list.props.filtered, true);
  await Content({
    searchParams: Promise.resolve({
      parameter_code: "unknown",
      region_id: "999",
      status: "published",
    }),
  });
  same(listed[1], {
    parameter_code: "",
    region_id: "",
    status: "",
    search: "",
    page: 1,
  });
});

test("every message key exists in English and Hindi", () => {
  const keys = (object, prefix = "") =>
    Object.entries(object).flatMap(([key, value]) =>
      typeof value === "object"
        ? keys(value, `${prefix}${key}.`)
        : [`${prefix}${key}`],
    );
  const en = JSON.parse(fs.readFileSync("src/messages/en.json", "utf8"));
  const hi = JSON.parse(fs.readFileSync("src/messages/hi.json", "utf8"));
  same(keys(en.soilTestStandards), keys(hi.soilTestStandards));
  const source = fs
    .readdirSync(root)
    .map((file) => fs.readFileSync(root + file, "utf8"))
    .join("\n");
  for (const key of [
    "ranges.errors.duplicate",
    "region.conflict",
    "nutrients.soilCondition",
    "summary.checks.conflict",
  ])
    assert.ok(keys(en.soilTestStandards).includes(key), key);
  assert.match(source, /useTranslations\("soilTestStandards/);
});

const layout = load(root + "numberLineLayout.ts");

test("labels that fit stay inside their segments", () => {
  same(layout.placeLabels([100, 100, 100], [40, 50, 60]), [
    { inside: true },
    { inside: true },
    { inside: true },
  ]);
});

test("a narrow segment's label goes above, centred on the segment", () => {
  same(layout.placeLabels([100, 100, 100], [40, 150, 60]), [
    { inside: true },
    { inside: false, left: 75, row: 0 },
    { inside: true },
  ]);
  same(
    layout.placeLabels([100, 20], [40, 60]),
    [{ inside: true }, { inside: false, left: 60, row: 0 }],
    "a label at the end is kept inside the bar",
  );
});

test("neighbouring labels above alternate rows and never overlap", () => {
  const placed = layout.placeLabels([60, 60, 60, 60], [70, 70, 70, 10]);
  same(placed, [
    { inside: false, left: 0, row: 0 },
    { inside: false, left: 55, row: 1 },
    { inside: false, left: 115, row: 0 },
    { inside: true },
  ]);
  const rows = {};
  placed.forEach((item, index) => {
    if (item.inside) return;
    for (const other of rows[item.row] ?? [])
      assert.ok(item.left >= other.left + 70, `label ${index} overlaps`);
    (rows[item.row] ??= []).push(item);
  });
});

test("boundary values stagger when they would overlap", () => {
  same(
    layout.stagger(
      [
        { center: 0, width: 20 },
        { center: 10, width: 20 },
        { center: 100, width: 20 },
        { center: 200, width: 30 },
      ],
      200,
    ),
    [
      { left: 0, row: 0 },
      { left: 0, row: 1 },
      { left: 90, row: 0 },
      { left: 170, row: 0 },
    ],
  );
  assert.equal(layout.rowCount([{ row: 0 }, { row: 1 }]), 2);
  assert.equal(layout.rowCount([]), 0);
});

test("levels share the bar equally; gaps take a narrow step", () => {
  const ph = bounds(
    row("strongly_acidic", ">=", "4.6", "<=", "5.5"),
    row("slightly_acidic", ">=", "5.6", "<=", "6.5"),
  );
  const steps = ranges.rangeSteps(ph);
  same(steps, [
    { kind: "range", index: 0 },
    { kind: "gap", from: 5.5, to: 5.6 },
    { kind: "range", index: 1 },
  ]);
  same(layout.stepWidths(steps, 230).map(Math.round), [100, 30, 100]);
  same(layout.boundaryValues(steps, ph), [
    { at: 0, value: 4.6 },
    { at: 1, value: 5.5 },
    { at: 2, value: 5.6 },
    { at: 3, value: 6.5 },
  ]);
  assert.equal(layout.offsetOf([100, 30, 100], 2), 130);
});

test("organic carbon 0–0.5–0.75–100 gets three equal segments", () => {
  const oc = bounds(
    row("high", ">", "0.75", "<=", "100"),
    row("low", ">=", "0", "<", "0.5"),
    row("medium", ">=", "0.5", "<=", "0.75"),
  );
  const steps = ranges.rangeSteps(oc);
  same(
    steps.map((step) => step.index),
    [1, 2, 0],
  );
  same(layout.stepWidths(steps, 300).map(Math.round), [100, 100, 100]);
  same(
    layout.boundaryValues(steps, oc).map(({ value }) => value),
    [0, 0.5, 0.75, 100],
  );
  same(
    layout.boundaryValues(
      ranges.rangeSteps(bounds(...nitrogenRanges)),
      bounds(...nitrogenRanges),
    ),
    [
      { at: 1, value: 280 },
      { at: 2, value: 560 },
    ],
    "open ends print no value",
  );
});
