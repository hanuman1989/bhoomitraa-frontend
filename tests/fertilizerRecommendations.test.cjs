const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

const root =
  "src/app/[locale]/(admin)/admin/(pages)/fertilizer-recommendations/_components/";
/** Values built inside vm contexts have other prototypes; compare plain copies. */
const clone = (value) => JSON.parse(JSON.stringify(value));
const same = (actual, expected, message) =>
  assert.deepEqual(clone(actual), clone(expected), message);

/** Loads a TS file; "./x" resolves inside the module folder unless mocked. */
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
function findAll(element, predicate) {
  if (!element || typeof element !== "object") return [];
  return [
    ...(predicate(element) ? [element] : []),
    ...[element.props?.children ?? []]
      .flat(Infinity)
      .flatMap((child) => findAll(child, predicate)),
  ];
}
const text = (tree) => JSON.stringify(tree);
const tick = () => new Promise((resolve) => setImmediate(resolve));
/** A button whose children contain the given text. */
const button = (tree, label) =>
  findAll(
    tree,
    (e) =>
      e.type === "button" &&
      (text(e.props.children).includes(label) ||
        e.props["aria-label"] === label),
  )[0];

function hooks() {
  const slots = [];
  let cursor = 0;
  return {
    react: {
      useState(initial) {
        const i = cursor++;
        slots[i] ??= { value: initial };
        return [
          slots[i].value,
          (next) => {
            slots[i].value =
              typeof next === "function" ? next(slots[i].value) : next;
          },
        ];
      },
      useRef(initial) {
        const i = cursor++;
        slots[i] ??= { current: initial };
        return slots[i];
      },
      useEffect(callback) {
        callback();
      },
      useTransition() {
        return [false, (callback) => callback()];
      },
    },
    reset() {
      cursor = 0;
    },
  };
}
const t = (key, args) => (args ? `${key}:${JSON.stringify(args)}` : key);
const intl = {
  // Keys are shown relative to the module namespace: "form.usesGeneral".
  useTranslations(namespace) {
    const prefix = namespace.replace(/^fertilizerRecommendations\.?/, "");
    return (key, args) => t(prefix ? `${prefix}.${key}` : key, args);
  },
  useLocale: () => "en",
};
const icons = new Proxy({}, { get: () => "icon" });

/** A react-hook-form stand-in over plain values. */
function formMock(values) {
  const rules = {};
  const get = (path) =>
    path.split(".").reduce((object, key) => object?.[key], values);
  const form = {
    values,
    rules,
    control: {},
    formState: { errors: {}, isDirty: false },
    register(name, rule) {
      rules[name] = rule;
      return { name };
    },
    getValues: (path) => (path ? get(path) : values),
    setValue(path, value) {
      const keys = path.split(".");
      const parent = keys.slice(0, -1).reduce((o, k) => o[k], values);
      parent[keys.at(-1)] = value;
    },
    clearErrors() {},
    setError() {},
  };
  const library = {
    useWatch: ({ name }) => (name ? get(name) : values),
    Controller: "controller",
    useFieldArray({ name, rules: rule }) {
      rules[name] = rule;
      return {
        fields: values[name].map((row, index) => ({ ...row, id: `f${index}` })),
        replace(next) {
          values[name] = next;
        },
        remove(index) {
          values[name].splice(index, 1);
        },
      };
    },
  };
  return { form, library };
}

