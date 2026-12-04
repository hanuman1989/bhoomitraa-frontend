const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const base = "src/app/[locale]/(account)/account/(protected)/";
const feature = base + "farms/_components/";
const folder = feature + "farmDetails/";
function load(file, deps = {}) {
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
    require: (name) => {
      if (name === "react/jsx-runtime") return jsx;
      if (Object.hasOwn(deps, name)) return deps[name];
      throw Error(`Unexpected dependency ${name} in ${file}`);
    },
  });
  return mod.exports;
}
function nodes(tree) {
  return !tree || typeof tree !== "object"
    ? []
    : Array.isArray(tree)
      ? tree.flatMap(nodes)
      : [tree, ...nodes(tree.props?.children)];
}
/** The visible text of a stub-rendered element. */
function text(node) {
  if (node === null || node === undefined || typeof node === "boolean")
    return "";
  if (typeof node !== "object") return String(node);
  if (Array.isArray(node)) return node.map(text).join("");
  return text(node.props?.children);
}
const buttons = (tree) => nodes(tree).filter((node) => node.type === "button");
const t = (key, values) => (values ? `${key}:${JSON.stringify(values)}` : key);
const intl = { useTranslations: () => t, useLocale: () => "en" };
const icons = new Proxy({}, { get: (_, key) => String(key) });
const utils = { cn: (...classes) => classes.filter(Boolean).join(" ") };
const react = { useId: () => "id", useState: (value) => [value, () => {}] };
const headless = Object.fromEntries(
  [
    "Dialog",
    "DialogBackdrop",
    "DialogPanel",
    "DialogTitle",
    "Menu",
    "MenuButton",
    "MenuItems",
    "MenuItem",
  ].map((key) => [key, key]),
);
const formTypes = load(feature + "farmFormTypes.ts");
const mapStyle = load("src/components/common/maps/farmMapStyle.ts");
const area = (value, unit = "Hectare") => ({
  value,
  unit: "hectare",
  unit_label: unit,
  label: `${value} ${unit}`,
});
function farmRecord(overrides = {}) {
  const { details, ...farm } = overrides;
  return {
    id: 7,
    name: "farm Chura 3rd",
    description: null,
    village: "Didawata",
    address: null,
    state: { id: 1, name: "Rajasthan" },
    district: { id: 2, name: "Jaipur" },
    tehsil: null,
    latitude: "26.9",
    longitude: "75.8",
    is_active: true,
    has_boundary: true,
    boundary: {
      type: "MultiPolygon",
      coordinates: [
        [
          [
            [75.8, 26.9],
            [75.801, 26.9],
            [75.801, 26.901],
            [75.8, 26.9],
          ],
        ],
      ],
    },
    ...farm,
    details: {
      status_label: "Active",
      ownership_label: null,
      area: {
        recorded: area("0.386"),
        actual: area("0.386"),
        difference: {
          ...area("0.000"),
          percent: "0.0",
          percent_label: "0%",
          matches: true,
        },
        equivalents: ["0.954 Acre", "3,860.000 Square Metre"],
      },
      boundary: {
        method_label: "Manual drawing",
        corner_count: 17,
        perimeter_label: "252 m",
      },
      crops: [],
      created_at_label: "18 Nov 2026",
      updated_at_label: "25 Nov 2026",
      ...details,
    },
  };
}
const noBoundary = {
  has_boundary: false,
  boundary: null,
  details: {
    area: {
      recorded: area("0.386"),
      actual: null,
      difference: null,
      equivalents: [],
    },
    boundary: { method_label: null, corner_count: null, perimeter_label: null },
  },
};
function dialog(state) {
  const calls = [];
  const workspace = {
    farms: [{ id: 7, name: "Saved name" }],
    refresh() {},
    openFarm: (farm, options) => calls.push(["openFarm", farm.id, options]),
    selectFarm: (id) => calls.push(["selectFarm", id]),
    crops: {
      open: (options) => calls.push(["addCrop", options]),
      timeline: (id) => calls.push(["timeline", id]),
    },
  };
  const Component = load(folder + "FarmDetailsDialog.tsx", {
    react,
    "@headlessui/react": headless,
    "next-intl": intl,
    "@/components/common/maps/BoundaryConfirmDialog": "Confirm",
    "../../../_components/AccountFarmContext": {
      useAccountFarms: () => workspace,
    },
    "./FarmDetailsArea": "Area",
    "./FarmDetailsCrops": "Crops",
    "./FarmDetailsFooter": "Footer",
    "./FarmDetailsHeader": {
      __esModule: true,
      default: "Header",
      FarmDetailsPlainHeader: "PlainHeader",
    },
    "./FarmDetailsMap": "Map",
    "./FarmDetailsSection": {
      __esModule: true,
      default: "Section",
      FarmDetailsItem: "Item",
    },
    "./FarmDetailsSkeleton": "Skeleton",
    "./useFarmDetails": {
      __esModule: true,
      default: () => ({
        state,
        retry() {},
        saving: false,
        changeStatus() {},
      }),
    },
  }).default;
  const tree = Component({ id: 7, onClose: () => calls.push(["close"]) });
  return {
    // Objects from the sandbox compare by value once copied into this realm.
    get calls() {
      return JSON.parse(JSON.stringify(calls));
    },
    tree,
    find: (type) => nodes(tree).filter((node) => node.type === type),
  };
}

