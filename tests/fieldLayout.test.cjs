const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

const base = "src/app/[locale]/(account)/account/(protected)/";
const shared = base + "_components/smart-actions/field-layout-spacing/";
const adapterDir =
  base + "crop-timeline/_components/smart-actions/field-layout-spacing/";
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => {
  for (let i = 0; i < 8; i++) await tick();
};
/** Plain copies: values made inside the sandbox have other prototypes. */
const plain = (value) => JSON.parse(JSON.stringify(value));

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

/** A tiny hook runtime: state, refs and effects; each render is called by the test. */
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
      slots[i] ??= { value: initial };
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
function text(tree) {
  if (tree == null || typeof tree === "boolean") return "";
  if (typeof tree !== "object") return String(tree);
  if (Array.isArray(tree)) return tree.map(text).join("");
  return text(tree.props?.children);
}
/** Renders function components inside a tree (the schematic's own drawings). */
function expand(tree) {
  if (!tree || typeof tree !== "object") return tree;
  if (Array.isArray(tree)) return tree.map(expand);
  if (typeof tree.type === "function") return expand(tree.type(tree.props));
  return {
    ...tree,
    props: { ...tree.props, children: expand(tree.props?.children) },
  };
}
const find = (tree, type) => nodes(tree).filter((node) => node.type === type);
const translator = (key, params) =>
  params ? `${key}:${JSON.stringify(params)}` : key;
const translate = () => translator;
const icons = new Proxy({}, { get: (_, name) => name });

const units = () => load(shared + "layoutUnits.ts");
const form = () =>
  load(shared + "fieldLayoutForm.ts", { "./layoutUnits": units() });

function field(key, overrides = {}) {
  return {
    key,
    label: `Label ${key}`,
    label_alt: `लेबल ${key}`,
    type: "number",
    canonical_unit: "m",
    display_unit: "cm",
    unit_label: "cm",
    required: true,
    required_when: null,
    default: null,
    min: 0.000001,
    max: 1000000,
    choices: [],
    ...overrides,
  };
}
function layout(id, overrides = {}) {
  return {
    id,
    layout_type: "individual_row",
    title: `Layout ${id}`,
    title_alt: `लेआउट ${id}`,
    description: null,
    important_considerations: null,
    reference_note: null,
    environment_label: null,
    is_method_specific: false,
    is_available: true,
    unavailable_label: null,
    configuration: { row_spacing_m: 0.225, plant_spacing_m: 0.1 },
    fields: [field("row_spacing_m"), field("plant_spacing_m")],
    preview_group: "rows",
    summary_label: "Row Spacing: 22.5 cm · Plant Spacing: 10 cm",
    ...overrides,
  };
}
function payload(overrides = {}) {
  return {
    permissions: { can_edit: true, read_only_message: null },
    requires_sowing_method: false,
    sowing_method: {
      code: "line_sowing",
      title: "Line Sowing",
      title_alt: "कतार बुवाई",
      is_available: true,
    },
    sowing_method_activity_id: 8,
    layouts: [1, 2, 3, 4, 5, 6, 7].map((id) => layout(id)),
    plan: null,
    empty_reason: null,
    notes_max_length: 1000,
    ...overrides,
  };
}
const estimate = (label) => ({
  calculation_result: {
    status: "estimated",
    result_type: "planting_positions",
    values: { planting_positions: 1 },
    area_sqm: "10000",
    calculation_version: 1,
  },
  summary_label: "Row Spacing: 22.5 cm",
  estimate_label: label,
  estimate_note: null,
});
function plan(overrides = {}) {
  return {
    ...estimate("≈ 444,444 planting positions"),
    id: 3,
    crop_field_layout_id: 2,
    layout_type: "individual_row",
    layout_title: "Layout 2",
    configuration: { row_spacing_m: 0.225, plant_spacing_m: 0.1 },
    notes: null,
    revision: 1,
    is_customized: false,
    is_stale: false,
    stale_reasons: [],
    template_changed: false,
    saved_at_label: "24 Nov 2026",
    ...overrides,
  };
}

test("units convert between metres and the display unit without float noise", () => {
  const { toDisplay, toCanonical } = units();
  assert.equal(toDisplay(0.225, "cm"), 22.5);
  assert.equal(toCanonical(22.5, "cm"), 0.225);
  assert.equal(toDisplay(0.1, "cm"), 10);
  assert.equal(toCanonical(10, "cm"), 0.1);
  assert.equal(toDisplay(6, "m"), 6);
  assert.equal(toCanonical(6, "m"), 6);
  assert.equal(toDisplay(4, "count"), 4);
  assert.equal(toCanonical(toDisplay(0.375, "cm"), "cm"), 0.375);
});