// The options as GET /admin/fertilizer-recommendations/options returns them.
const level = (status_code, label, light, range_label) => ({
  status_code,
  label,
  light,
  range_label,
});
const unavailable = (reason) => ({
  available: false,
  standard: null,
  levels: [],
  reason,
});
const nutrient = (code, label, group, group_label, soil_test) => ({
  code,
  label,
  group,
  group_label,
  soil_test,
});
const nitrogenLevels = [
  level("low", "Low", "red", "< 280"),
  level("medium", "Medium", "amber", "280–560"),
  level("high", "High", "green", "> 560"),
];
const options = {
  crops: [{ id: 3, name: "Wheat" }],
  seasons: [{ id: 7, name: "Rabi" }],
  states: [{ id: 12, name: "Punjab" }],
  irrigation_conditions: [
    { code: "irrigated", label: "Irrigated" },
    { code: "rainfed", label: "Rainfed" },
  ],
  knowledge_sources: [{ id: 9, title: "Manual" }],
  units: [{ code: "kg", label: "kg" }],
  area_units: [{ code: "ha", label: "ha" }],
  nutrients: [
    nutrient("N", "Nitrogen (N)", "primary", "Primary Nutrients", {
      available: true,
      standard: {
        code: "nitrogen_in",
        parameter_label: "Nitrogen (N)",
        method_label: "Alkaline permanganate",
        unit_label: "kg/ha",
      },
      levels: nitrogenLevels,
      reason: null,
    }),
    nutrient(
      "P2O5",
      "Phosphate (P₂O₅)",
      "primary",
      "Primary Nutrients",
      unavailable(
        "No active soil test standard for Phosphate (P₂O₅). Use the General quantity only.",
      ),
    ),
    nutrient(
      "K2O",
      "Potash (K₂O)",
      "primary",
      "Primary Nutrients",
      unavailable("No soil test standard is linked to Potash (K₂O)."),
    ),
    nutrient(
      "S",
      "Sulphur (S)",
      "secondary",
      "Secondary Nutrients",
      unavailable("No soil test standard is linked to Sulphur (S)."),
    ),
    nutrient("Zn", "Zinc (Zn)", "micronutrient", "Micronutrients", {
      available: true,
      standard: {
        code: "zinc_in",
        parameter_label: "Zinc (Zn)",
        method_label: null,
        unit_label: "mg/kg",
      },
      levels: [
        level("deficient", "Deficient", "red", "< 0.6"),
        level("adequate", "Adequate", "grey", "≥ 0.6"),
      ],
      reason: null,
    }),
    nutrient(
      "Mo",
      "Molybdenum (Mo)",
      "micronutrient",
      "Micronutrients",
      unavailable("No soil test standard is linked to Molybdenum (Mo)."),
    ),
  ],
};
const values = (nutrients = []) => ({
  crop_id: "3",
  irrigation_condition: "",
  variety_scope: "all",
  crop_variety_ids: [],
  season_scope: "specific",
  season_ids: [7],
  region_scope: "all",
  region_ids: [],
  knowledge_source_id: "",
  nutrients,
});
const row = (code, general = "", levels = {}, stale = []) => ({
  nutrient_code: code,
  general_quantity: general,
  levels,
  stale,
});
/** A saved recommendation as GET /admin/fertilizer-recommendations/{id} returns it. */
const record = {
  id: 42,
  crop: { id: 3, name: "Wheat" },
  variety_scope: "specific",
  varieties: [{ id: 5, name: "HD 2967" }],
  season_scope: "all",
  seasons: [],
  region_scope: "specific",
  regions: [{ id: 12, name: "Punjab" }],
  irrigation_condition: { code: "irrigated", label: "Irrigated" },
  knowledge_source: { id: 9, title: "Manual" },
  nutrients: [
    {
      nutrient_code: "N",
      label: "Nitrogen (N)",
      unit_code: "kg",
      unit_label: "kg",
      area_unit_code: "ha",
      area_unit_label: "ha",
      general_quantity: "120",
      soil_test: options.nutrients[0].soil_test,
      levels: nitrogenLevels.map((item, index) => ({
        ...item,
        quantity: ["150", null, "0"][index],
      })),
      saved_levels: [
        {
          status_code: "very_high",
          label: "Very high",
          quantity: "20",
          standard_code: "old",
          stale: true,
        },
      ],
      coverage: {
        label: "General + 2/3",
        general_plus: { filled: 2, total: 3 },
      },
    },
  ],
  is_verified: true,
  is_active: true,
  created_at: null,
  updated_at: null,
};

const helpers = load(root + "recommendationForm.ts");

test("payload: units come from the options, an empty level sends no row and 0 is sent as 0", () => {
  const form = values([
    row("N", " 120 ", { low: "150", medium: "", high: "0" }),
    row("Mo", "0.5"),
  ]);
  const custom = {
    ...options,
    units: [{ code: "kg_api", label: "KG" }],
    area_units: [{ code: "ha_api", label: "HA" }],
  };
  same(helpers.toPayload(form, custom), {
    crop_id: 3,
    irrigation_condition: null,
    variety_scope: "all",
    crop_variety_ids: [],
    season_scope: "specific",
    season_ids: [7],
    region_scope: "all",
    region_ids: [],
    knowledge_source_id: null,
    nutrients: [
      {
        nutrient_code: "N",
        unit_code: "kg_api",
        area_unit_code: "ha_api",
        general_quantity: "120",
        levels: { low: "150", high: "0" },
      },
      {
        nutrient_code: "Mo",
        unit_code: "kg_api",
        area_unit_code: "ha_api",
        general_quantity: "0.5",
        levels: {},
      },
    ],
  });
  assert.equal(helpers.unitSuffix(custom), "KG/HA");
  // "All" sends no picks, even when picks remain in the form; the source is always sent.
  const all = helpers.toPayload(
    { ...form, season_scope: "all", knowledge_source_id: "9" },
    options,
  );
  same(all.season_ids, []);
  assert.equal(all.knowledge_source_id, 9);
});