test("the Farm Manager menu lists View Farm Details first and keeps its other items", () => {
  const FarmList = load(feature + "FarmList.tsx", {
    "next-intl": intl,
    "@headlessui/react": headless,
    "@/icons": icons,
    "@/hooks/useAreaUnits": {
      __esModule: true,
      default: () => ({ label: (unit) => unit }),
    },
    "@/lib/areaUnits": { formatArea: (value) => value },
    "@/components/common/maps/FarmSatellitePreview": "SatellitePreview",
    "@/components/common/maps/farmMapStyle": mapStyle,
    "@/components/common/Tooltip": "Tooltip",
  }).default;
  const opened = [];
  const items = nodes(
    FarmList({
      farms: [farmRecord({ is_active: false })],
      selectedId: null,
      busyId: null,
      onSelect() {},
      onDetails: (id) => opened.push(id),
      onEdit() {},
      onSoilAssessment() {},
      onStatus() {},
    }),
  )
    .filter((node) => node.type === "MenuItem")
    .map((item) => buttons(item)[0]);
  assert.deepEqual(items.map(text), [
    "open",
    "editFarm",
    "soilAssessment",
    "activateFarm",
  ]);
  assert.ok(nodes(items[0]).some((node) => node.type === "InfoIcon"));
  items[0].props.onClick();
  assert.deepEqual(opened, [7]);
  const manager = fs.readFileSync(feature + "FarmManager.tsx", "utf8");
  assert.equal(
    manager.match(/onDetails=\{workspace\.openFarmDetails\}/g).length,
    2,
  );
});

test("the infobox Farm Details row closes the infobox and calls the shared open function", () => {
  const shell = fs.readFileSync(
    base + "_components/AccountDashboardShell.tsx",
    "utf8",
  );
  assert.match(
    shell,
    /else if \(action === "farm-details"\) openFarmDetails\(id\);/,
  );
  // The other infobox rows keep their actions.
  assert.match(
    shell,
    /if \(action === "planting-crops"\) openCrop\(\{ farmId: id \}\);/,
  );
  assert.match(
    shell,
    /router\.push\(`\/account\/crops\?tab=history&farm_id=\$\{id\}`\)/,
  );
  assert.match(shell, /openFarm,\s+openFarmDetails,/);
  const map = fs.readFileSync(base + "_components/DashboardMap.tsx", "utf8");
  assert.match(
    map,
    /if \(action === "farm-details"\) closePopup\(\);\s+onFarmAction\?\.\(action, id\);/,
  );
  assert.match(map, /onAction=\{onFarmAction \? farmPopupAction : undefined\}/);
});

test("only the dashboard shell renders the Farm Details dialog, once", () => {
  const renderers = fs
    .readdirSync("src", { recursive: true })
    .filter((file) => /\.(tsx|jsx)$/.test(file))
    .filter((file) =>
      fs
        .readFileSync(path.join("src", file), "utf8")
        .includes("<FarmDetailsDialog"),
    )
    .map((file) => file.replaceAll("\\", "/"));
  assert.deepEqual(renderers, [
    "app/[locale]/(account)/account/(protected)/_components/AccountDashboardShell.tsx",
  ]);
  const shell = fs.readFileSync(
    base + "_components/AccountDashboardShell.tsx",
    "utf8",
  );
  assert.equal(shell.match(/<FarmDetailsDialog\b/g).length, 1);
  assert.match(shell, /Boolean\(farmDetails\) \|\|/);
  assert.match(shell, /startStep=\{farmDialog\.startStep\}/);
});