test("the form keeps only the fields that apply and sends metres", () => {
  const helpers = form();
  const beds = layout(9, {
    fields: [
      field("bed_width_m"),
      field("path_width_m", { min: 0 }),
      field("rows_per_bed", {
        type: "integer",
        canonical_unit: "count",
        display_unit: "count",
        unit_label: null,
        min: 2,
        max: 65535,
      }),
      field("planting_pattern", {
        type: "select",
        canonical_unit: null,
        display_unit: null,
        unit_label: null,
        required: false,
        default: "individual_plants",
        min: null,
        max: null,
        choices: [
          { value: "individual_plants", label: "Individual plants" },
          { value: "continuous_row", label: "Continuous row" },
        ],
      }),
      field("plant_spacing_m", {
        required: false,
        required_when: { planting_pattern: "individual_plants" },
      }),
    ],
    configuration: { bed_width_m: 1.2, path_width_m: 0.3, rows_per_bed: 2 },
  });
  const values = helpers.formValues(beds.fields, beds.configuration);
  assert.deepEqual(plain(values), {
    bed_width_m: "120",
    path_width_m: "30",
    rows_per_bed: "2",
    planting_pattern: "individual_plants",
    plant_spacing_m: "",
  });
  // Plant spacing applies to individual plants, and is then required.
  assert.deepEqual(plain(helpers.valueProblems(beds.fields, values)), {
    plant_spacing_m: { key: "required" },
  });
  const continuous = {
    ...values,
    planting_pattern: "continuous_row",
    plant_spacing_m: "10",
  };
  assert.deepEqual(
    plain(
      helpers.visibleFields(beds.fields, continuous).map((item) => item.key),
    ),
    ["bed_width_m", "path_width_m", "rows_per_bed", "planting_pattern"],
  );
  // Never an extra key: hidden fields are not sent.
  assert.deepEqual(
    plain(helpers.layoutConfiguration(beds.fields, continuous)),
    {
      bed_width_m: 1.2,
      path_width_m: 0.3,
      rows_per_bed: 2,
      planting_pattern: "continuous_row",
    },
  );

  const problem = (key, value) =>
    plain(
      helpers.valueProblem(
        beds.fields.find((item) => item.key === key),
        { ...values, [key]: value },
      ),
    );
  assert.deepEqual(problem("bed_width_m", "0"), { key: "positive" });
  assert.deepEqual(problem("bed_width_m", "abc"), { key: "number" });
  assert.equal(problem("path_width_m", "0"), null);
  assert.deepEqual(problem("rows_per_bed", "2.5"), { key: "whole" });
  assert.deepEqual(problem("rows_per_bed", "1"), { key: "min", limit: 2 });

  assert.deepEqual(plain(helpers.previewDistances(beds.fields, values)), [
    "120 cm",
    "30 cm",
  ]);
  assert.equal(
    helpers.isContinuous(layout(1, { fields: [field("row_spacing_m")] })),
    true,
  );
  assert.equal(helpers.isContinuous(layout(1)), false);
  assert.equal(helpers.sameValues({ a: "1" }, { a: "1", b: "" }), true);
  assert.equal(helpers.sameValues({ a: "1" }, { a: "2" }), false);
});

test("the grid shows the first five layouts the farmer can pick and keeps the chosen one in view", () => {
  const { gridLayouts } = form();
  const list = [1, 2, 3, 4, 5, 6, 7].map((id) =>
    layout(id, id === 3 ? { is_available: false } : {}),
  );
  const ids = (chosen) => [...gridLayouts(list, chosen)].map((card) => card.id);
  assert.deepEqual(ids(null), [1, 2, 4, 5, 6]);
  assert.deepEqual(ids(list[6]), [1, 2, 4, 5, 7]);
  assert.deepEqual(ids(list[1]), [1, 2, 4, 5, 6]);
  // A saved layout that no longer fits stays in view.
  const retired = layout(9, { is_available: false });
  assert.equal([...gridLayouts(list.slice(0, 2), retired)].at(-1).id, 9);
});

function content(props = {}) {
  const Content = load(shared + "FieldLayoutContent.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "../../../crops/_components/CropUi": { CropNotice: "CropNotice" },
    "./FieldLayoutConfigForm": "FieldLayoutConfigForm",
    "./FieldLayoutGrid": "FieldLayoutGrid",
    "./FieldLayoutMethodBar": "FieldLayoutMethodBar",
    "./FieldLayoutMethodRequired": "FieldLayoutMethodRequired",
    "./FieldLayoutPreview": "FieldLayoutPreview",
    "./fieldLayoutForm": form(),
    "./layoutUnits": units(),
  }).default;
  return Content({
    data: payload(),
    layoutId: null,
    values: {},
    notes: "",
    estimate: null,
    estimateState: "choose",
    serverErrors: {},
    busy: false,
    onChoose: () => {},
    onMore: () => {},
    onValue: () => {},
    onReset: () => {},
    onNotes: () => {},
    onSowingMethod: () => {},
    onClose: () => {},
    ...props,
  });
}

