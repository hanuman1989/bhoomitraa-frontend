const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

function load(file, deps = {}) {
  const loaded = { exports: {} };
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
      module: loaded,
      exports: loaded.exports,
      require: (name) =>
        name === "react/jsx-runtime"
          ? jsx
          : Object.hasOwn(deps, name)
            ? deps[name]
            : (() => {
                throw Error("Unexpected dependency " + name);
              })(),
    },
  );
  return loaded.exports;
}
function nodes(tree) {
  if (!tree || typeof tree !== "object") return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return [tree, ...nodes(tree.props?.children)];
}
const textOf = (tree) =>
  typeof tree === "string" || typeof tree === "number"
    ? String(tree)
    : Array.isArray(tree)
      ? tree.map(textOf).join("")
      : tree?.props
        ? textOf(tree.props.children)
        : "";

const Chip = load("src/components/admin/common/CalculatorReadinessChip.tsx", {
  react: { useId: () => "chip-id" },
  "next-intl": { useTranslations: () => (key) => key },
  "@/components/common/Tooltip": "Tooltip",
  "@/icons": { AlertIcon: "AlertIcon" },
}).default;
const readiness = (ready, labels = {}) => ({
  calculator_ready: ready,
  calculator_issues: Object.keys(labels),
  calculator_issue_labels: labels,
});

test("the readiness chip shows the backend decision without a tooltip when there are no issues", () => {
  const tree = Chip({ readiness: readiness(true) });
  assert.equal(tree.type, "span");
  assert.equal(textOf(tree), "ready");
  assert.match(tree.props.className, /bg-success-50/);
  assert.equal(
    nodes(tree).some((node) => node.type === "AlertIcon"),
    false,
  );
});

test("a not-ready chip is amber and lists the backend issue labels in a described tooltip", () => {
  const tree = Chip({
    readiness: readiness(false, {
      weight_missing: "Weight missing",
      inactive: "Inactive",
    }),
  });
  assert.equal(tree.type, "Tooltip");
  assert.equal(tree.props.id, "chip-id");
  assert.equal(tree.props.content, "Weight missing · Inactive");
  const trigger = tree.props.children;
  assert.equal(trigger.props.tabIndex, 0);
  assert.equal(trigger.props["aria-describedby"], "chip-id");
  assert.equal(textOf(trigger), "notReady");
  assert.match(trigger.props.children.props.className, /bg-warning-50/);
});

test("a ready record with a warning keeps the Ready chip and adds a warning icon", () => {
  const tree = Chip({
    readiness: readiness(true, { viability_missing: "Viability missing" }),
  });
  assert.equal(tree.props.content, "Viability missing");
  assert.equal(textOf(tree), "ready");
  assert.ok(nodes(tree).some((node) => node.type === "AlertIcon"));
});

test("showIssues renders the labels as a list, falling back to the code for an unlabelled issue", () => {
  const tree = Chip({
    readiness: {
      calculator_ready: false,
      calculator_issues: ["density_missing", "unknown_code"],
      calculator_issue_labels: { density_missing: "Density missing" },
    },
    showIssues: true,
  });
  const list = nodes(tree).find((node) => node.type === "ul");
  assert.equal(list.props["aria-label"], "issues");
  assert.deepEqual(
    nodes(list)
      .filter((node) => node.type === "li")
      .map(textOf),
    ["Density missing", "unknown_code"],
  );
  assert.equal(
    nodes(Chip({ readiness: readiness(true), showIssues: true })).some(
      (node) => node.type === "ul",
    ),
    false,
  );
});