test("edit defaults read the API record: levels by status, stale rows apart, source and picks kept", () => {
  same(helpers.formDefaults(record), {
    crop_id: "3",
    irrigation_condition: "irrigated",
    variety_scope: "specific",
    crop_variety_ids: [5],
    season_scope: "all",
    season_ids: [],
    region_scope: "specific",
    region_ids: [12],
    knowledge_source_id: "9",
    nutrients: [
      {
        nutrient_code: "N",
        general_quantity: "120",
        levels: { low: "150", high: "0" },
        stale: [record.nutrients[0].saved_levels[0]],
      },
    ],
  });
  assert.equal(helpers.formDefaults(null).variety_scope, "all");
});

test("quantities: up to 10 digits and 4 decimals, never negative", () => {
  for (const value of ["0", "120", "0.5", "9999999999.9999", " 12 "])
    assert.equal(helpers.isQuantity(value), true, value);
  for (const value of ["", "-1", "1.12345", "1e2", "12345678901", "abc"])
    assert.equal(helpers.isQuantity(value), false, value);
});

test("coverage follows the API levels: missing, General only or General + filled/total", () => {
  const [n, p] = options.nutrients;
  same(helpers.coverageOf(row("N"), n), { kind: "missing" });
  same(helpers.coverageOf(row("N", "x"), n), { kind: "missing" });
  same(helpers.coverageOf(row("N", "120"), n), { kind: "generalOnly" });
  same(helpers.coverageOf(row("N", "120", { low: "1", high: "0" }), n), {
    kind: "generalPlus",
    filled: 2,
    total: 3,
  });
  same(helpers.coverageOf(row("P2O5", "60"), p), { kind: "generalOnly" });
  const Badge = load(root + "CoverageBadge.tsx", {
    "next-intl": intl,
    "@/components/admin/ui/badge/Badge": "badge",
  }).default;
  const badge = (coverage) => Badge({ coverage });
  assert.equal(badge({ kind: "missing" }).props.children, "coverage.missing");
  assert.equal(
    badge({ kind: "generalOnly" }).props.children,
    "coverage.generalOnly",
  );
  const partial = badge({ kind: "generalPlus", filled: 2, total: 3 });
  assert.equal(
    partial.props.children,
    'coverage.generalPlus:{"filled":2,"total":3}',
  );
  assert.equal(partial.props.color, "warning");
  assert.equal(
    badge({ kind: "generalPlus", filled: 3, total: 3 }).props.color,
    "success",
  );
});

test("the reset warning follows the API rule: source and stale rows alone are not a change", () => {
  const before = helpers.formDefaults(record);
  const key = helpers.scientificKey(before);
  const changed = (change) =>
    helpers.scientificKey({ ...clone(before), ...change }) !== key;
  assert.equal(changed({ knowledge_source_id: "" }), false);
  assert.equal(
    changed({ nutrients: [{ ...clone(before.nutrients[0]), stale: [] }] }),
    false,
  );
  // The same number written differently is not a change.
  assert.equal(
    changed({
      nutrients: [
        { ...clone(before.nutrients[0]), general_quantity: "120.00" },
      ],
    }),
    false,
  );
  for (const change of [
    { crop_id: "4" },
    { irrigation_condition: "" },
    { variety_scope: "all" },
    { region_ids: [12, 13] },
    { nutrients: [] },
    { nutrients: [{ ...clone(before.nutrients[0]), levels: { low: "150" } }] },
  ])
    assert.equal(changed(change), true, JSON.stringify(change));
});

test("API errors land on their fields; unknown keys stay form-level", () => {
  for (const [key, path] of [
    ["crop_id", "crop_id"],
    ["crop_variety_ids.0", "crop_variety_ids"],
    ["region_ids", "region_ids"],
    ["knowledge_source_id", "knowledge_source_id"],
    ["nutrients", "root.nutrients"],
    ["nutrients.1.general_quantity", "nutrients.1.general_quantity"],
    ["nutrients.1.nutrient_code", "nutrients.1.general_quantity"],
    ["nutrients.0.levels.low", "nutrients.0.levels.low"],
  ])
    assert.equal(helpers.formErrorPath(key), path, key);
  assert.equal(helpers.formErrorPath("is_active"), null);
});

function card(nutrientRow, option) {
  const { form, library } = formMock(values([nutrientRow]));
  const Card = load(root + "NutrientCard.tsx", {
    "react-hook-form": library,
    "next-intl": intl,
    "@/icons": icons,
    "./CoverageBadge": { __esModule: true, default: "coverage" },
    "./LevelLabel": { __esModule: true, default: "level" },
  }).default;
  const render = () =>
    Card({
      form,
      index: 0,
      option,
      suffix: "kg/ha",
      busy: false,
      onRemove() {},
    });
  return { form, render };
}

