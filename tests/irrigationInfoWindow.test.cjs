const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const jsx = require("react/jsx-runtime");
const { renderToStaticMarkup } = require("react-dom/server");
const { createTranslator } = require("next-intl");
const { clsx } = require("clsx");
const { twMerge } = require("tailwind-merge");
const base = "src/app/[locale]/(account)/account/(protected)/";
const featurePath = base + "irrigation/_components/";
const cn = (...values) => twMerge(clsx(values));

function load(file, dependencies) {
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
      require(name) {
        if (name === "react/jsx-runtime") return jsx;
        if (Object.hasOwn(dependencies, name)) return dependencies[name];
        throw Error(`Unexpected dependency ${name}`);
      },
    },
  );
  return loaded.exports;
}
const sourceTypes = [
  "borewell",
  "open_well",
  "canal",
  "pond",
  "tank",
  "river",
  "reservoir",
  "rainwater_collection",
  "other",
];
const options = {
  source_types: sourceTypes.map((key) => ({
    key,
    supports_depth: ["borewell", "open_well", "pond", "reservoir"].includes(
      key,
    ),
  })),
};
const source = {
  id: "12",
  name: "Chura Choti Koti",
  asset_type: "source",
  source_type: "open_well",
  pipeline_type: null,
  geometry: { type: "Point", coordinates: [75.8, 26.9] },
  depth_meters: "100.00",
  length_meters: null,
  diameter_mm: null,
  length_source: null,
  status: "operational",
  status_label: "Operational",
  type_label: "Open Well",
  ownership_type: "owned",
  ownership_label: "Self Owned",
  water_availability: "good",
  water_availability_label: "Good",
  notes: "Motor pump fitted. Water level drops in May–June.",
  created_at: "2026-11-25T10:31:00Z",
  updated_at: "2026-11-26T10:31:00Z",
};
function mapFeature(asset) {
  return {
    type: "Feature",
    id: asset.id,
    geometry: asset.geometry,
    properties: { ...asset },
  };
}
function setup(locale = "en", react = React) {
  const messages = JSON.parse(
    fs.readFileSync(`src/messages/${locale}.json`, "utf8"),
  );
  const intl = {
    useLocale: () => locale,
    useTranslations: (namespace) =>
      createTranslator({
        locale,
        messages,
        namespace,
        onError(error) {
          throw error;
        },
      }),
  };
  const icons = new Proxy(
    {},
    {
      get: (_, name) => (props) =>
        jsx.jsx("span", { ...props, "data-icon": name }),
    },
  );
  const deps = {
    react,
    "next-intl": intl,
    "@/utils": { cn },
    "@/icons": icons,
    "next/image": (props) => jsx.jsx("img", props),
  };
  const ui = load(featurePath + "IrrigationUi.tsx", deps);
  const tooltip = load("src/components/common/Tooltip.tsx", deps).default;
  const form = load(featurePath + "irrigationForm.ts", {});
  return load(featurePath + "IrrigationInfoWindow.tsx", {
    ...deps,
    "./IrrigationUi": ui,
    "./irrigationForm": form,
    "@/components/common/Tooltip": tooltip,
  }).default;
}
function render(asset = source, overrides = {}, locale = "en") {
  return renderToStaticMarkup(
    jsx.jsx(setup(locale), {
      asset,
      feature: mapFeature(asset),
      options,
      onClose() {},
      onAction() {},
      ...overrides,
    }),
  );
}
function nodes(tree) {
  if (!tree || typeof tree !== "object") return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (typeof tree.type === "function") return nodes(tree.type(tree.props));
  return [tree, ...nodes(tree.props?.children)];
}

test("source cards render backend facts, original record text, timestamps and matching type imagery", () => {
  const html = render();
  for (const value of [
    source.name,
    source.notes,
    "100 m",
    "Self Owned",
    "Good",
    "Pinned on map",
    "Reported, not water level",
    "Updated:",
    "View details",
  ])
    assert.ok(html.includes(value), value);
  assert.match(html, /images\/irrigation\/water-sources\/open-well.png/);
  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="false"/);
  assert.doesNotMatch(html, /<dt[^>]*>Length|<dt[^>]*>Diameter/);
  for (const type of sourceTypes) {
    const card = render({ ...source, source_type: type });
    assert.equal(
      /<dt[^>]*>Depth<\/dt>/.test(card),
      options.source_types.find((option) => option.key === type).supports_depth,
      type,
    );
    if (["canal", "river"].includes(type))
      assert.match(card, /Intake point.*Where you take water/);
  }
});

test("optional data stays unavailable, zero is preserved and empty notes are hidden", () => {
  const html = render({
    ...source,
    depth_meters: null,
    ownership_label: null,
    water_availability: null,
    water_availability_label: null,
    notes: null,
    updated_at: source.created_at,
  });
  assert.equal((html.match(/Not provided/g) || []).length, 2);
  assert.match(html, /Not specified/);
  assert.match(html, /Added:/);
  assert.doesNotMatch(
    html,
    />Notes<|Reported, not water level|As observed by you/,
  );
  assert.match(render({ ...source, depth_meters: "0.00" }), />0 m</);
});