test("seed and field layout screens use the shared chip with backend readiness and translated labels", () => {
  const admin = "src/app/[locale]/(admin)/admin/(pages)/";
  const uses = {
    "seeds/_components/SeedsList.tsx":
      /<CalculatorReadinessChip readiness=\{seed\} \/>/,
    "seeds/_components/SeedDetails.tsx":
      /<CalculatorReadinessChip readiness=\{seed\} showIssues \/>/,
    "crop-field-layouts/_components/CropFieldLayoutsList.tsx":
      /<CalculatorReadinessChip readiness=\{layout\} \/>/,
    "crop-field-layouts/_components/FieldLayoutReview.tsx":
      /<CalculatorReadinessChip readiness=\{readiness\} showIssues \/>/,
    "crop-field-layouts/_components/SeedDensityCard.tsx":
      /<CalculatorReadinessChip readiness=\{current\.result\} \/>/,
  };
  for (const [file, pattern] of Object.entries(uses)) {
    const source = fs.readFileSync(admin + file, "utf8");
    assert.match(source, pattern, file);
    // Readiness is never derived in the browser.
    assert.doesNotMatch(source, /planting_units\s*(!==|!=)\s*null/, file);
  }
  assert.match(
    fs.readFileSync(admin + "seeds/_components/SeedsList.tsx", "utf8"),
    /"is_active",\s*"calculator",/,
  );
  assert.match(
    fs.readFileSync(
      admin + "crop-field-layouts/_components/CropFieldLayoutsList.tsx",
      "utf8",
    ),
    /"status",\s*"calculator",/,
  );
  const shape = (value) =>
    value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value).map(([key, child]) => [key, shape(child)]),
        )
      : typeof value;
  const messages = ["en", "hi"].map((locale) =>
    JSON.parse(fs.readFileSync(`src/messages/${locale}.json`, "utf8")),
  );
  for (const m of messages) {
    assert.deepEqual(Object.keys(m.ui.calculatorReadiness), [
      "ready",
      "notReady",
      "warnings",
      "issues",
    ]);
    assert.equal(typeof m.seeds.fields.calculator, "string");
    assert.equal(typeof m.seeds.feedback.deactivateFirst, "string");
    assert.equal(typeof m.cropFieldLayouts.columns.calculator, "string");
    assert.equal(typeof m.cropFieldLayouts.calculatorReadiness, "string");
    assert.equal(typeof m.cropFieldLayouts.density.calculator, "string");
    assert.equal(m.cropFieldLayouts.density.ready, undefined);
    assert.equal(m.seeds.fields.slug, undefined);
    assert.equal(m.farmerCrops.seed, undefined);
  }
  assert.deepEqual(shape(messages[0].seeds), shape(messages[1].seeds));
  assert.deepEqual(
    shape(messages[0].ui.calculatorReadiness),
    shape(messages[1].ui.calculatorReadiness),
  );
});

test("retired seed fields, the timeline seed kind and the farmer seed block are gone from runtime source", () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) files.push(path);
    }
  };
  walk("src");
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(
      source,
      /seed_sources|CropDetailsSeed|\bCropSeed\b|seedVarietyId|seedOption/,
      file,
    );
  }
  const seedFiles = [
    "src/types/admin/seed.ts",
    "src/actions/admin/seeds.ts",
    "src/lib/apis/admin/seeds.ts",
    ...fs
      .readdirSync("src/app/[locale]/(admin)/admin/(pages)/seeds/_components")
      .map(
        (name) =>
          `src/app/[locale]/(admin)/admin/(pages)/seeds/_components/${name}`,
      ),
  ];
  for (const file of seedFiles)
    assert.doesNotMatch(
      fs.readFileSync(file, "utf8"),
      /\bslug\b|alt_texts?\b|deleted_at/,
      file,
    );
  assert.doesNotMatch(
    fs.readFileSync("src/types/admin/cropStageTimeline.ts", "utf8"),
    /"seed"/,
  );
});

function densityCard(previewResult) {
  return load(
    "src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/SeedDensityCard.tsx",
    {
      react: {
        // [attempt, preview]: the preview slot holds a settled response for the current key.
        useState: (initial) => [initial === 0 ? 0 : previewResult(), () => {}],
        useEffect: () => {},
      },
      "react-hook-form": {
        Controller: ({ name, render }) =>
          render({ field: { name, value: "" }, fieldState: {} }),
        useFormContext: () => ({ control: {} }),
      },
      "next-intl": {
        useTranslations: () => (key) => key,
        useFormatter: () => ({ number: String }),
      },
      "@/components/admin/common/CalculatorReadinessChip": "Chip",
      "@/components/admin/common/ComponentCard": "ComponentCard",
      "@/components/admin/form/Label": "Label",
      "@/components/admin/form/input/InputField": "Input",
      "@/actions/admin/cropFieldLayouts": {},
    },
  ).default;
}
const field = (key, help_text = null) => ({
  key,
  label: key,
  type: "number",
  help_text,
});
function renderCard(type, configuration, result = null) {
  const fields = [
    field("units_per_metre", "Use a verified value."),
    field("units_per_position"),
  ];
  const Card = densityCard(() => ({
    key: JSON.stringify([type, configuration, 0]),
    result,
    error: "",
  }));
  return expand(
    Card({
      definition: { value: type, fields },
      fields,
      configuration,
      valid: true,
      busy: false,
    }),
  );
}
// Render function elements (the mocked Controller) so their output is inspectable.
function expand(tree) {
  if (Array.isArray(tree)) return tree.map(expand);
  if (!tree || typeof tree !== "object") return tree;
  if (typeof tree.type === "function") return expand(tree.type(tree.props));
  return tree.props?.children === undefined
    ? tree
    : {
        ...tree,
        props: { ...tree.props, children: expand(tree.props.children) },
      };
}
const inputIds = (tree) =>
  nodes(tree)
    .filter((node) => node.type === "Input")
    .map((node) => node.props.id);