test("nutrient card: levels, labels, lights, ranges and units come from the options", () => {
  const { form, render } = card(row("N", "120"), options.nutrients[0]);
  const tree = render();
  same(
    findAll(tree, (e) => e.type === "level").map((e) => e.props.level),
    nitrogenLevels,
  );
  assert.deepEqual(Object.keys(form.rules), [
    "nutrients.0.general_quantity",
    "nutrients.0.levels.low",
    "nutrients.0.levels.medium",
    "nutrients.0.levels.high",
  ]);
  assert.equal(
    findAll(tree, (e) => e.props?.name === "nutrients.0.levels.low")[0].props
      .placeholder,
    'form.usesGeneralValue:{"value":"120"}',
  );
  assert.ok(
    text(tree).includes("Nitrogen (N) · Alkaline permanganate · kg/ha"),
  );
  assert.equal(
    findAll(tree, (e) => e.type === "span" && e.props.children === "kg/ha")
      .length,
    4,
  );
  same(findAll(tree, (e) => e.type === "coverage")[0].props.coverage, {
    kind: "generalOnly",
  });
  // A level light the frontend does not know still gets a dot.
  assert.match(helpers.lightDot("grey"), /bg-gray/);
  assert.equal(helpers.lightDot("red"), "bg-error-500");
});

test("nutrient card: General is required with up to 4 decimals; an empty level is allowed", () => {
  const { form: rendered, render } = card(row("N"), options.nutrients[0]);
  render();
  const general = rendered.rules["nutrients.0.general_quantity"].validate;
  assert.equal(general(""), "form.generalRequired");
  assert.equal(general("1.12345"), "form.quantityFormat");
  assert.equal(general("0"), true);
  const low = rendered.rules["nutrients.0.levels.low"].validate;
  assert.equal(low(""), true);
  assert.equal(low("0"), true);
  assert.equal(low("-2"), "form.quantityFormat");
  assert.equal(
    findAll(render(), (e) => e.props?.name === "nutrients.0.levels.low")[0]
      .props.placeholder,
    "form.usesGeneral",
  );
});

test("nutrient card: without a usable standard only General shows, with the API reason", () => {
  const option = options.nutrients[1];
  const { form, render } = card(row("P2O5", "60"), option);
  const tree = render();
  assert.deepEqual(Object.keys(form.rules), ["nutrients.0.general_quantity"]);
  assert.equal(findAll(tree, (e) => e.type === "level").length, 0);
  assert.ok(text(tree).includes(option.soil_test.reason));
});

test("edit: a stale row is a notice that it goes on save, with no remove button", () => {
  const stale = record.nutrients[0].saved_levels[0];
  const { form, render } = card(
    row("N", "120", {}, [stale]),
    options.nutrients[0],
  );
  const tree = render();
  const notice = findAll(
    tree,
    (e) =>
      typeof e.props?.children === "string" &&
      e.props.children.startsWith("form.stale"),
  );
  same(
    notice.map((e) => [e.type, e.props.children]),
    [["p", 'form.stale:{"level":"Very high","quantity":"20","unit":"kg/ha"}']],
  );
  // The only button left on the card removes the whole nutrient.
  same(
    findAll(tree, (e) => e.type === "button").map((e) => e.props["aria-label"]),
    ['form.removeNutrient:{"name":"Nitrogen (N)"}'],
  );
  same(form.values.nutrients[0].stale, [stale]);
  // The saved message says the row goes when the form is saved.
  for (const locale of ["en", "hi"]) {
    const messages = JSON.parse(
      fs.readFileSync(`src/messages/${locale}.json`, "utf8"),
    ).fertilizerRecommendations;
    assert.equal(messages.form.removeRow, undefined, locale);
    assert.ok(messages.view.stale, locale);
  }
  const en = JSON.parse(fs.readFileSync("src/messages/en.json", "utf8"));
  assert.equal(
    en.fertilizerRecommendations.form.stale,
    "{level}: {quantity} {unit}. This level is no longer in the standard. It will be removed when you save.",
  );
});

function section(nutrients) {
  const state = hooks(),
    focused = [];
  const { form, library } = formMock(values(nutrients));
  const Section = load(
    root + "NutrientRecommendations.tsx",
    {
      react: state.react,
      "react-hook-form": library,
      "next-intl": intl,
      "@/icons": icons,
      "./AddNutrientDialog": { __esModule: true, default: "dialog" },
      "./NutrientCard": { __esModule: true, default: "card" },
      "./NutrientChips": { __esModule: true, default: "chips" },
    },
    {
      document: {
        getElementById: (id) => ({
          scrollIntoView() {},
          focus() {
            focused.push(id);
          },
        }),
      },
      window: { matchMedia: () => ({ matches: true }) },
    },
  ).default;
  const render = () => {
    state.reset();
    return Section({ form, options, busy: false });
  };
  return { form, render, focused };
}
const codes = (form) => form.values.nutrients.map((n) => n.nutrient_code);

