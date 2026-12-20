// The farmer Soil Report: the timeline card, the full report dialog and its
// sections, rendered from the API's example responses.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

const base = "src/app/[locale]/(account)/account/(protected)/";
const shared = base + "_components/smart-actions/soil-report/";
const dialogFile =
  base +
  "crop-timeline/_components/smart-actions/soil-report/SoilReportSmartActionDialog.tsx";
const examples = "docs/soil-report/v5/examples/";
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => {
  for (let i = 0; i < 8; i++) await tick();
};
const clone = (value) => JSON.parse(JSON.stringify(value));
const example = (name) =>
  JSON.parse(fs.readFileSync(`${examples}${name}.json`, "utf8")).data;
const summaryExample = () =>
  JSON.parse(fs.readFileSync(`${examples}timeline_activity.json`, "utf8"))
    .soil_report_summary;

/** Transpiles a module and runs it with `resolve(name)` for every import. */
function load(file, resolve, globals = {}) {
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
    require: (name) => {
      if (name === "react/jsx-runtime") return jsx;
      const value = resolve(name);
      if (value === undefined)
        throw Error(`Unexpected dependency ${name} in ${file}`);
      return value;
    },
  });
  return mod.exports;
}

const translator = (key, params) =>
  params ? `${key}:${JSON.stringify(params)}` : key;
const intl = { useTranslations: () => translator };
const icons = new Proxy({}, { get: (_, name) => name });
const cropUi = {
  CropNotice: "CropNotice",
  cropButton: "button",
  cropPrimary: "primary",
};

/** The shared Soil Report components, each with its real siblings. */
const sharedModules = new Map();
function loadShared(name) {
  if (!sharedModules.has(name))
    sharedModules.set(
      name,
      load(path.posix.join(shared, `${name}.tsx`), (dep) => {
        if (dep === "react") return { useId: () => "id", Fragment: "Fragment" };
        if (dep === "next-intl") return intl;
        if (dep === "@/icons") return icons;
        if (dep === "../../../crops/_components/CropUi") return cropUi;
        if (dep.startsWith("./")) return loadShared(dep.slice(2));
        return undefined;
      }),
    );
  return sharedModules.get(name);
}

/** Renders every function component down to host elements. */
function expand(node) {
  if (Array.isArray(node)) return node.map(expand);
  if (!node || typeof node !== "object") return node;
  if (typeof node.type === "function") return expand(node.type(node.props));
  if (node.props?.children === undefined) return node;
  return {
    ...node,
    props: { ...node.props, children: expand(node.props.children) },
  };
}
function nodes(tree) {
  return !tree || typeof tree !== "object"
    ? []
    : Array.isArray(tree)
      ? tree.flatMap(nodes)
      : [tree, ...nodes(tree.props?.children)];
}
const all = (tree, test) => nodes(tree).filter(test);
const byType = (tree, type) => all(tree, (node) => node.type === type);
const textOf = (tree) =>
  tree === null || tree === undefined || typeof tree === "boolean"
    ? ""
    : typeof tree !== "object"
      ? String(tree)
      : Array.isArray(tree)
        ? tree.map(textOf).join("")
        : textOf(tree.props?.children);
const withData = (tree, name, value) =>
  all(tree, (node) => node.props?.[`data-${name}`] === value);

function renderCard(summary, onOpen = () => {}) {
  const Card = loadShared("SoilReportSummaryCard").default;
  return expand(Card({ summary, onOpen }));
}
function renderReport(report, openers = {}) {
  const Content = loadShared("SoilReportContent").default;
  return expand(Content({ report, openers }));
}
const headings = (tree) => byType(tree, "h3").map(textOf);
/** The section under a heading. */
const section = (tree, heading) =>
  byType(tree, "section").find(
    (node) => textOf(byType(node, "h3")[0]) === heading,
  );

// ---------------------------------------------------------------- the card