test("bed layouts show units per metre with the bed help line only when plant spacing is empty and rows are continuous", () => {
  for (const type of ["flat_bed", "raised_bed_single_row"]) {
    const tree = renderCard(type, {});
    assert.ok(inputIds(tree).includes("density-units_per_metre"), type);
    const help = nodes(tree).find(
      (node) => node.props?.id === "density-units_per_metre-help",
    );
    assert.equal(
      textOf(help),
      "Use a verified value.unitsPerMetreBedHelp",
      type,
    );
    assert.deepEqual(inputIds(renderCard(type, { plant_spacing_m: 0.1 })), [
      "density-units_per_position",
    ]);
  }
  const multi = "raised_bed_multi_row";
  assert.ok(
    inputIds(
      renderCard(multi, { planting_pattern: "continuous_row" }),
    ).includes("density-units_per_metre"),
  );
  assert.deepEqual(inputIds(renderCard(multi, { planting_pattern: "hill" })), [
    "density-units_per_position",
  ]);
  assert.deepEqual(
    inputIds(
      renderCard(multi, {
        planting_pattern: "continuous_row",
        plant_spacing_m: 0.1,
      }),
    ),
    ["density-units_per_position"],
  );
  // Non-bed row layouts keep the field and the backend help only.
  const row = renderCard("continuous_row", { plant_spacing_m: 0.1 });
  assert.ok(inputIds(row).includes("density-units_per_metre"));
  assert.doesNotMatch(textOf(row), /unitsPerMetreBedHelp/);
});

test("the density card chip shows the preview's readiness, so a grow bag with only a density_not_set warning is Ready", () => {
  const growBag = {
    status: "manual_required",
    warnings: ["density_not_set"],
    values: { planting_units: null },
    calculator_ready: true,
    calculator_issues: [],
    calculator_issue_labels: {},
  };
  const tree = renderCard("grow_bag", { plants_per_container: 2 }, growBag);
  const chip = nodes(tree).find((node) => node.type === "Chip");
  assert.equal(chip.props.readiness, growBag);
  assert.doesNotMatch(
    textOf(tree),
    /density_not_set|manual_required|unavailable/,
  );
  // Without a settled preview there is no readiness to show yet.
  assert.match(textOf(renderCard("grow_bag", {})), /unavailable/);
});

test("a hidden bed units_per_metre value stays in the configuration payload unchanged", () => {
  const { prepareConfiguration } = load(
    "src/app/[locale]/(admin)/admin/(pages)/crop-field-layouts/_components/configuration.ts",
  );
  const number = (key) => ({ key, type: "number", min: 0, max: 1000000 });
  const definition = {
    value: "raised_bed_multi_row",
    fields: [
      number("bed_width_m"),
      number("rows_per_bed"),
      number("row_spacing_m"),
      {
        key: "planting_pattern",
        type: "select",
        choices: [{ value: "continuous_row" }, { value: "hill" }],
      },
      number("plant_spacing_m"),
      number("units_per_metre"),
    ],
  };
  for (const pattern of ["hill", "continuous_row"]) {
    const { configuration, errors } = prepareConfiguration(definition, {
      planting_pattern: pattern,
      plant_spacing_m: pattern === "hill" ? "" : "0.1",
      units_per_metre: "60",
    });
    assert.equal(Object.keys(errors).length, 0, pattern);
    assert.equal(configuration.units_per_metre, 60, pattern);
  }
});