test("Edit links close the dialog, then open Edit Farm at steps 1, 2 and 3", () => {
  for (const [pick, step] of [
    [(h) => h.find("Section")[0].props.onEdit, 0],
    [(h) => h.find("Section")[1].props.onEdit, 1],
    [(h) => h.find("Section")[2].props.onEdit, 2],
    [(h) => h.find("Map")[0].props.onAddBoundary, 2],
    [(h) => h.find("Footer")[0].props.onEdit, 0],
  ]) {
    const h = dialog({ status: "ready", farm: farmRecord() });
    pick(h)();
    assert.deepEqual(h.calls, [["close"], ["openFarm", 7, { step }]]);
  }
  const h = dialog({ status: "ready", farm: farmRecord() });
  assert.deepEqual(
    h.find("Section").map((section) => section.props.editLabel),
    [undefined, undefined, "boundary.edit"],
  );
  h.find("Header")[0].props.onShowOnMap();
  h.find("Crops")[0].props.onAddCrop();
  assert.deepEqual(h.calls, [
    ["close"],
    ["selectFarm", 7],
    ["close"],
    ["addCrop", { farmId: 7 }],
  ]);
  const missing = dialog({ status: "not-found" });
  assert.equal(missing.find("PlainHeader")[0].props.title, "notFound");
  assert.equal(missing.find("Section").length, 0);
  assert.equal(missing.find("Footer")[0].props.farm, null);
  const loading = dialog({ status: "loading" });
  assert.equal(loading.find("Skeleton").length, 1);
  assert.equal(loading.find("PlainHeader")[0].props.title, "Saved name");
});

test("without a boundary the dialog offers Add boundary and hides Show on map", () => {
  const farm = farmRecord(noBoundary);
  const Map = load(folder + "FarmDetailsMap.tsx", {
    "next-intl": intl,
    "@/icons": icons,
    "@/components/common/maps/FarmSatellitePreview": "Preview",
    "@/components/common/maps/farmMapStyle": mapStyle,
    "../farmFormTypes": formTypes,
  }).default;
  let added = 0;
  const empty = Map({ farm, onAddBoundary: () => added++ });
  assert.equal(
    nodes(empty).filter((node) => node.type === "Preview").length,
    0,
  );
  const [add] = buttons(empty);
  assert.equal(text(add), "boundary.add");
  add.props.onClick();
  assert.equal(added, 1);
  const mapped = Map({ farm: farmRecord(), src: "signed", onAddBoundary() {} });
  const preview = nodes(mapped).find((node) => node.type === "Preview");
  assert.equal(preview.props.src, "signed");
  assert.match(text(mapped), /0\.386 Hectare/);

  const Header = load(folder + "FarmDetailsHeader.tsx", {
    "@headlessui/react": headless,
    "next-intl": intl,
    "@/icons": icons,
    "@/utils": utils,
    "../farmFormTypes": formTypes,
    "./FarmDetailsChip": "Chip",
  }).default;
  const header = (record) =>
    Header({ farm: record, onShowOnMap() {}, onClose() {} });
  assert.ok(!buttons(header(farm)).some((b) => text(b) === "showOnMap"));
  assert.ok(buttons(header(farmRecord())).some((b) => text(b) === "showOnMap"));
  assert.match(text(header(farm)), /noBoundary/);
  assert.match(
    text(header(farmRecord())),
    /Didawata, Jaipur, Rajasthan · 0\.386 Hectare · added/,
  );

  const Footer = load(folder + "FarmDetailsFooter.tsx", {
    "@headlessui/react": headless,
    "next-intl": intl,
    "@/icons": icons,
    "@/utils": utils,
    "../farmFormTypes": formTypes,
  }).default;
  const menu = (record) =>
    nodes(
      Footer({
        farm: record,
        saving: false,
        onStatus() {},
        onShowOnMap() {},
        onEdit() {},
        onClose() {},
      }),
    )
      .filter((node) => node.type === "MenuItem")
      .map(text);
  assert.deepEqual(menu(farm), ["deactivateFarm"]);
  assert.deepEqual(menu(farmRecord()), ["showOnMap", "deactivateFarm"]);

  const Area = load(folder + "FarmDetailsArea.tsx", {
    react,
    "next-intl": intl,
    "./FarmDetailsChip": "Chip",
    "./FarmDetailsSection": { __esModule: true, farmDetailsCard: "card" },
  }).default;
  const areaTree = Area({ area: farm.details.area });
  const tiles = nodes(areaTree).filter(
    (node) => typeof node.type === "function",
  );
  assert.deepEqual(
    tiles.map((tile) => text(tile.type(tile.props))),
    [
      "recorded0.386 HectarerecordedCaption",
      "actual—notCalculated",
      "difference—",
    ],
  );
  assert.equal(
    nodes(areaTree).filter((node) => node.type === "Chip").length,
    0,
  );
  const matched = Area({ area: farmRecord().details.area });
  assert.match(text(matched), /matches/);
  assert.match(
    text(matched),
    /equivalents:\{"areas":"0\.954 Acre · 3,860\.000 Square Metre"\}/,
  );
});