test("the card shows the title, update date, sentence, four counts, the first step and the button", () => {
  const summary = summaryExample();
  let opened = 0;
  const tree = renderCard(summary, () => opened++);
  const text = textOf(tree);
  assert.match(text, /^title/);
  // The example's update date is when it was generated: read it, then check its shape.
  assert.match(summary.updated_at.label, /^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
  assert.ok(
    text.includes(
      `updated:${JSON.stringify({ date: summary.updated_at.label })}`,
    ),
  );
  assert.match(text, /Built from your soil test and field assessment\./);
  // Four counts in order, each with its word.
  const counts = byType(tree, "ul")
    .find((list) => textOf(list).includes("countProblems"))
    .props.children.map(textOf);
  assert.deepEqual(clone(counts), [
    "3countProblems",
    "3countTreatments",
    "3countNutrients",
    "3countTestValues",
  ]);
  // The first step, in an amber box after "First:".
  const first = byType(tree, "p").find((node) =>
    textOf(node).startsWith("first"),
  );
  assert.equal(textOf(first), "first Make drainage channels");
  assert.match(first.props.className, /bg-warning-50/);
  // The button opens the full report.
  const button = byType(tree, "button")[0];
  assert.match(textOf(button), /viewFull/);
  button.props.onClick();
  assert.equal(opened, 1);
});

test("evidence chips: done green with a tick, pending muted with a dashed ring, uploaded says so", () => {
  const summary = summaryExample();
  const done = renderCard(summary);
  const chips = all(done, (node) => "data-done" in (node.props ?? {}));
  assert.deepEqual(
    chips.map((chip) => [chip.props["data-done"], textOf(chip)]),
    [
      [true, 'assessmentDone:{"date":"2 Dec 2026"}'],
      [true, 'testDone:{"date":"10 Dec 2026"}'],
    ],
  );
  assert.match(chips[0].props.className, /bg-success-50/);
  assert.equal(byType(chips[0], "CheckLineIcon").length, 1);

  const pending = renderCard({
    ...summary,
    evidence: {
      assessment: {
        ...summary.evidence.assessment,
        done: false,
        label: null,
        date_source: null,
      },
      soil_test: {
        ...summary.evidence.soil_test,
        date_source: "uploaded",
        label: "12 Dec 2026",
      },
    },
  });
  const [assessment, test] = all(
    pending,
    (node) => "data-done" in (node.props ?? {}),
  );
  assert.equal(assessment.props["data-done"], false);
  assert.equal(textOf(assessment), "assessmentPending");
  assert.match(assessment.props.className, /bg-gray-50/);
  const ring = byType(assessment, "span")[0];
  assert.match(ring.props.className, /border-dashed/);
  assert.equal(ring.props["aria-hidden"], "true");
  assert.equal(textOf(test), 'testUploaded:{"date":"12 Dec 2026"}');
  assert.equal(byType(test, "CheckLineIcon").length, 1);
});

test("null counts show a dash and a missing first step or update date hides it", () => {
  const tree = renderCard({
    ...summaryExample(),
    basis: "test",
    counts: { problems: null, treatments: 0, nutrients: 3, test_values: null },
    first_action: null,
    updated_at: null,
  });
  const counts = byType(tree, "ul")
    .find((list) => textOf(list).includes("countProblems"))
    .props.children.map(textOf);
  assert.deepEqual(clone(counts), [
    "—countProblems",
    "0countTreatments",
    "3countNutrients",
    "—countTestValues",
  ]);
  const text = textOf(tree);
  assert.doesNotMatch(text, /first/);
  assert.doesNotMatch(text, /updated/);
});

// ---------------------------------------------------------------- the report

const sectionOrder = [
  "todoHeading",
  "assessmentHeading",
  "soilTestHeading",
  "problemsHeading",
  "fertilizerHeading",
  "nextHeading",
];
const openers = () => {
  const calls = [];
  return {
    calls,
    value: {
      soil_assessment: () => calls.push("soil_assessment"),
      soil_test: () => calls.push("soil_test"),
    },
  };
};

test("every example renders its sections in order, from context and basis to the technical details", () => {
  for (const name of [
    "both",
    "test",
    "assessment",
    "none",
    "no_recommendation",
  ]) {
    const report = example(name);
    const tree = renderReport(report, openers().value);
    assert.deepEqual(headings(tree), sectionOrder, name);
    const text = textOf(tree);
    // Context first: crop, then variety · season · place · area.
    assert.ok(text.startsWith("Wheat"), name);
    assert.match(
      text,
      /HD 2967 · Rabi · Test village, Jaipur, Rajasthan · area:\{"value":"1","unit":"Hectare"\}/,
    );
    // The basis banner: green for both, amber otherwise.
    const [banner] = all(
      tree,
      (node) =>
        node.props?.["data-basis"] === report.basis.code && node.type === "div",
    );
    assert.match(
      banner.props.className,
      report.basis.code === "both" ? /bg-success-50/ : /bg-warning-50/,
      name,
    );
    assert.equal(textOf(banner), report.basis.label + report.basis.sentence);
    // What to do: numbered, title and subtitle from the API.
    const steps = byType(byType(tree, "ol")[0], "li");
    assert.deepEqual(
      steps.map(textOf),
      report.todo.map(
        (item, index) => `${index + 1}${item.title}${item.subtitle}`,
      ),
      name,
    );
    // Technical details: collapsed, after the sections.
    const details = byType(tree, "details")[0];
    assert.equal(details.props.open, undefined);
    assert.match(textOf(byType(details, "summary")[0]), /technicalHeading/);
    assert.equal(
      byType(details, "tr").length,
      report.technical.length ? report.technical.length + 1 : 0,
    );
  }
});

test("a missing assessment or soil test shows an empty state whose button opens that smart action", () => {
  const open = openers();
  const tree = renderReport(example("none"), open.value);
  const text = textOf(tree);
  assert.match(text, /noAssessment/);
  assert.match(text, /noSoilTest/);
  assert.match(text, /problemsNeedAssessment/);
  const add = byType(tree, "button").filter((button) =>
    /addAssessment|addSoilTest/.test(textOf(button)),
  );
  // The two empty states, then What next (main buttons while pending).
  assert.deepEqual(
    add.map((button) => textOf(button)),
    ["addAssessment", "addSoilTest", "addSoilTest", "addAssessment"],
  );
  for (const button of add) assert.equal(byType(button, "PlusIcon").length, 1);
  add.forEach((button) => button.props.onClick());
  assert.deepEqual(open.calls, [
    "soil_assessment",
    "soil_test",
    "soil_test",
    "soil_assessment",
  ]);

  // An action the activity does not have: no button, and no What next for it.
  const testOnly = renderReport(example("none"), { soil_test: () => {} });
  assert.equal(
    byType(testOnly, "button").filter((button) =>
      /Assess/i.test(textOf(button)),
    ).length,
    0,
  );
  // Neither action: no What next section at all.
  assert.deepEqual(
    headings(renderReport(example("none"), {})),
    sectionOrder.slice(0, 5),
  );

  // Done: view the test and assess again, as plain buttons.
  const both = renderReport(example("both"), openers().value);
  const next = byType(both, "button").filter((button) =>
    /viewSoilTest|assessAgain/.test(textOf(button)),
  );
  assert.deepEqual(
    next.map((button) => [textOf(button), button.props.className]),
    [
      ["viewSoilTest", "button min-h-11"],
      ["assessAgain", "button min-h-11"],
    ],
  );
});

test("the assessment shows its six answers with the date", () => {
  const report = example("both");
  const tree = renderReport(report);
  const answers = byType(tree, "dl")[0];
  assert.deepEqual(
    byType(answers, "div").map(textOf),
    report.assessment.answers.map((answer) => answer.question + answer.answer),
  );
  assert.equal(byType(answers, "div").length, 6);
  assert.match(textOf(tree), /assessedOn:\{"date":"2 Dec 2026"\}/);
});

test("soil test tiles: value and unit, a level badge with colour, shape and label, and the range", () => {
  const report = example("both");
  const tree = renderReport(report);
  const tiles = all(
    section(tree, "soilTestHeading"),
    (node) => node.type === "li" && "data-state" in node.props,
  );
  assert.equal(tiles.length, report.soil_test.parameters.length);
  const tile = (code) =>
    tiles[report.soil_test.parameters.findIndex((item) => item.code === code)];

  const phosphorus = tile("phosphorus");
  assert.equal(textOf(phosphorus), "Phosphorus (P)8kg/haLow< 10");
  const [low] = withData(phosphorus, "light", "red");
  assert.match(low.props.className, /bg-error-50/);
  const mark = byType(low, "span")[1];
  assert.equal(mark.props["aria-hidden"], "true");
  assert.match(mark.props.className, /bg-current/);
  assert.equal(textOf(low), "Low");

  const [neutral] = withData(tile("soil_ph"), "light", "green");
  assert.match(
    byType(neutral, "span")[1].props.className,
    /border-2 border-current/,
  );
  assert.equal(textOf(tile("soil_ph")), "pH7.5Neutral≤ 8.5");

  // Not tested: a dash, and the state label with a dashed ring.
  const [none] = withData(tile("nitrogen"), "light", "none");
  assert.match(byType(none, "span")[1].props.className, /border-dashed/);
  assert.equal(textOf(tile("nitrogen")), "Nitrogen (N)—Not tested");
  assert.match(textOf(tree), /testedOn:\{"date":"10 Dec 2026"\}/);

  // Amber: a half-filled mark.
  const amber = clone(report);
  amber.soil_test.parameters[0].level = {
    code: "medium",
    label: "Medium",
    light: "amber",
    range_label: "6–7",
  };
  const [half] = withData(renderReport(amber), "light", "amber");
  assert.match(
    byType(half, "span")[1].props.className,
    /from-current from-50%/,
  );
});

test("values that could not be compared show the API's state and reason", () => {
  const report = example("both");
  const changed = clone(report);
  const [ph, ec] = changed.soil_test.parameters;
  Object.assign(ph, {
    state: "not_comparable",
    state_label: "Could not compare",
    reason: "unit_mismatch",
    reason_label:
      "The unit differs from the standard, so it cannot be compared.",
    level: null,
  });
  Object.assign(ec, {
    state: "gap",
    state_label: "Between ranges",
    level: null,
  });
  const tree = renderReport(changed);
  const [notComparable] = withData(tree, "state", "not_comparable");
  assert.equal(
    textOf(notComparable),
    "pH7.5Could not compareThe unit differs from the standard, so it cannot be compared.",
  );
  assert.equal(withData(notComparable, "light", "none").length, 1);
  const [gap] = withData(tree, "state", "gap");
  assert.equal(textOf(gap), "EC0.6dS/mBetween ranges");
});

test("problems: evidence chips, the from line and reason; a ruled-out problem has no treatments", () => {
  const tree = renderReport(example("both"));
  const problems = all(
    tree,
    (node) => node.type === "article" && "data-ruled-out" in node.props,
  );
  assert.equal(problems.length, 4);
  const [waterlogging, , , salt] = problems;
  assert.equal(
    textOf(waterlogging),
    "WaterloggingFrom what you toldYou said: Water Accumulates" +
      "Make drainage channelsBefore Sowing" +
      "Add compostBefore SowingAsk an agriculture expert for the amount",
  );
  assert.equal(byType(waterlogging, "CheckLineIcon").length, 2);
  assert.equal(salt.props["data-ruled-out"], true);
  assert.equal(
    textOf(salt),
    "Possible salt build-upFrom what you toldNot found in testYou said: White Surface Deposits" +
      "Your soil test shows EC: Non-saline, so this problem was not found.",
  );
  // A ruled-out problem never lists treatments, even if the API sent some.
  const changed = example("both");
  changed.problems[3].treatments = clone(changed.problems[0].treatments);
  const ruled = all(
    renderReport(changed),
    (node) => node.props?.["data-ruled-out"] === true,
  )[0];
  assert.equal(byType(ruled, "CheckLineIcon").length, 0);
  assert.doesNotMatch(textOf(ruled), /Make drainage channels/);
  // An assessment with no problems found.
  const clear = example("both");
  clear.problems = [];
  assert.match(textOf(renderReport(clear)), /noProblems/);
});

test("fertilizer: basis chip and label, amounts, products with or, ask_expert without a number, also and no_product", () => {
  const tree = renderReport(example("both"));
  const nutrient = (code) => withData(tree, "nutrient", code)[0];
  const nitrogen = nutrient("N");
  assert.equal(
    textOf(withData(nitrogen, "basis", "general")[0]),
    "generalAmount",
  );
  assert.match(
    textOf(nitrogen),
    /^Nitrogen \(N\)General amountNo approved soil test standard/,
  );
  assert.match(
    textOf(byType(nitrogen, "dl")[0]),
    /^perHectareamount:\{"amount":"120.0","unit":"kg"\}forFieldamount:\{"amount":"120.0","unit":"kg"\}$/,
  );
  assert.match(textOf(nitrogen), /anyOne/);
  // Products in order, with "or" between them (hidden from screen readers).
  const list = byType(nitrogen, "ul")[0];
  const items = list.props.children.map((fragment) =>
    [fragment.props.children]
      .flat()
      .filter(Boolean)
      .map((child) => child.props["data-state"] ?? textOf(child)),
  );
  assert.deepEqual(clone(items), [["ok"], ["or", "ok"], ["or", "ask_expert"]]);
  const or = byType(list, "li").find((item) => textOf(item) === "or");
  assert.equal(or.props["aria-hidden"], "true");
  // A solid: kg for the field and kg/ha.
  const [urea] = withData(nitrogen, "state", "ok");
  assert.equal(
    textOf(urea),
    "Urea" +
      'productContent:{"nutrient":"Nitrogen","content":"46","unit":"% w/w"}' +
      'amount:{"amount":"261","unit":"kg"}' +
      'amountPerArea:{"amount":"261","unit":"kg","area":"ha"}',
  );
  // ask_expert: the API's note, no number.
  const [nano] = withData(nitrogen, "state", "ask_expert");
  assert.match(textOf(nano), /Ask an agriculture expert for the amount$/);
  assert.doesNotMatch(textOf(nano), /amount:|amountPerArea/);
  // also[]: the other nutrient with the API's unit label.
  const dap = withData(nitrogen, "state", "ok")[1];
  assert.match(
    textOf(dap),
    /also:\{"nutrient":"Phosphate","content":"46","unit":"% w\/w"\}$/,
  );
  // From the soil test: the green chip and the API's label.
  const phosphate = nutrient("P2O5");
  assert.equal(
    textOf(withData(phosphate, "basis", "soil_test")[0]),
    "fromSoilTest",
  );
  assert.match(textOf(phosphate), /Your soil Phosphate is Low/);
  // A single product: no "any one of these".
  assert.doesNotMatch(textOf(phosphate), /anyOne/);
  // no_product: the API's message instead of products.
  const potash = nutrient("K2O");
  assert.match(
    textOf(potash),
    /No fertilizer with this nutrient is listed with us yet/,
  );
  assert.equal(byType(potash, "ul").length, 0);
  // The footnote, from a local key.
  assert.match(textOf(tree), /footnote/);
});

test("every amount uses the API's unit labels: the nutrient's for the nutrient, each product's own, and the technical table's", () => {
  const report = example("both");
  const [nitrogen] = report.fertilizer.nutrients;
  Object.assign(nitrogen, { unit_label: "किलो", area_unit_label: "हेक्टेयर" });
  // Different labels on the product prove it never borrows the nutrient's.
  Object.assign(nitrogen.products[0], {
    unit_label: "PRODUCT-KG",
    area_unit_label: "PRODUCT-HA",
  });
  Object.assign(report.technical[2].quantity_basis[0], {
    unit_label: "किलो",
    area_unit_label: "हेक्टेयर",
  });
  const tree = renderReport(report);
  const card = withData(tree, "nutrient", "N")[0];
  assert.equal(
    textOf(byType(card, "dl")[0]),
    'perHectareamount:{"amount":"120.0","unit":"किलो"}' +
      'forFieldamount:{"amount":"120.0","unit":"किलो"}',
  );
  const [urea] = withData(card, "state", "ok");
  assert.match(
    textOf(urea),
    /amount:\{"amount":"261","unit":"PRODUCT-KG"\}amountPerArea:\{"amount":"261","unit":"PRODUCT-KG","area":"PRODUCT-HA"\}$/,
  );
  assert.doesNotMatch(textOf(urea), /किलो|हेक्टेयर/);
  const [technical] = byType(byType(tree, "details")[0], "tbody");
  assert.match(
    textOf(technical),
    /P2O5 · low → amountPerArea:\{"amount":"80.0","unit":"किलो","area":"हेक्टेयर"\}/,
  );
  // The examples carry the labels on every nutrient, product and quantity basis.
  for (const name of ["both", "assessment", "none"]) {
    const data = example(name);
    for (const item of data.fertilizer.nutrients) {
      assert.equal(typeof item.unit_label, "string", name);
      assert.equal(typeof item.area_unit_label, "string", name);
      for (const product of item.products) {
        assert.equal(typeof product.unit_label, "string", name);
        assert.equal(typeof product.area_unit_label, "string", name);
      }
    }
    for (const row of data.technical)
      for (const basis of row.quantity_basis)
        assert.equal(typeof basis.area_unit_label, "string", name);
  }
  // No unit words of our own: the format keys only place the API's labels.
  const en = JSON.parse(fs.readFileSync("src/messages/en.json", "utf8"))
    .farmerCropTimeline.smartActions.soilReport;
  const hi = JSON.parse(fs.readFileSync("src/messages/hi.json", "utf8"))
    .farmerCropTimeline.smartActions.soilReport;
  for (const messages of [en, hi]) {
    assert.equal(messages.amount, "{amount} {unit}");
    assert.equal(messages.amountPerArea, "{amount} {unit} / {area}");
  }
});

test("an unknown crop area hides the field amounts and shows the API's reason", () => {
  const report = example("both");
  report.fertilizer.area_reason = "area_missing";
  report.fertilizer.area_reason_label =
    "The crop area is not known, so amounts are per hectare only.";
  for (const nutrient of report.fertilizer.nutrients) {
    nutrient.for_field = null;
    for (const product of nutrient.products) product.for_field = null;
  }
  const tree = renderReport(report);
  const nitrogen = withData(tree, "nutrient", "N")[0];
  assert.equal(
    textOf(byType(nitrogen, "dl")[0]),
    'perHectareamount:{"amount":"120.0","unit":"kg"}' +
      "forFieldThe crop area is not known, so amounts are per hectare only.",
  );
  const [urea] = withData(nitrogen, "state", "ok");
  assert.doesNotMatch(textOf(urea), /amount:\{"amount":"261"/);
  assert.match(textOf(urea), /amountPerArea:\{"amount":"261"/);
});

test("no amount set for the crop: the fertilizer section shows the API's message", () => {
  const report = example("no_recommendation");
  const tree = renderReport(report);
  assert.match(
    textOf(tree),
    /No fertilizer amount is set for this crop yet\. Ask an agriculture expert\./,
  );
  assert.equal(
    all(tree, (node) => "data-nutrient" in (node.props ?? {})).length,
    0,
  );
  assert.doesNotMatch(textOf(tree), /footnote/);
});

test("technical details: parameter, value, method, standard and quantity basis, each cell named for phones", () => {
  const tree = renderReport(example("both"));
  const details = byType(tree, "details")[0];
  const rows = byType(byType(details, "tbody")[0], "tr");
  const cells = (row) =>
    byType(row, "td").map((cell) => byType(cell, "span").map(textOf));
  assert.deepEqual(cells(rows[2]), [
    ["parameter", "Phosphorus (P)"],
    ["value", "8 kg/ha"],
    ["method", "—"],
    ["standard", "phosphorus_in"],
    [
      "quantityBasis",
      'P2O5 · low → amountPerArea:{"amount":"80.0","unit":"kg","area":"ha"}',
    ],
  ]);
  assert.deepEqual(cells(rows[0])[1], ["value", "7.5"]);
  // Stacked on a phone, a table from sm.
  assert.match(rows[0].props.className, /grid .*sm:table-row/);
  // No soil test: a short note instead of a table.
  assert.match(
    textOf(byType(renderReport(example("none")), "details")[0]),
    /noTechnical/,
  );
});

// ---------------------------------------------------------------- the dialog

/** A tiny hook runtime: state and effects. */
function hooks() {
  const slots = [];
  let cursor = 0;
  let queue = [];
  const changed = (a, b) =>
    !a || !b || a.length !== b.length || a.some((v, i) => v !== b[i]);
  const react = {
    startTransition: (fn) => fn(),
    useEffectEvent: (fn) => fn,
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

function dialogHarness(responses) {
  const runtime = hooks();
  const calls = [];
  const toasts = [];
  const Dialog = load(dialogFile, (dep) => {
    if (dep === "react") return runtime.react;
    if (dep === "next-intl") return intl;
    if (dep === "react-hot-toast")
      return { error: (message) => toasts.push(message) };
    if (dep === "@/actions/account/farm-crop-timeline")
      return {
        getSoilReport: async (id) => {
          calls.push(["getSoilReport", id]);
          return responses.shift();
        },
      };
    if (dep === "../../../../crops/_components/CropUi") return cropUi;
    if (
      dep ===
      "../../../../_components/smart-actions/soil-report/SoilReportContent"
    )
      return "SoilReportContent";
    if (
      dep ===
      "../../../../_components/smart-actions/soil-report/SoilReportSkeleton"
    )
      return "SoilReportSkeleton";
    if (dep === "../SmartActionShell") return "SmartActionShell";
    return undefined;
  }).default;
  const events = [];
  const props = {
    action: { key: "soil_report", label: "Soil report" },
    activity: {
      id: 12,
      smart_actions: [
        { key: "soil_assessment" },
        { key: "soil_test" },
        { key: "crop_details" },
      ],
    },
    timeline: { crop: { name: "Wheat" } },
    onClose: () => events.push("close"),
    onOpenAction: (...args) => events.push(["open", ...args]),
  };
  return {
    calls,
    toasts,
    events,
    props,
    render: (overrides = {}) =>
      runtime.render(Dialog, { ...props, ...overrides }),
  };
}

test("the dialog shows the skeleton, then the report, with openers only for the activity's soil actions", async () => {
  const report = example("both");
  const h = dialogHarness([{ success: true, message: "", data: report }]);
  let tree = h.render();
  assert.equal(tree.type, "SmartActionShell");
  assert.equal(byType(tree, "SoilReportSkeleton").length, 1);
  await settle();
  tree = h.render();
  assert.deepEqual(h.calls, [["getSoilReport", 12]]);
  const content = byType(tree, "SoilReportContent")[0];
  assert.equal(content.props.report, report);
  assert.deepEqual(Object.keys(content.props.openers), [
    "soil_assessment",
    "soil_test",
  ]);
  content.props.openers.soil_test();
  content.props.openers.soil_assessment();
  assert.deepEqual(h.events, [
    ["open", 12, "soil_test"],
    ["open", 12, "soil_assessment"],
  ]);
  // The footer closes it.
  tree.props.footer.props.onClick();
  assert.deepEqual(h.events.at(-1), "close");

  // Only Soil Test on the activity: only its opener.
  const only = dialogHarness([{ success: true, message: "", data: report }]);
  only.render({ activity: { id: 12, smart_actions: [{ key: "soil_test" }] } });
  await settle();
  const onlyTree = only.render({
    activity: { id: 12, smart_actions: [{ key: "soil_test" }] },
  });
  assert.deepEqual(
    Object.keys(byType(onlyTree, "SoilReportContent")[0].props.openers),
    ["soil_test"],
  );
});

test("a failed load shows the error with Retry, which loads again", async () => {
  const h = dialogHarness([
    { success: false, message: "Server is busy" },
    { success: true, message: "", data: example("none") },
  ]);
  h.render();
  await settle();
  let tree = h.render();
  const notice = byType(tree, "CropNotice")[0];
  assert.equal(notice.props.error, true);
  assert.match(textOf(notice), /^Server is busy retry$/);
  byType(notice, "button")[0].props.onClick();
  h.render();
  await settle();
  tree = h.render();
  assert.deepEqual(h.calls, [
    ["getSoilReport", 12],
    ["getSoilReport", 12],
  ]);
  assert.equal(byType(tree, "CropNotice").length, 0);
  assert.equal(byType(tree, "SoilReportContent").length, 1);
  assert.deepEqual(h.toasts, []);

  // A failure without a message uses the local one.
  const plain = dialogHarness([{ success: false, message: "" }]);
  plain.render();
  await settle();
  assert.match(
    textOf(byType(plain.render(), "CropNotice")[0]),
    /smartActions\.soilReport\.loadFailed/,
  );
});

test("a 404 closes the dialog with the API's not-found message and no retry", async () => {
  const h = dialogHarness([
    { success: false, message: "Not found", errors: { report: ["not_found"] } },
  ]);
  h.render();
  await settle();
  const tree = h.render();
  assert.deepEqual(h.toasts, ["Not found"]);
  assert.deepEqual(h.events, ["close"]);
  assert.equal(byType(tree, "CropNotice").length, 0);
});

test("the server action marks a 404 so the dialog can close, and reads the report endpoint", async () => {
  class ApiError extends Error {
    constructor(message, status = 500, errors = {}) {
      super(message);
      this.status = status;
      this.errors = errors;
    }
  }
  let failure = null;
  const actions = load(
    "src/actions/account/farm-crop-timeline.ts",
    (dep) =>
      ({
        "next-intl/server": { getTranslations: async () => (key) => key },
        "@/lib/api/ApiError": { ApiError },
        "@/lib/soilAssessment": {},
        "next/cache": {},
        "@/lib/userAuth/dal": { requireUser: async () => {} },
        "@/lib/api/handleActionError": {
          handleActionError: async (error, fallback) => ({
            success: false,
            message: error.status === 404 ? "Not found" : fallback,
            ...(error.errors && Object.keys(error.errors).length
              ? { errors: error.errors }
              : {}),
          }),
        },
        "@/lib/apis/account/farm-crop-timeline": {
          accountCropTimelineAPI: {
            soilReport: async (id) => {
              if (failure) throw failure;
              return { status: true, data: { id }, message: "ok" };
            },
          },
        },
      })[dep],
  );
  assert.deepEqual(clone(await actions.getSoilReport(12)), {
    success: true,
    data: { id: 12 },
    message: "ok",
  });
  failure = new ApiError("Missing", 404);
  assert.deepEqual(clone(await actions.getSoilReport(12)), {
    success: false,
    message: "Not found",
    errors: { report: ["not_found"] },
  });
  failure = new ApiError("Down", 500);
  assert.deepEqual(clone(await actions.getSoilReport(12)), {
    success: false,
    message: "smartActions.soilReport.loadFailed",
  });
  // A bad id never reaches the API.
  failure = null;
  assert.equal((await actions.getSoilReport(0)).success, false);

  const client = fs.readFileSync(
    "src/lib/apis/account/farm-crop-timeline.ts",
    "utf8",
  );
  assert.match(
    client,
    /soilReport: \(activityId: number\) =>\s*apiRequest<ApiResponse<SoilReport>>\(\s*`\/account\/crop-activities\/\$\{activityId\}\/soil-report`,\s*\{ audience: "web" \},/,
  );
});

// ---------------------------------------------------------------- messages

test("the report's messages exist in English and Hindi, single-language, and the old ones are gone", () => {
  const en = JSON.parse(fs.readFileSync("src/messages/en.json", "utf8"))
    .farmerCropTimeline.smartActions.soilReport;
  const hi = JSON.parse(fs.readFileSync("src/messages/hi.json", "utf8"))
    .farmerCropTimeline.smartActions.soilReport;
  assert.deepEqual(Object.keys(hi), Object.keys(en));
  for (const removed of [
    "textLanguage",
    "noReportYet",
    "newerEvidence",
    "summaryTitle",
  ])
    assert.equal(removed in en, false, removed);
  assert.equal(
    Object.keys(en).some((key) => key.endsWith("Other")),
    false,
  );
  assert.equal(en.viewFull, "View full report");
  assert.equal(hi.viewFull, "पूरी रिपोर्ट देखें");
  assert.equal(en.first, "First:");
  assert.equal(hi.first, "सबसे पहले:");
  assert.equal(en.testUploaded, "Soil Test · uploaded on {date}");
  // Placeholders match between the languages.
  const slots = (text) =>
    [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const key of Object.keys(en))
    assert.deepEqual(slots(hi[key]), slots(en[key]), key);
  // The old two-language text helper is gone.
  assert.equal(fs.existsSync(shared + "soilReportText.ts"), false);
});