test("add nutrient: a dashed chip adds one; the dialog adds several in group order and focuses the first", () => {
  const h = section([row("K2O", "40")]);
  let tree = h.render();
  findAll(tree, (e) => e.type === "chips")[0].props.onAdd("S");
  same(codes(h.form), ["K2O", "S"]);
  tree = h.render();
  same(h.focused, ["general-S"]);
  button(tree, "form.addNutrient").props.onClick();
  tree = h.render();
  const dialog = findAll(tree, (e) => e.type === "dialog")[0];
  same(dialog.props.added, ["K2O", "S"]);
  dialog.props.onAdd(["Zn", "N", "S"]);
  same(codes(h.form), ["N", "K2O", "S", "Zn"]);
  tree = h.render();
  assert.equal(h.focused.at(-1), "general-N");
  assert.equal(findAll(tree, (e) => e.type === "dialog").length, 0);
  same(
    findAll(tree, (e) => e.type === "card").map((e) => e.props.option.code),
    ["N", "K2O", "S", "Zn"],
  );
  assert.equal(h.form.values.nutrients[0].general_quantity, "");
  assert.ok(text(tree).includes('form.moreAvailable:{\\"count\\":2}'));
  // A section without nutrients is invalid.
  assert.equal(h.form.rules.nutrients.validate([]), "form.nutrientsRequired");
});

test("add nutrient: both buttons hide once every nutrient is added", () => {
  const h = section(options.nutrients.map((n) => row(n.code, "1")));
  const tree = h.render();
  assert.equal(
    findAll(
      tree,
      (e) => e.type === "button" && text(e).includes("form.addNutrient"),
    ).length,
    0,
  );
  const partial = section([row("N", "1")]).render();
  assert.equal(
    findAll(
      partial,
      (e) => e.type === "button" && text(e).includes("form.addNutrient"),
    ).length,
    2,
  );
});

test("chips: one row per API group; added chips go to their card, others add the nutrient", () => {
  const Chips = load(root + "NutrientChips.tsx", {
    "next-intl": intl,
    "@/icons": icons,
  });
  const events = [];
  const tree = Chips.default({
    nutrients: options.nutrients,
    added: ["N"],
    busy: false,
    onAdd: (code) => events.push(["add", code]),
    onGo: (code) => events.push(["go", code]),
  });
  same(
    findAll(tree, (e) => e.props?.role === "group").map(
      (e) => e.props["aria-label"],
    ),
    ["Primary Nutrients", "Secondary Nutrients", "Micronutrients"],
  );
  button(tree, 'form.chipGo:{"name":"Nitrogen (N)"}').props.onClick();
  button(tree, 'form.chipAdd:{"name":"Zinc (Zn)"}').props.onClick();
  same(events, [
    ["go", "N"],
    ["add", "Zn"],
  ]);
});

test("add dialog: added nutrients are disabled, others show their levels or the API reason", () => {
  const state = hooks();
  const Dialog = load(root + "AddNutrientDialog.tsx", {
    react: state.react,
    "@headlessui/react": {
      Dialog: "hdialog",
      DialogBackdrop: "backdrop",
      DialogPanel: "panel",
      DialogTitle: "title",
    },
    "next-intl": intl,
    "@/icons": icons,
    "@/components/admin/form/input/InputField": "input",
    "@/components/admin/form/Label": "label",
  }).default;
  const added = [];
  const render = () => {
    state.reset();
    return Dialog({
      nutrients: options.nutrients,
      added: ["N"],
      onAdd: (codes) => added.push(codes),
      onClose() {},
    });
  };
  let tree = render();
  /** The <label> row of one nutrient. */
  const box = (code) =>
    findAll(tree, (e) => e.type === "label" && e.key === code)[0];
  const nitrogen = findAll(box("N"), (e) => e.type === "input")[0];
  assert.ok(text(box("N")).includes("Nitrogen (N)"));
  assert.equal(nitrogen.props.disabled, true);
  assert.ok(text(box("N")).includes("addDialog.added"));
  assert.ok(text(box("Zn")).includes('addDialog.levels:{\\"count\\":2}'));
  assert.ok(text(box("P2O5")).includes("No active soil test standard"));
  assert.equal(button(tree, "addDialog.add").props.disabled, true);
  for (const code of ["Mo", "P2O5"])
    findAll(box(code), (e) => e.type === "input")[0].props.onChange({
      target: { checked: true },
    });
  tree = render();
  const add = button(tree, "addDialog.add");
  assert.equal(add.props.children, 'addDialog.add:{"count":2}');
  add.props.onClick();
  same(added, [["Mo", "P2O5"]]);
});