test("without a sowing method the dialog asks for it first; a finished crop just says nothing was saved", () => {
  const opened = [];
  const required = content({
    data: payload({
      requires_sowing_method: true,
      sowing_method: null,
      layouts: [],
    }),
    onSowingMethod: () => opened.push("sowing"),
  });
  assert.equal(required.type, "FieldLayoutMethodRequired");
  required.props.onSowingMethod();
  assert.deepEqual(opened, ["sowing"]);

  const readOnly = content({
    data: payload({
      requires_sowing_method: true,
      sowing_method: null,
      permissions: { can_edit: false, read_only_message: "View only." },
    }),
  });
  assert.equal(readOnly.type, "CropNotice");
  assert.equal(text(readOnly), "noPlan");
});

test("the planner shows the method bar, five cards and More, the form and the server estimate", () => {
  let tree = content({
    layoutId: 7,
    values: { row_spacing_m: "22.5", plant_spacing_m: "10" },
  });
  const bar = find(tree, "FieldLayoutMethodBar")[0];
  assert.equal(bar.props.method.code, "line_sowing");
  assert.equal(typeof bar.props.onChange, "function");
  assert.match(text(tree), /question.*questionOther/);
  const grid = find(tree, "FieldLayoutGrid")[0];
  assert.deepEqual(
    [...grid.props.cards].map((card) => card.id),
    [1, 2, 3, 4, 7],
  );
  assert.equal(typeof grid.props.onMore, "function");
  const config = find(tree, "FieldLayoutConfigForm")[0];
  assert.equal(config.props.layout.id, 7);
  assert.deepEqual(plain(config.props.recommended), {
    row_spacing_m: "22.5",
    plant_spacing_m: "10",
  });
  const preview = find(tree, "FieldLayoutPreview")[0];
  assert.deepEqual(plain(preview.props.distances), ["22.5 cm", "10 cm"]);
  assert.equal(preview.props.continuous, false);
  assert.equal(find(tree, "textarea")[0].props.maxLength, 1000);

  // Five layouts or fewer fit the grid: no More tile.
  tree = content({
    data: payload({ layouts: [1, 2, 3].map((id) => layout(id)) }),
  });
  assert.equal(find(tree, "FieldLayoutGrid")[0].props.onMore, undefined);
});

test("a stale plan asks for a review, a changed master is noted, and no fitting layout shows the reason", () => {
  let tree = content({
    data: payload({
      plan: plan({
        is_stale: true,
        stale_reasons: ["Sowing method changed", "Crop area changed"],
        template_changed: true,
      }),
    }),
    layoutId: 2,
  });
  assert.match(
    text(tree),
    /reviewNeeded:\{"reasons":"Sowing method changed, Crop area changed"\}/,
  );
  assert.match(text(tree), /templateChanged/);

  tree = content({
    data: payload({
      layouts: [],
      empty_reason: "No field layouts are set up yet.",
    }),
  });
  assert.equal(find(tree, "FieldLayoutGrid").length, 0);
  assert.match(text(tree), /No field layouts are set up yet\./);
  assert.equal(
    typeof find(tree, "FieldLayoutMethodBar")[0].props.onChange,
    "function",
  );
});

test("a read-only crop shows its plan without Change, More or editing", () => {
  const tree = content({
    data: payload({
      permissions: { can_edit: false, read_only_message: "View only." },
      plan: plan(),
    }),
    layoutId: 2,
  });
  assert.equal(find(tree, "FieldLayoutMethodBar")[0].props.onChange, undefined);
  const grid = find(tree, "FieldLayoutGrid")[0];
  assert.equal(grid.props.disabled, true);
  assert.equal(grid.props.onMore, undefined);
  assert.equal(find(tree, "FieldLayoutConfigForm")[0].props.disabled, true);
  assert.equal(find(tree, "textarea")[0].props.disabled, true);
});

test("the cards are one radio group with arrow keys; More Layouts is a plain button", () => {
  const runtime = hooks();
  const Grid = load(shared + "FieldLayoutGrid.tsx", {
    react: runtime.react,
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "./FieldLayoutCard": "FieldLayoutCard",
  }).default;
  const chosen = [];
  const cards = [1, 2, 3, 4].map((id) =>
    layout(id, id === 3 ? { is_available: false } : {}),
  );
  const tree = runtime.render(Grid, {
    cards,
    choice: 2,
    labelledBy: "question",
    disabled: false,
    onChoose: (id) => chosen.push(id),
    onMore: () => chosen.push("more"),
  });
  assert.equal(tree.props.role, "radiogroup");
  // One card a row on phones, then two and three: long layout titles stay readable.
  assert.match(
    tree.props.className,
    /grid gap-3 sm:grid-cols-2 lg:grid-cols-3/,
  );
  const rendered = find(tree, "FieldLayoutCard");
  assert.deepEqual(
    rendered.map((card) => [card.props.selected, card.props.tabIndex]),
    [
      [false, -1],
      [true, 0],
      [false, -1],
      [false, -1],
    ],
  );
  rendered[1].props.onKeyDown({ key: "ArrowRight", preventDefault() {} });
  const more = find(tree, "button")[0];
  assert.equal(more.props.role, undefined);
  more.props.onClick();
  assert.deepEqual(chosen, [4, "more"]);
});