test("a farm without active crops offers Add crop; each active crop gets a card and nothing else is listed", () => {
  const Crops = load(folder + "FarmDetailsCrops.tsx", {
    react,
    "next-intl": intl,
    "@/i18n/navigation": { Link: "Link" },
    "@/icons": icons,
    "@/utils": utils,
    "../farmFormTypes": formTypes,
    "./FarmDetailsChip": "Chip",
    "./FarmDetailsSection": {
      __esModule: true,
      farmDetailsCard: "card",
      farmDetailsLink: "link",
    },
  }).default;
  let added = 0;
  const props = {
    farmId: 7,
    canAddCrop: true,
    onTimeline() {},
    onAddCrop: () => added++,
    onCropManager() {},
  };
  const empty = Crops({ ...props, crops: [] });
  assert.match(text(empty), /empty/);
  buttons(empty)
    .find((b) => text(b).includes("add"))
    .props.onClick();
  assert.equal(added, 1);
  assert.ok(!buttons(Crops({ ...props, canAddCrop: false, crops: [] })).length);
  const opened = [];
  const crop = (id, has_timeline) => ({
    id,
    crop: "Wheat",
    variety: "HD 2967",
    season: "Rabi",
    sowing_date_label: "12 Nov 2026",
    day_label: "Day 19",
    stage_label: "Tillering",
    has_timeline,
  });
  const full = Crops({
    ...props,
    onTimeline: (id) => opened.push(id),
    crops: [crop(3, true), crop(4, false)],
  });
  assert.equal(nodes(full).filter((node) => node.type === "Chip").length, 2);
  assert.match(
    text(full),
    /Rabi · sown:\{"date":"12 Nov 2026"\} · Day 19 · Tillering/,
  );
  // Only active crops: there is no past-crops list.
  assert.doesNotMatch(text(full), /past/);
  const timelines = buttons(full).filter((b) => text(b) === "viewTimeline");
  assert.equal(timelines.length, 1);
  timelines[0].props.onClick();
  assert.deepEqual(opened, [3]);
  const link = nodes(full).find((node) => node.type === "Link");
  assert.equal(link.props.href, "/account/crops?farm_id=7");
});

test("English and Hindi have the same Farm Details keys and placeholders", () => {
  const flatten = (value, prefix = "") =>
    Object.entries(value).flatMap(([key, item]) =>
      typeof item === "object"
        ? flatten(item, `${prefix}${key}.`)
        : [[`${prefix}${key}`, item]],
    );
  const en = new Map(flatten(require("../src/messages/en.json").farmDetails));
  const hi = new Map(flatten(require("../src/messages/hi.json").farmDetails));
  assert.deepEqual([...hi.keys()].sort(), [...en.keys()].sort());
  const placeholders = (message) => (message.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, message] of en) {
    assert.ok(message.trim() && hi.get(key).trim(), key);
    assert.deepEqual(placeholders(hi.get(key)), placeholders(message), key);
  }
  for (const key of [
    "open",
    "title",
    "notFound",
    "boundaryMapped",
    "noBoundary",
    "showOnMap",
    "editFarm",
    "notProvided",
    "noDescription",
    "map.noBoundaryTitle",
    "area.matches",
    "area.differs",
    "area.notCalculated",
    "boundary.add",
    "boundary.edit",
    "crops.empty",
    "crops.add",
    "crops.viewAll",
  ])
    assert.ok(en.has(key), key);
});