function rowActions(item, responses) {
  const state = hooks(),
    calls = [],
    toasts = [],
    refreshes = [],
    pushes = [];
  const toast = Object.assign((message) => toasts.push(["info", message]), {
    success: (message) => toasts.push(["success", message]),
    error: (message) => toasts.push(["error", message]),
  });
  const Actions = load(root + "FertilizerRecommendationRowActions.tsx", {
    react: state.react,
    "@headlessui/react": {
      Menu: "menu",
      MenuButton: "mbutton",
      MenuItem: "mitem",
      MenuItems: "mitems",
    },
    "next-intl": intl,
    "react-hot-toast": { __esModule: true, default: toast },
    "@/i18n/navigation": {
      Link: "link",
      useRouter: () => ({
        refresh: () => refreshes.push(1),
        push: (href) => pushes.push(href),
      }),
    },
    "@/icons": icons,
    "@/hooks/useModal": {
      useModal() {
        const [isOpen, setOpen] = state.react.useState(false);
        return {
          isOpen,
          openModal: () => setOpen(true),
          closeModal: () => setOpen(false),
        };
      },
    },
    "@/actions/admin/fertilizerRecommendations": {
      runFertilizerRecommendationAction: async (id, action) => {
        calls.push([action, id]);
        return responses.shift();
      },
      deleteFertilizerRecommendation: async (id) => {
        calls.push(["delete", id]);
        return responses.shift();
      },
    },
    "@/components/admin/common/ProductConfirmDialog": {
      __esModule: true,
      default: "confirm",
    },
  }).default;
  const render = () => {
    state.reset();
    return Actions({ recommendation: item });
  };
  return { render, calls, toasts, refreshes, pushes };
}
const listItem = {
  id: 42,
  crop: { id: 3, name: "Wheat" },
  applicability: {
    varieties: "All varieties",
    seasons: "Rabi",
    regions: "All India",
    irrigation: "Any irrigation",
  },
  nutrient_count: 1,
  coverage: { label: "General only", with_levels: 0, general_only: 1 },
  is_verified: true,
  is_active: false,
  updated_at: "2026-12-17T10:00:00.000000Z",
};

test("list actions: activate shows the API warnings after success, and its refusal", async () => {
  const warnings = [
    "Active recommendation #3 also covers part of the same varieties.",
  ];
  const h = rowActions(listItem, [
    { success: true, message: "Activated.", data: { ...record, warnings } },
    {
      success: false,
      message: "Invalid",
      errors: {
        is_active: [
          "Active recommendation #7 already has exactly the same crop.",
        ],
      },
    },
  ]);
  button(h.render(), "actions.activate").props.onClick();
  await tick();
  same(h.calls, [["activate", 42]]);
  same(h.toasts, [
    ["success", "Activated."],
    ["info", `warningsTitle\n${warnings[0]}`],
  ]);
  assert.equal(h.refreshes.length, 1);
  button(h.render(), "actions.activate").props.onClick();
  await tick();
  same(h.toasts.at(-1), [
    "error",
    "Active recommendation #7 already has exactly the same crop.",
  ]);
  assert.equal(h.refreshes.length, 1);
});

test("list actions: verify and duplicate run at once; unverify, deactivate and delete confirm first", async () => {
  const ok = { success: true, message: "Done.", data: record };
  const copy = {
    success: true,
    message: "Recommendation duplicated.",
    data: { ...record, id: 43, is_verified: false, is_active: false },
  };
  const unverified = rowActions({ ...listItem, is_verified: false }, [
    ok,
    copy,
  ]);
  let tree = unverified.render();
  // An unverified recommendation cannot be activated.
  assert.equal(
    findAll(
      tree,
      (e) => e.type === "mitem" && text(e).includes("actions.activate"),
    )[0].props.disabled,
    true,
  );
  button(tree, "actions.verify").props.onClick();
  // A second action waits until the first has finished.
  button(tree, "actions.duplicate").props.onClick();
  await tick();
  same(unverified.calls, [["verify", 42]]);
  button(unverified.render(), "actions.duplicate").props.onClick();
  await tick();
  same(unverified.calls, [
    ["verify", 42],
    ["duplicate", 42],
  ]);
  // Verify refreshes the list; the copy opens for editing with the API message.
  assert.equal(unverified.refreshes.length, 1);
  same(unverified.pushes, ["/admin/fertilizer-recommendations/43/edit"]);
  same(unverified.toasts, [
    ["success", "Done."],
    ["success", "Recommendation duplicated."],
  ]);

  const active = rowActions({ ...listItem, is_active: true }, [ok]);
  for (const action of ["unverify", "deactivate"]) {
    button(active.render(), `actions.${action}`).props.onClick();
    const confirm = findAll(active.render(), (e) => e.type === "confirm")[0];
    assert.ok(confirm.props.description.startsWith(`confirm.${action}`));
    confirm.props.onClose();
  }
  assert.equal(active.calls.length, 0);
  button(active.render(), "actions.deactivate").props.onClick();
  findAll(active.render(), (e) => e.type === "confirm")[0].props.onConfirm();
  await tick();
  same(active.calls, [["deactivate", 42]]);
});