test("a card is a radio with both titles and an environment label; a layout that no longer fits ignores clicks", () => {
  const Card = load(shared + "FieldLayoutCard.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "./FieldLayoutSchematic": "FieldLayoutSchematic",
    "./fieldLayoutForm": form(),
  }).default;
  const chosen = [];
  const props = {
    selected: true,
    disabled: false,
    tabIndex: 0,
    buttonRef: null,
    onChoose: () => chosen.push(1),
    onKeyDown: () => {},
  };
  const card = Card({
    ...props,
    layout: layout(1, { environment_label: "Polyhouse · Hydroponics" }),
  });
  assert.equal(card.props.role, "radio");
  assert.equal(card.props["aria-checked"], true);
  assert.match(text(card), /Layout 1.*लेआउट 1.*Polyhouse · Hydroponics/);
  assert.equal(find(card, "FieldLayoutSchematic")[0].props.compact, true);
  card.props.onClick();
  const retired = Card({
    ...props,
    layout: layout(2, {
      is_available: false,
      unavailable_label: "No longer available",
    }),
  });
  assert.equal(retired.props["aria-disabled"], true);
  assert.match(text(retired), /No longer available/);
  retired.props.onClick();
  assert.deepEqual(chosen, [1]);
});

test("More Layouts searches both titles and greys out layouts that cannot be picked", () => {
  const List = load(shared + "FieldLayoutMoreList.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "./FieldLayoutSchematic": "FieldLayoutSchematic",
    "./fieldLayoutForm": form(),
  }).default;
  const layouts = [
    layout(1, { title: "Continuous Rows", title_alt: "लगातार कतारें" }),
    layout(2, {
      title: "Raised Bed",
      title_alt: "उठी क्यारी",
      is_available: false,
      unavailable_label: "No longer available",
    }),
  ];
  const chosen = [];
  const render = (query) =>
    List({
      layouts,
      query,
      choice: null,
      onQuery: () => {},
      onChoose: (id) => chosen.push(id),
    });

  let radios = find(render(""), "input").filter(
    (input) => input.props.type === "radio",
  );
  assert.equal(radios.length, 2);
  assert.equal(radios[1].props.disabled, true);
  radios[0].props.onChange();
  assert.deepEqual(chosen, [1]);
  radios = find(render("क्यारी"), "input").filter(
    (input) => input.props.type === "radio",
  );
  assert.deepEqual(
    radios.map((radio) => radio.props.value),
    [2],
  );
  assert.match(text(render("zigzag")), /noMatch/);
});

test("the form has one input per registry field with its unit, the recommended value and inline errors", () => {
  const Form = load(shared + "FieldLayoutConfigForm.tsx", {
    "./layoutUnits": units(),
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
  }).default;
  const rows = layout(1);
  const resets = [];
  const tree = Form({
    layout: rows,
    fields: rows.fields,
    values: { row_spacing_m: "25", plant_spacing_m: "" },
    recommended: { row_spacing_m: "22.5", plant_spacing_m: "10" },
    problems: { plant_spacing_m: { key: "required" } },
    serverErrors: {},
    disabled: false,
    onChange: () => {},
    onReset: () => resets.push(1),
  });
  const inputs = find(tree, "input");
  assert.equal(inputs.length, 2);
  assert.equal(inputs[0].props.inputMode, "decimal");
  assert.equal(inputs[1].props["aria-invalid"], true);
  assert.match(text(tree), /recommended:\{"value":"22.5 cm"\}/);
  assert.match(text(tree), /errors\.required/);
  find(tree, "button")[0].props.onClick();
  assert.deepEqual(resets, [1]);

  const random = Form({
    ...tree.props,
    layout: layout(2, { fields: [], configuration: {} }),
    fields: [],
    values: {},
    recommended: {},
    problems: {},
    serverErrors: {},
    disabled: false,
    onChange: () => {},
    onReset: () => {},
  });
  assert.match(text(random), /noSpacing/);
  assert.equal(find(random, "input").length, 0);
});