test("pipelines show server length, diameter, route point count and calculation source", () => {
  const pipeline = {
    ...source,
    id: "13",
    name: "Musana to Bida",
    asset_type: "pipeline",
    source_type: null,
    pipeline_type: "underground",
    type_label: "Underground Pipeline",
    geometry: {
      type: "LineString",
      coordinates: [
        [75, 26],
        [75.1, 26.1],
        [75.2, 26.2],
      ],
    },
    depth_meters: null,
    water_availability: null,
    water_availability_label: null,
    length_meters: "876.19",
    diameter_mm: "90.00",
    length_source: "calculated",
    notes: null,
  };
  const html = render(pipeline);
  for (const value of [
    "876.19 m",
    "90 mm",
    "3 points",
    "Calculated from route",
    "Drawn on map",
    "/images/irrigation/pipeline/underground.png",
  ])
    assert.ok(html.includes(value), value);
  assert.doesNotMatch(html, />Depth<|>Water availability<|>Notes</);
  assert.match(
    render({
      ...pipeline,
      length_source: "manual",
      length_meters: "0.00",
      diameter_mm: null,
    }),
    /0.00 m.*Entered by you.*Not provided/,
  );
});

test("Hindi changes interface and backend display labels while preserving names and notes", () => {
  const html = render(
    {
      ...source,
      type_label: "खुला कुआँ",
      status_label: "चालू",
      ownership_label: "स्वयं का",
      water_availability_label: "अच्छी",
    },
    {},
    "hi",
  );
  for (const value of [
    source.name,
    source.notes,
    "खुला कुआँ",
    "चालू",
    "स्वयं का",
    "अच्छी",
    "पूरी जानकारी",
    "बदलें",
    "गहराई",
    "आपके अनुसार",
  ])
    assert.ok(html.includes(value), value);
});

test("loading and failed lookups never show the previous asset, and expose retry", () => {
  const feature = mapFeature({ ...source, id: "99", name: "New selection" });
  const loading = render(source, { feature });
  assert.match(loading, /New selection/);
  assert.match(loading, /aria-busy="true"/);
  assert.doesNotMatch(loading, /100 m|Motor pump fitted|Updated:/);
  const failed = render(source, { feature, status: "error" });
  assert.match(failed, /role="alert"/);
  assert.match(failed, /Retry/);
  assert.doesNotMatch(failed, /aria-busy="true"|100 m/);
});

test("card actions target the selected feature and keyboard events keep Escape available", () => {
  const Card = setup("en", {
    ...React,
    useId: () => "card",
    useMemo: (fn) => fn(),
  });
  const calls = [];
  const props = {
    asset: source,
    feature: mapFeature(source),
    options,
    onClose: () => calls.push(["close"]),
    onAction: (...args) => calls.push(args),
  };
  const tree = Card(props);
  for (const button of nodes(tree).filter((node) => node.type === "button"))
    button.props.onClick();
  assert.deepEqual(calls, [
    ["close"],
    ["details", "12"],
    ["edit", "12"],
    ["locate", "12"],
  ]);
  const error = Card({ ...props, asset: null, status: "error" });
  nodes(error)
    .find((node) => node.type === "button" && node.props.children === "Retry")
    .props.onClick();
  assert.deepEqual(calls.at(-1), ["retry", "12"]);
  let stopped = 0;
  tree.props.onKeyDown({ key: "ArrowUp", stopPropagation: () => stopped++ });
  tree.props.onKeyDown({ key: "Escape", stopPropagation: () => stopped++ });
  assert.equal(stopped, 1);
});

test("irrigation popups dock on phones, scroll within map space and keep desktop popups anchored", () => {
  const viewport = load(base + "_components/mapViewport.ts", {
    "./googleMaps": {},
    "./farmGeometry": {},
  });
  for (const width of [320, 360, 390, 767]) {
    const layout = viewport.farmPopupLayout(
      { x: width / 2, y: 180 },
      { width, height: 844, sidebarWidth: 0 },
      0,
      500,
      true,
      160,
      "irrigation",
    );
    assert.equal(layout.side, "docked");
    assert.equal(layout.width, width - 24);
    assert.equal(layout.y + layout.height, 832);
  }
  const compact = viewport.farmPopupLayout(
    { x: 190, y: 180 },
    { width: 390, height: 700, sidebarWidth: 0 },
    300,
    500,
    true,
    160,
    "irrigation",
  );
  assert.equal(compact.height, 308);
  assert.equal(compact.y + compact.height, 388);
  const size = { width: 1440, height: 1000, sidebarWidth: 280 };
  const desktop = viewport.farmPopupLayout(
    { x: 700, y: 260 },
    size,
    200,
    500,
    true,
    160,
    "irrigation",
  );
  assert.equal(desktop.side, "right");
  assert.equal(desktop.width, 360);
  assert.equal(
    viewport.farmPopupLayout({ x: 700, y: 260 }, size, 200, 400).width,
    320,
  );
});