test("list actions: delete shows the backend refusal in the dialog", async () => {
  const refusal = "Deactivate the recommendation before deleting it.";
  const h = rowActions(listItem, [
    { success: false, message: "Invalid", errors: { is_active: [refusal] } },
  ]);
  button(h.render(), "actions.delete").props.onClick();
  findAll(h.render(), (e) => e.type === "confirm")[0].props.onConfirm();
  await tick();
  same(h.calls, [["delete", 42]]);
  const confirm = findAll(h.render(), (e) => e.type === "confirm")[0];
  assert.ok(text(confirm).includes(refusal));
  same(h.toasts, [["error", refusal]]);
});

test("list page: URL filters reach the API, invalid values are dropped", async () => {
  const calls = [];
  const Content = load(root + "FertilizerRecommendationsContent.tsx", {
    "next-intl/server": {
      getTranslations: async () => t,
      getLocale: async () => "en",
    },
    "@/i18n/navigation": { redirect() {} },
    "@/lib/auth/dal": { requireAdmin: async () => ({}) },
    "@/lib/apis/admin/fertilizerRecommendations": {
      fertilizerRecommendationsAPI: {
        options: async () => ({ status: true, data: options }),
        list: async (params) => {
          calls.push(params);
          return {
            status: true,
            data: [listItem],
            pagination: {
              current_page: 2,
              last_page: 2,
              total: 16,
              from: 16,
              to: 16,
            },
          };
        },
      },
    },
    "@/lib/api/handleActionError": {
      handleActionError: async () => ({ message: "Failed" }),
    },
    "@/lib/api/ApiError": { ApiError: class extends Error {} },
    "./FertilizerRecommendationsFilters": {
      __esModule: true,
      default: "filters",
    },
    "./FertilizerRecommendationsList": { __esModule: true, default: "list" },
    "./RecommendationLoadError": { __esModule: true, default: "error" },
  });
  const tree = await Content.default({
    searchParams: Promise.resolve({
      crop_id: "3",
      is_verified: "0",
      is_active: "yes",
      coverage: "with_levels",
      page: "2",
    }),
  });
  same(calls, [
    {
      crop_id: "3",
      is_verified: "0",
      is_active: "",
      coverage: "with_levels",
      page: 2,
      per_page: 15,
    },
  ]);
  assert.equal(findAll(tree, (e) => e.type === "list")[0].props.filtered, true);
  same(Content.readFilters({ crop_id: "99", coverage: "bad" }, options.crops), {
    crop_id: "",
    is_verified: "",
    is_active: "",
    coverage: "",
  });
});

test("summary: names come from the options and coverage per nutrient from the live form", () => {
  const Summary = load(root + "RecommendationSummary.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "@/components/admin/common/ComponentCard": "card",
    "./CoverageBadge": { __esModule: true, default: "coverage" },
  }).default;
  const tree = Summary({
    values: {
      ...values([row("N", "120", { low: "1" }), row("Mo")]),
      irrigation_condition: "rainfed",
      knowledge_source_id: "9",
    },
    options,
    crops: options.crops,
    varieties: [],
    seasons: options.seasons,
    states: options.states,
  });
  const facts = findAll(tree, (e) => e.type === "dd").map(
    (e) => e.props.children,
  );
  same(facts, [
    "Wheat",
    "summary.allVarieties",
    "Rabi",
    "summary.allIndia",
    "Rainfed",
    "Manual",
  ]);
  same(
    findAll(tree, (e) => e.type === "coverage").map((e) => e.props.coverage),
    [{ kind: "generalPlus", filled: 1, total: 3 }, { kind: "missing" }],
  );
});