test("the schematic draws rows, solid rows, grids and beds with the typed distances, and stays silent as a thumbnail", () => {
  const Schematic = load(shared + "FieldLayoutSchematic.tsx", {
    "next-intl": { useTranslations: translate },
  }).default;
  const draw = (props) => expand(Schematic({ group: "rows", ...props }));
  // Each plant is a sprout moved into place.
  const plants = (tree) =>
    nodes(tree).filter((node) =>
      node.props?.transform?.startsWith("translate("),
    );
  const rows = draw({ distances: ["22.5 cm", "10 cm"], label: "Rows" });
  assert.equal(rows.props.role, "img");
  assert.equal(rows.props["aria-label"], "Rows");
  assert.equal(plants(rows).length, 15);
  assert.match(text(rows), /22\.5 cm.*10 cm/);

  const solid = draw({ continuous: true, distances: ["22.5 cm"] });
  assert.equal(plants(solid).length, 0);
  assert.match(text(solid), /22\.5 cm/);

  // A thumbnail shows only the drawing (no label room), so it fills its card.
  const thumbnail = draw({ distances: ["22.5 cm"], compact: true });
  assert.equal(thumbnail.props["aria-hidden"], true);
  assert.equal(thumbnail.props.role, undefined);
  assert.equal(text(thumbnail), "");
  assert.notEqual(thumbnail.props.viewBox, rows.props.viewBox);
  assert.equal(thumbnail.props.className, "size-full");

  for (const group of ["grid", "beds", "supports", "units", "random"])
    assert.ok(plants(draw({ group })).length > 0, group);
  assert.match(text(draw({ group: "manual" })), /manualSchematic/);
});

test("the method-required screen opens Sowing / Planting Method, or explains why it cannot", () => {
  const Screen = load(shared + "FieldLayoutMethodRequired.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "../../../crops/_components/CropUi": {
      cropButton: "button",
      cropPrimary: "primary",
    },
  }).default;
  const calls = [];
  const tree = expand(
    Screen({
      onSowingMethod: () => calls.push("sowing"),
      onClose: () => calls.push("close"),
    }),
  );
  const buttons = find(tree, "button");
  assert.match(text(buttons[0]), /openSowingMethod/);
  buttons[0].props.onClick();
  buttons[1].props.onClick();
  assert.deepEqual(calls, ["sowing", "close"]);
  assert.match(text(tree), /requiredTitle.*requiredTitleOther/);
  assert.match(
    text(tree),
    /benefits\.filtered.*benefits\.spacing.*benefits\.accurate/,
  );
  assert.match(text(tree), /nextLocked/);

  const unavailable = expand(Screen({ onClose: () => {} }));
  assert.equal(find(unavailable, "button").length, 0);
  assert.match(text(unavailable), /noSowingAction/);
});

function dialogHarness({ loads, previews = [], saves = [] }) {
  const runtime = hooks();
  const timers = [];
  const calls = {
    loads: [],
    previews: [],
    saves: [],
    saved: [],
    toasts: [],
    closed: 0,
    opened: [],
  };
  const hook = load(
    adapterDir + "useFieldLayout.ts",
    {
      react: runtime.react,
      "next-intl": { useTranslations: translate },
      "react-hot-toast": { success: (message) => calls.toasts.push(message) },
      "@/actions/account/farm-crop-timeline": {
        getFieldLayoutSmartAction: async (id) => {
          calls.loads.push(id);
          return loads.shift();
        },
        previewFieldLayout: async (...args) => {
          calls.previews.push(plain(args));
          return previews.shift();
        },
        saveFieldLayout: async (...args) => {
          calls.saves.push(plain(args));
          return saves.shift();
        },
      },
      "../../../../_components/smart-actions/field-layout-spacing/fieldLayoutForm":
        form(),
    },
    {
      // The preview waits for the farmer to stop typing; the test runs the timer itself.
      setTimeout: (fn) => timers.push(fn),
      clearTimeout: () => {},
    },
  );
  const Dialog = load(adapterDir + "FieldLayoutSmartActionDialog.tsx", {
    react: runtime.react,
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "../../../../crops/_components/CropConfirmDialog": "CropConfirmDialog",
    "../../../../crops/_components/CropUi": {
      CropNotice: "CropNotice",
      cropButton: "button",
      cropPrimary: "primary",
    },
    "../../../../_components/smart-actions/field-layout-spacing/FieldLayoutContent":
      "FieldLayoutContent",
    "../../../../_components/smart-actions/field-layout-spacing/FieldLayoutSkeleton":
      "FieldLayoutSkeleton",
    "../SmartActionShell": "SmartActionShell",
    "./FieldLayoutMoreDialog": "FieldLayoutMoreDialog",
    "./useFieldLayout": hook,
  }).default;
  const props = {
    action: { key: "field_layout_spacing", label: "Field Layout & Spacing" },
    activity: { id: 8, title: "Crop and Sowing Plan" },
    timeline: { crop: { name: "Wheat", farm: "Mall 9 Bigha" } },
    onClose: () => calls.closed++,
    onEditCrop: () => {},
    onSaved: (result) => calls.saved.push(result),
    onOpenAction: (...args) => calls.opened.push(args),
  };
  return {
    calls,
    /** Runs the latest pending preview timer. */
    runPreview: () => timers.pop()?.(),
    render: () => runtime.render(Dialog, props),
  };
}
const contentOf = (tree) => find(tree, "FieldLayoutContent")[0];
const footer = (tree) => nodes(tree.props.footer);
const saveButton = (tree) =>
  footer(tree).find(
    (node) => node.type === "button" && /^primary/.test(node.props.className),
  );
const loaded = (data) => ({ success: true, data, message: "" });

test("a new plan: pick a layout, the estimate comes from the server, and Save stores it once and stays open", async () => {
  const savedPayload = payload({ plan: plan() });
  const dialog = dialogHarness({
    loads: [loaded(payload())],
    previews: [
      {
        success: true,
        data: estimate("≈ 444,444 planting positions"),
        message: "",
      },
    ],
    saves: [
      {
        success: true,
        message: "Field layout saved.",
        data: {
          activity: { id: 8 },
          stats: {},
          current_stage_id: null,
          section: { key: "before_sowing", done_count: 0, total_count: 2 },
          field_layout: savedPayload,
        },
      },
    ],
  });
  let tree = dialog.render();
  assert.equal(tree.props.size, "xl");
  assert.equal(find(tree, "FieldLayoutSkeleton").length, 1);
  await settle();

  tree = dialog.render();
  let view = contentOf(tree).props;
  assert.equal(view.layoutId, null);
  assert.equal(view.estimateState, "choose");
  assert.equal(saveButton(tree).props.disabled, true);
  assert.match(
    saveButton(tree).props.className,
    /min-h-11 flex-1 sm:flex-none/,
  );

  view.onChoose(2);
  tree = dialog.render();
  view = contentOf(tree).props;
  assert.deepEqual(plain(view.values), {
    row_spacing_m: "22.5",
    plant_spacing_m: "10",
  });
  assert.equal(view.estimateState, "updating");
  assert.equal(saveButton(tree).props.disabled, false);

  dialog.runPreview();
  await settle();
  tree = dialog.render();
  assert.deepEqual(dialog.calls.previews, [
    [
      8,
      {
        crop_field_layout_id: 2,
        configuration: { row_spacing_m: 0.225, plant_spacing_m: 0.1 },
      },
    ],
  ]);
  assert.equal(contentOf(tree).props.estimateState, "ready");
  assert.equal(
    contentOf(tree).props.estimate.estimate_label,
    "≈ 444,444 planting positions",
  );

  saveButton(tree).props.onClick();
  await settle();
  tree = dialog.render();
  assert.deepEqual(dialog.calls.saves, [
    [
      8,
      {
        crop_field_layout_id: 2,
        configuration: { row_spacing_m: 0.225, plant_spacing_m: 0.1 },
        notes: null,
        revision: 0,
      },
    ],
  ]);
  assert.equal(dialog.calls.saved.length, 1);
  assert.deepEqual(dialog.calls.toasts, ["Field layout saved."]);
  assert.equal(dialog.calls.closed, 0);
  assert.equal(contentOf(tree).props.layoutId, 2);
  assert.equal(saveButton(tree).props.disabled, true);
});

test("a saved plan opens with its own values and estimate; an invalid value asks for a fix and never previews", async () => {
  const dialog = dialogHarness({ loads: [loaded(payload({ plan: plan() }))] });
  dialog.render();
  await settle();
  let tree = dialog.render();
  let view = contentOf(tree).props;
  assert.equal(view.layoutId, 2);
  assert.equal(view.estimateState, "ready");
  assert.equal(view.estimate.estimate_label, "≈ 444,444 planting positions");
  assert.equal(saveButton(tree).props.disabled, true);

  view.onValue("row_spacing_m", "");
  tree = dialog.render();
  assert.equal(contentOf(tree).props.estimateState, "invalid");
  assert.equal(saveButton(tree).props.disabled, true);
  assert.equal(dialog.runPreview(), undefined);
  assert.deepEqual(dialog.calls.previews, []);

  // A plan that needs a review can be saved again as it is.
  const stale = dialogHarness({
    loads: [
      loaded(
        payload({
          plan: plan({ is_stale: true, stale_reasons: ["Crop area changed"] }),
        }),
      ),
    ],
  });
  stale.render();
  await settle();
  assert.equal(saveButton(stale.render()).props.disabled, false);
});