test("API client uses the verified routes and methods", async () => {
  const calls = [];
  const { fertilizerRecommendationsAPI: api } = load(
    "src/lib/apis/admin/fertilizerRecommendations.ts",
    {
      "server-only": {},
      "@/lib/api/request": {
        apiRequest: async (url, options = {}) => {
          calls.push([url, options.method ?? "GET", options.data]);
          return { status: true };
        },
      },
    },
  );
  await api.list({ crop_id: 3 });
  await api.options();
  await api.show(42);
  await api.create({ crop_id: 3 });
  await api.update(42, { crop_id: 3 });
  await api.delete(42);
  for (const action of [
    "verify",
    "unverify",
    "activate",
    "deactivate",
    "duplicate",
  ])
    await api.run(42, action);
  same(
    calls.map(([url, method]) => [url, method]),
    [
      ["/admin/fertilizer-recommendations", "GET"],
      ["/admin/fertilizer-recommendations/options", "GET"],
      ["/admin/fertilizer-recommendations/42", "GET"],
      ["/admin/fertilizer-recommendations", "POST"],
      ["/admin/fertilizer-recommendations/42", "PUT"],
      ["/admin/fertilizer-recommendations/42", "DELETE"],
      ["/admin/fertilizer-recommendations/42/verify", "POST"],
      ["/admin/fertilizer-recommendations/42/unverify", "POST"],
      ["/admin/fertilizer-recommendations/42/activate", "POST"],
      ["/admin/fertilizer-recommendations/42/deactivate", "POST"],
      ["/admin/fertilizer-recommendations/42/duplicate", "POST"],
    ],
  );
  assert.equal(
    calls.slice(6).every(([, , data]) => data === undefined),
    true,
  );
});

test("actions: save allowlists the contract, varieties come from the active crop varieties", async () => {
  const sent = [],
    listed = [];
  const actions = load("src/actions/admin/fertilizerRecommendations.ts", {
    "next/cache": { revalidatePath() {} },
    "next-intl/server": { getTranslations: async () => t },
    "@/lib/auth/dal": { requireAdmin: async () => ({}) },
    "@/lib/apis/admin/fertilizerRecommendations": {
      fertilizerRecommendationsAPI: {
        create: async (data) => {
          sent.push(data);
          return { status: true, message: "Created.", data: record };
        },
        update: async () => ({ status: true, data: record }),
      },
    },
    "@/lib/apis/admin/cropVarieties": {
      cropVarietiesAPI: {
        list: async (params) => {
          listed.push(params);
          return {
            status: true,
            message: "ok",
            data: [{ id: 5, name: "HD 2967", slug: "hd-2967" }],
          };
        },
      },
    },
    "@/lib/api/handleActionError": {
      handleActionError: async () => ({ success: false, message: "Failed" }),
    },
  });
  const payload = helpers.toPayload(values([row("N", "0")]), options);
  const result = await actions.saveFertilizerRecommendation(null, {
    ...payload,
    is_active: true,
    nutrients: [{ ...payload.nutrients[0], soil_status: "general" }],
  });
  assert.equal(result.success, true);
  same(sent, [payload]);
  same(await actions.loadRecommendationVarieties(3), {
    success: true,
    message: "ok",
    data: [{ id: 5, name: "HD 2967" }],
  });
  same(listed, [{ crop_id: 3, status: 1, per_page: 100 }]);
  assert.equal((await actions.loadRecommendationVarieties(0)).success, false);
  assert.equal(
    (await actions.runFertilizerRecommendationAction(42, "publish")).success,
    false,
  );
});

test("English and Hindi messages match, compile and keep their placeholders", () => {
  const { IntlMessageFormat } = require("intl-messageformat");
  const [en, hi] = ["en", "hi"].map((locale) =>
    JSON.parse(fs.readFileSync(`src/messages/${locale}.json`, "utf8")),
  );
  const flatten = (object, prefix = "") =>
    Object.entries(object).flatMap(([key, value]) =>
      typeof value === "object"
        ? flatten(value, `${prefix}${key}.`)
        : [[prefix + key, value]],
    );
  const hindi = new Map(flatten(hi.fertilizerRecommendations));
  const english = flatten(en.fertilizerRecommendations);
  assert.equal(hindi.size, english.length);
  for (const [key, value] of english) {
    assert.equal(typeof hindi.get(key), "string", key);
    /** Argument names from the parsed message, plural branches included. */
    const names = (message) => {
      const found = new Set();
      const walk = (nodes) =>
        nodes.forEach((node) => {
          if (node.value && typeof node.value === "string" && node.type !== 0)
            found.add(node.value);
          Object.values(node.options ?? {}).forEach((o) => walk(o.value));
          if (Array.isArray(node.children)) walk(node.children);
        });
      walk(new IntlMessageFormat(message, "en").getAst());
      return [...found].sort();
    };
    same(names(hindi.get(key)), names(value), key);
    new IntlMessageFormat(value, "en");
    new IntlMessageFormat(hindi.get(key), "hi");
  }
  assert.ok(en.sidebar.items.fertilizerRecommendations);
  assert.ok(hi.sidebar.items.fertilizerRecommendations);
});