test("a failed save keeps the form: field errors show inline, conflicts offer Reload", async () => {
  const dialog = dialogHarness({
    loads: [
      loaded(payload({ plan: plan() })),
      loaded(payload({ plan: plan() })),
    ],
    saves: [
      {
        success: false,
        message: "Validation failed.",
        errors: {
          "configuration.row_spacing_m": [
            "The configured rows do not fit within the bed width.",
          ],
        },
      },
      {
        success: false,
        message: "The field layout was changed on another screen.",
        errors: { reload: ["stale_revision"] },
      },
    ],
  });
  dialog.render();
  await settle();
  const attempt = async () => {
    let tree = dialog.render();
    contentOf(tree).props.onValue("row_spacing_m", "30");
    tree = dialog.render();
    saveButton(tree).props.onClick();
    await settle();
    tree = dialog.render();
    return {
      tree,
      notice: footer(tree).find((node) => node.type === "CropNotice"),
    };
  };

  let { tree, notice } = await attempt();
  assert.equal(
    contentOf(tree).props.serverErrors.row_spacing_m,
    "The configured rows do not fit within the bed width.",
  );
  assert.match(text(notice), /^fixValues tryAgain$/);
  assert.equal(contentOf(tree).props.values.row_spacing_m, "30");

  ({ tree, notice } = await attempt());
  assert.match(
    text(notice),
    /^conflict The field layout was changed on another screen\. reload$/,
  );
  find(notice, "button")[0].props.onClick();
  dialog.render();
  await settle();
  assert.deepEqual(dialog.calls.loads, [8, 8]);
  assert.equal(dialog.calls.saved.length, 0);
  assert.equal(dialog.calls.toasts.length, 0);
});

test("Sowing / Planting Method opens through the timeline, after asking about unsaved changes", async () => {
  const required = dialogHarness({
    loads: [
      loaded(
        payload({
          requires_sowing_method: true,
          sowing_method: null,
          layouts: [],
        }),
      ),
    ],
  });
  required.render();
  await settle();
  let tree = required.render();
  assert.equal(tree.props.footer, false);
  contentOf(tree).props.onSowingMethod();
  assert.deepEqual(required.calls.opened, [[8, "sowing_planting_method"]]);

  const none = dialogHarness({
    loads: [
      loaded(
        payload({
          requires_sowing_method: true,
          sowing_method: null,
          sowing_method_activity_id: null,
        }),
      ),
    ],
  });
  none.render();
  await settle();
  assert.equal(contentOf(none.render()).props.onSowingMethod, undefined);

  const planner = dialogHarness({ loads: [loaded(payload())] });
  planner.render();
  await settle();
  tree = planner.render();
  contentOf(tree).props.onChoose(3);
  tree = planner.render();
  contentOf(tree).props.onSowingMethod();
  tree = planner.render();
  const confirm = find(tree, "CropConfirmDialog")[0];
  assert.equal(confirm.props.alternativeLabel, "closeWithoutSaving");
  assert.deepEqual(planner.calls.opened, []);
  confirm.props.onAlternative();
  assert.deepEqual(planner.calls.opened, [[8, "sowing_planting_method"]]);
});

test("closing or switching layouts with unsaved changes asks first", async () => {
  const dialog = dialogHarness({ loads: [loaded(payload())] });
  dialog.render();
  await settle();
  let tree = dialog.render();
  // Nothing changed: Close closes.
  tree.props.onClose();
  assert.equal(dialog.calls.closed, 1);

  contentOf(tree).props.onChoose(1);
  tree = dialog.render();
  contentOf(tree).props.onValue("row_spacing_m", "30");
  tree = dialog.render();
  contentOf(tree).props.onChoose(4);
  tree = dialog.render();
  const switching = find(tree, "CropConfirmDialog")[0];
  assert.equal(switching.props.title, "switchTitle");
  switching.props.onConfirm();
  tree = dialog.render();
  assert.equal(contentOf(tree).props.layoutId, 4);
  assert.deepEqual(plain(contentOf(tree).props.values), {
    row_spacing_m: "22.5",
    plant_spacing_m: "10",
  });

  tree.props.onClose();
  tree = dialog.render();
  const closing = find(tree, "CropConfirmDialog")[0];
  assert.equal(closing.props.confirmLabel, "saveAndClose");
  closing.props.onAlternative();
  assert.equal(dialog.calls.closed, 2);
});

test("More Layouts opens as its own dialog and Select applies the layout without saving", async () => {
  const dialog = dialogHarness({ loads: [loaded(payload())] });
  dialog.render();
  await settle();
  let tree = dialog.render();
  contentOf(tree).props.onMore();
  tree = dialog.render();
  const more = find(tree, "FieldLayoutMoreDialog")[0];
  assert.equal(more.props.layouts.length, 7);
  more.props.onSelect(6);
  tree = dialog.render();
  assert.equal(find(tree, "FieldLayoutMoreDialog").length, 0);
  assert.equal(contentOf(tree).props.layoutId, 6);
  assert.deepEqual(dialog.calls.saves, []);
});

test("the new files fetch nothing themselves, use theme tokens and logical properties, and the shared content knows no timeline", () => {
  const files = [shared, adapterDir].flatMap((dir) =>
    fs.readdirSync(dir).map((name) => path.join(dir, name)),
  );
  assert.equal(files.length, 15);
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, file);
    assert.doesNotMatch(
      source,
      /\b(ml|mr|pl|pr|left|right)-\d|text-(left|right)\b|border-[lr]-|rounded-[lr]-/,
      file,
    );
    assert.doesNotMatch(source, /\bfetch\(|axios/, file);
  }
  for (const name of fs.readdirSync(shared))
    assert.doesNotMatch(
      fs.readFileSync(shared + name, "utf8"),
      /@\/actions|TimelineActivity|CropTimelineData|@headlessui/,
      name,
    );
  // Usage is recorded by the backend's save; the frontend never marks anything used or done.
  assert.doesNotMatch(
    fs.readFileSync(adapterDir + "useFieldLayout.ts", "utf8") +
      fs.readFileSync(adapterDir + "FieldLayoutSmartActionDialog.tsx", "utf8"),
    /recordUse|markUsed|\/use\b|complete/,
  );
});

test("version-two density fixtures render registry editability, defaults, structure counts and server estimates", () => {
  const Config = load(shared + "FieldLayoutConfigForm.tsx", {
    "./layoutUnits": units(),
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
  }).default;
  const Preview = load(shared + "FieldLayoutPreview.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "./FieldLayoutSchematic": "Schematic",
  }).default;
  for (const type of [
    "random_distribution",
    "continuous_row",
    "pole_based",
    "grow_bag",
  ]) {
    const fixture = JSON.parse(
      fs.readFileSync(
        `docs/seeds-changes/seed-density-${type}-example.json`,
        "utf8",
      ),
    );
    const choice = fixture.get.data.layouts[0];
    const values = form().formValues(choice.fields, choice.configuration),
      changes = [];
    const tree = Config({
      layout: choice,
      fields: form().visibleFields(choice.fields, values),
      values,
      recommended: values,
      problems: {},
      serverErrors: {},
      disabled: false,
      onChange: (...args) => changes.push(args),
      onReset() {},
    });
    for (const field of choice.fields.filter(
      (field) => field.editable === false,
    ))
      assert.equal(
        nodes(tree).some(
          (node) => node.props?.id === `field-layout-${field.key}`,
        ),
        false,
        `${type}:${field.key}`,
      );
    const usable = choice.fields.find(
      (field) => field.key === "usable_area_pct",
    );
    if (usable) {
      assert.equal(values.usable_area_pct, "100");
      const slider = nodes(tree).find(
        (node) => node.type === "input" && node.props.type === "range",
      );
      assert.equal(slider.props.min, 1);
      assert.equal(slider.props.max, 100);
      slider.props.onChange({ target: { value: "75" } });
      assert.deepEqual(changes.at(-1), ["usable_area_pct", "75"]);
    }
    if (type === "grow_bag") {
      assert.ok(
        choice.fields.some(
          (field) => field.key === "container_count" && field.editable,
        ),
      );
      assert.equal(
        nodes(tree).some(
          (node) => node.props?.id === "field-layout-container_count",
        ),
        true,
      );
    }
    const estimate = fixture.preview_response.data;
    assert.equal(estimate.calculation_result.calculation_version, 2);
    const preview = Preview({
      layout: choice,
      continuous: form().isContinuous(choice, values),
      distances: [],
      state: "ready",
      estimate,
    });
    assert.ok(text(preview).includes(estimate.estimate_label));
    if (type === "continuous_row")
      assert.equal(form().isContinuous(choice, values), true);
  }
});

test("usable planting area enforces its actual percentage minimum", () => {
  const fixture = require("../docs/seeds-changes/seed-density-random_distribution-example.json");
  const usable = fixture.get.data.layouts
    .find((item) => item.layout_type === "random_distribution")
    .fields.find((item) => item.key === "usable_area_pct");
  assert.deepEqual(
    plain(form().valueProblem(usable, { usable_area_pct: "0.5" })),
    { key: "min", limit: 1 },
  );
  assert.equal(form().valueProblem(usable, { usable_area_pct: "1" }), null);
});

test("resetting an accepted plan preserves read-only density after a master update", async () => {
  const fixture = require("../docs/seeds-changes/seed-density-random_distribution-example.json");
  const data = plain(fixture.get.data);
  const accepted = plain(fixture.save_response.data.field_layout.plan);
  const choice = data.layouts.find(
    (item) => item.layout_type === "random_distribution",
  );
  data.plan = accepted;
  choice.configuration.units_per_m2 = 999;
  choice.configuration.gap_filling_pct = 50;
  const dialog = dialogHarness({ loads: [loaded(data)] });
  dialog.render();
  await settle();
  let tree = dialog.render();
  const original = plain(contentOf(tree).props.values);
  contentOf(tree).props.onValue("usable_area_pct", "75");
  tree = dialog.render();
  contentOf(tree).props.onReset();
  tree = dialog.render();
  assert.equal(
    contentOf(tree).props.values.units_per_m2,
    original.units_per_m2,
  );
  assert.equal(
    contentOf(tree).props.values.gap_filling_pct,
    original.gap_filling_pct,
  );
  assert.equal(contentOf(tree).props.values.usable_area_pct, "100");
  contentOf(tree).props.onValue("units_per_m2", "123");
  assert.equal(
    contentOf(dialog.render()).props.values.units_per_m2,
    original.units_per_m2,
  );
});
