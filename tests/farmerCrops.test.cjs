const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const { createTranslator } = require("next-intl");
const base = "src/app/[locale]/(account)/account/(protected)/";
const feature = base + "crops/_components/";
const clone = (value) => JSON.parse(JSON.stringify(value));
const tick = () => new Promise((resolve) => setImmediate(resolve));
function load(path, deps = {}, globals = {}) {
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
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
    URLSearchParams,
    FormData,
    structuredClone,
    crypto: require("node:crypto").webcrypto,
    setTimeout,
    clearTimeout,
    ...globals,
    require: (name) =>
      name === "react/jsx-runtime"
        ? jsx
        : Object.hasOwn(deps, name)
          ? deps[name]
          : (() => {
              throw Error(`Unexpected dependency ${name} in ${path}`);
            })(),
  });
  return mod.exports;
}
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
    useEffect(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps))
        queue.push(() => {
          slots[i]?.cleanup?.();
          slots[i] = { deps, cleanup: fn() };
        });
    },
    useCallback(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps)) slots[i] = { fn, deps };
      return slots[i].fn;
    },
    useMemo(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps))
        slots[i] = { value: fn(), deps };
      return slots[i].value;
    },
  };
  return {
    react,
    render(fn, props) {
      cursor = 0;
      const tree = fn(props);
      const current = queue;
      queue = [];
      current.forEach((fn) => fn());
      return tree;
    },
    cleanup() {
      slots.forEach((slot) => slot?.cleanup?.());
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
const geometry = load(base + "_components/farmGeometry.ts");

function formHarness() {
  let values;
  const rules = {};
  const errors = {};
  const setValue = (name, value) => {
    values[name] = value;
  };
  const form = {
    useForm({ defaultValues }) {
      values ??= structuredClone(defaultValues);
      return {
        control: { values },
        register(name, rule = {}) {
          rules[name] = rule;
          return { name };
        },
        setValue,
        getValues: (name) => (name ? values[name] : values),
        setError(name, error) {
          errors[name] = error;
        },
        handleSubmit: (callback) => () => callback(values),
        formState: { errors, isDirty: false },
      };
    },
    useWatch: ({ control, name }) =>
      name ? control.values[name] : control.values,
    Controller: "Controller",
  };
  return {
    form,
    rules,
    errors,
    get values() {
      return values;
    },
  };
}
// Real date and maturity helpers from CropUi (rendered components stay mocked).
const cropUi = load(feature + "CropUi.tsx", {
  react: { useState: (value) => [value, () => {}] },
  "next-intl": {
    useTranslations: () => (key, params) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
    useLocale: () => "en",
  },
  "next/image": "Image",
  "@/hooks/useAreaUnits": () => ({ label: (unit) => unit }),
  "@/lib/areaUnits": { formatArea: (value) => value },
  "@/icons": new Proxy({}, { get: (_, name) => name }),
});
function formDeps(runtime, form) {
  return {
    react: runtime.react,
    "react-hook-form": form.form,
    "next-intl": {
      useTranslations: () => (key, params) =>
        params ? `${key}:${JSON.stringify(params)}` : key,
      useLocale: () => "en",
    },
    "@/components/admin/form/input/InputField": "Input",
    "@/components/common/SeasonIcon": "SeasonIcon",
    "@/lib/seasons/presentation": {
      formatSeasonPeriod: (start, end) =>
        start === 10 && end === 3
          ? "Oct – Mar"
          : start === 6 && end === 10
            ? "Jun – Oct"
            : start === 3 && end === 6
              ? "Mar – Jun"
              : null,
    },
    "@/icons": new Proxy({}, { get: (_, name) => name }),
    "../../_components/smart-actions/crop-details/CropDetailsSeed":
      "SeedDetails",
    "./CropUi": {
      ...Object.fromEntries(
        [
          "CropChoice",
          "CropField",
          "CropImage",
          "CropMaturityDetails",
          "CropNotice",
          "CropSection",
          "CropSummaryStrip",
        ].map((name) => [name, name]),
      ),
      estimateMaturity: cropUi.estimateMaturity,
      formatCropDate: cropUi.formatCropDate,
      cropControl: "control",
      cropFieldErrors: (result, setError) => {
        for (const [name, messages] of Object.entries(result.errors ?? {}))
          setError(name, { message: messages.join(" ") });
      },
    },
    "./ProductSelectionDialog": "Products",
    "./SeasonSelectionDialog": "Seasons",
    "./CropDateInput": "CropDateInput",
    "@/components/common/maps/BoundaryConfirmDialog": "Confirm",
  };
}

test("crop catalogue dialog keeps search and category filters with a fixed 12-item page", () => {
  const runtime = hooks();
  const requests = [];
  const Component = load(
    feature + "ProductSelectionDialog.tsx",
    {
      react: runtime.react,
      "@headlessui/react": {
        Dialog: "Dialog",
        DialogBackdrop: "DialogBackdrop",
        DialogPanel: "DialogPanel",
        DialogTitle: "DialogTitle",
        Description: "Description",
      },
      "next-intl": {
        useTranslations: () => (key, params) =>
          params ? `${key}:${JSON.stringify(params)}` : key,
      },
      "@/actions/account/farm-crops": {
        getCropOptions: async () => ({ success: true, data: [] }),
        getCropCatalog: async (kind, params) => {
          requests.push({ kind, params });
          return {
            success: true,
            data: {
              data: [],
              pagination: { current_page: 1, last_page: 1, total: 0 },
            },
          };
        },
      },
      "@/icons": { CloseLineIcon: "CloseLineIcon", SearchIcon: "SearchIcon" },
      "./CropUi": {
        CropChoice: "CropChoice",
        CropImage: "CropImage",
        CropNotice: "CropNotice",
        cropButton: "button",
        cropControl: "control",
        cropPrimary: "primary",
      },
    },
    { setTimeout: (callback) => (callback(), 1), clearTimeout: () => {} },
  ).default;
  const tree = runtime.render(Component, {
    kind: "crops",
    initial: [],
    onClose: () => {},
    onConfirm: () => {},
  });
  assert.deepEqual(clone(requests), [
    {
      kind: "crops",
      params: { search: "", page: 1, per_page: 12 },
    },
  ]);
  assert.equal(nodes(tree).filter((node) => node.type === "select").length, 0);
  assert.equal(
    nodes(tree).some(
      (node) =>
        node.type === "input" && node.props["aria-label"] === "catalogSearch",
    ),
    true,
  );
  assert.equal(
    nodes(tree).some((node) => node.type === "aside"),
    true,
  );
  runtime.cleanup();
});

test("selection renders backend season presentation and hides Other when only three seasons exist", async () => {
  const runtime = hooks(),
    form = formHarness(),
    requests = [];
  const Component = load(feature + "CropSelectionStep.tsx", {
    ...formDeps(runtime, form),
    "../../_components/AccountFarmContext": {
      useAccountFarms: () => ({
        farms: [
          {
            id: 8,
            name: "My farm",
            is_active: true,
            area: "2.0",
            area_unit: "acre",
          },
        ],
      }),
    },
    "@/hooks/useAreaUnits": () => ({ label: (unit) => unit }),
    "@/lib/areaUnits": { formatArea: (value) => value },
    "@/actions/account/farm-crops": {
      getCropOptions: async (kind) => ({
        success: true,
        data:
          kind === "seasons"
            ? [
                {
                  id: 1,
                  slug: "rabi",
                  name: "Rabi",
                  icon: "sprout",
                  start_month: 10,
                  end_month: 3,
                },
                {
                  id: 2,
                  slug: "kharif",
                  name: "Kharif",
                  icon: "sun",
                  start_month: 6,
                  end_month: 10,
                },
                {
                  id: 3,
                  slug: "zaid",
                  name: "Zaid",
                  icon: "leaf",
                  start_month: 3,
                  end_month: 6,
                },
              ]
            : [],
      }),
      getCropCatalog: async (kind, params) => {
        requests.push({ kind, params });
        return {
          success: true,
          data: {
            data: [
              {
                id: 7,
                name: "Wheat",
                image: "https://example.com/wheat.jpg",
              },
            ],
          },
        };
      },
    },
  }).default;
  const props = {
    crop: null,
    farmId: 8,
    onDirty() {},
    onSave: async () => ({ success: true }),
  };
  runtime.render(Component, props);
  await tick();
  const tree = runtime.render(Component, props);
  assert.equal(form.values.farm_id, 8);
  assert.equal(form.values.crop_variety_id, null);
  assert.equal(form.rules.crop_variety_id.validate(null), true);
  assert.deepEqual(clone(requests[0]), {
    kind: "crops",
    params: { is_recommendate: true, per_page: 5 },
  });
  const cropPreview = (currentTree) =>
    nodes(currentTree).find(
      (node) =>
        node.type === "CropImage" &&
        node.props.className === "h-full w-full object-cover",
    );
  assert.equal(cropPreview(tree).props.src, "/images/farm/default-crop.png");
  const cropSelector = nodes(tree).find(
    (node) => node.type === "Controller" && node.props.name === "crop_id",
  );
  nodes(cropSelector.props.render())
    .find((node) => node.type === "CropChoice")
    .props.onClick();
  const selectedTree = runtime.render(Component, props);
  assert.equal(
    cropPreview(selectedTree).props.src,
    "https://example.com/wheat.jpg",
  );
  const selector = nodes(tree).find(
    (node) => node.type === "Controller" && node.props.name === "season_id",
  );
  const seasonCards = nodes(
    selector.props.render({ field: { value: 1, onChange() {} } }),
  ).filter((node) => node.type === "CropChoice");
  assert.equal(seasonCards.length, 3);
  assert.deepEqual(
    seasonCards
      .slice(0, 3)
      .map(
        (card) =>
          nodes(card).find((node) => node.type === "SeasonIcon").props.icon,
      ),
    ["sprout", "sun", "leaf"],
  );
  assert.match(JSON.stringify(seasonCards[0]), /Oct – Mar/);
  assert.match(JSON.stringify(seasonCards[1]), /Jun – Oct/);
  assert.match(JSON.stringify(seasonCards[2]), /Mar – Jun/);
  assert.ok(
    !seasonCards.some((card) =>
      nodes(card).some((node) => node.type === "HorizontaLDots"),
    ),
  );
  // Sowing Date replaces the removed Select Sowing Method section.
  assert.ok(
    !nodes(tree).some(
      (node) =>
        node.type === "Controller" && node.props.name === "sowing_method",
    ),
  );
  assert.ok(!("sowing_method" in form.values));
  assert.equal(form.rules.sowing_date.required, "required");
  assert.ok(form.rules.sowing_date.pattern.value.test("2026-11-01"));
  assert.ok(!form.rules.sowing_date.pattern.value.test("01-11-2026"));
  assert.equal(
    nodes(tree).find((node) => node.type === "CropDateInput").props.id,
    "crop-sowing-date",
  );
  assert.equal(
    nodes(tree).find((node) => node.type === "CropMaturityDetails").props
      .maturity.maturity_status,
    "unavailable",
  );
  runtime.cleanup();
});
test("sowing date defaults from the local calendar and the harvest estimate uses only verified variety maturity", async () => {
  class LocalDate {
    getFullYear() {
      return 2026;
    }
    getMonth() {
      return 10;
    }
    getDate() {
      return 16;
    }
    toISOString() {
      throw Error("UTC conversion must not be used");
    }
  }
  const varieties = [
    {
      id: 5,
      crop_id: 7,
      name: "Verified",
      maturity_days_min: 148,
      maturity_days_max: 153,
      maturity_verified: true,
    },
    {
      id: 6,
      crop_id: 7,
      name: "Unverified",
      maturity_days_min: 90,
      maturity_days_max: 95,
      maturity_verified: false,
    },
  ];
  const mount = (crop) => {
    const runtime = hooks(),
      form = formHarness();
    const Component = load(
      feature + "CropSelectionStep.tsx",
      {
        ...formDeps(runtime, form),
        "../../_components/AccountFarmContext": {
          useAccountFarms: () => ({ farms: [] }),
        },
        "@/hooks/useAreaUnits": () => ({ label: (unit) => unit }),
        "@/lib/areaUnits": { formatArea: (value) => value },
        "@/actions/account/farm-crops": {
          getCropOptions: async (kind) => ({
            success: true,
            data: kind === "varieties" ? varieties : [],
          }),
          getCropCatalog: async () => ({ success: true, data: { data: [] } }),
        },
      },
      { Date: LocalDate },
    ).default;
    const props = {
      crop,
      onDirty() {},
      onSave: async () => ({ success: true }),
    };
    return { runtime, form, render: () => runtime.render(Component, props) };
  };
  const maturityOf = (tree) =>
    nodes(tree).find((node) => node.type === "CropMaturityDetails").props
      .maturity;

  const created = mount(null);
  created.render();
  await tick();
  assert.equal(created.form.values.sowing_date, "2026-11-16");
  created.form.values.crop_id = 7;
  created.render();
  await tick();
  created.form.values.crop_variety_id = 5;
  assert.deepEqual(clone(maturityOf(created.render())), {
    maturity_status: "available",
    maturity_days_min: 148,
    maturity_days_max: 153,
    expected_harvest_date: null,
    expected_harvest_date_min: "2027-04-13",
    expected_harvest_date_max: "2027-04-18",
  });
  created.form.values.sowing_date = "2026-12-01";
  assert.equal(
    maturityOf(created.render()).expected_harvest_date_min,
    "2027-04-28",
  );
  created.form.values.crop_variety_id = 6;
  assert.equal(maturityOf(created.render()).maturity_status, "unavailable");
  created.runtime.cleanup();

  // A saved crop keeps its date; an older draft without one must choose it explicitly.
  for (const [saved, expected] of [
    ["2026-10-05", "2026-10-05"],
    [null, ""],
  ]) {
    const edited = mount({
      crop: { id: 7, name: "Wheat" },
      timeline_generated: false,
      saved_step_data: {
        crop_selection: {
          farm_id: 8,
          crop_id: 7,
          season_id: 1,
          crop_variety_id: null,
          sowing_date: saved,
        },
      },
    });
    edited.render();
    assert.equal(edited.form.values.sowing_date, expected);
    edited.runtime.cleanup();
  }
});
test("date helpers add whole days in UTC and format dates for each interface language", () => {
  assert.equal(cropUi.addCropDays("2028-02-28", 1), "2028-02-29");
  assert.equal(cropUi.addCropDays("2026-03-28", 2), "2026-03-30");
  assert.equal(cropUi.addCropDays("28-02-2028", 1), null);
  assert.equal(cropUi.formatCropDate("2027-04-25", "en"), "25 Apr 2027");
  assert.match(cropUi.formatCropDate("2027-04-25", "hi"), /25 .+ 2027/);
  assert.equal(
    cropUi.estimateMaturity(undefined, "2026-11-01").maturity_status,
    "unavailable",
  );
  assert.equal(
    cropUi.estimateMaturity(
      {
        maturity_days_min: 120,
        maturity_days_max: 100,
        maturity_verified: true,
      },
      "2026-11-01",
    ).maturity_status,
    "unavailable",
  );
  assert.equal(
    cropUi.estimateMaturity(
      {
        maturity_days_min: 100,
        maturity_days_max: 100,
        maturity_verified: true,
      },
      "2026-11-01",
    ).expected_harvest_date,
    "2027-02-09",
  );
});

test("editing a different parcel or interior ring preserves every other crop ring and the parent farm", async () => {
  const runtime = hooks(),
    form = formHarness();
  const shape = box(1, 1, 3, 3);
  shape.coordinates[0].push(
    [...box(1.5, 1.5, 2, 2).coordinates[0][0]].reverse(),
  );
  shape.coordinates.push(box(5, 5, 6, 6).coordinates[0]);
  const original = JSON.stringify(shape);
  const session = {
    boundary: box(1, 1, 3, 3),
    points: geometry.boundaryPoints(box(1, 1, 3, 3)),
    source: "manual",
    mode: "manual",
    phase: "confirmed",
    active: false,
    accuracy: null,
    area: 1,
    loadBoundary(draft) {
      this.boundary = geometry.pointsToBoundary(
        geometry.boundaryPoints(draft.boundary),
      );
      this.points = geometry.boundaryPoints(draft.boundary);
    },
  };
  const farmBoundary = box(0, 0, 10, 10);
  const beforeFarm = JSON.stringify(farmBoundary);
  const farm = { id: 8, name: "Farm", area_unit: "acre" };
  const stats = { value: "10", unit: "acre", square_metres: "1000000" };
  const occupancy = {
    farm,
    farm_boundary: farmBoundary,
    existing_active_crops: [],
    recorded_farm_area: stats,
    measured_farm_area: stats,
    existing_crop_area: { ...stats, value: "0", square_metres: "0" },
    remaining_area: stats,
    can_use_full_farm_boundary: true,
  };
  const Component = load(feature + "CropBoundaryStep.tsx", {
    ...formDeps(runtime, form),
    "@/hooks/useFarmBoundary": () => session,
    "@/hooks/useAreaUnits": () => ({ config: {}, label: (unit) => unit }),
    "@/lib/areaUnits": {
      fromSquareMeters: (value) => (value === null ? null : Number(value)),
      formatArea: (value) => value,
      isSupportedAreaUnit: () => true,
    },
    "@/actions/account/farm-crops": {
      getCropOccupancy: async () => ({ success: true, data: occupancy }),
    },
    "@/components/common/maps/FarmBoundaryEditor": "Editor",
    "@/components/common/AreaUnitSelect": "AreaUnit",
    "@/components/common/maps/farmMapStyle": { farmMapColor: () => "green" },
    "../../_components/farmGeometry": geometry,
  }).default;
  const saves = [];
  const props = {
    crop: {
      id: 4,
      farm,
      boundary_source: "manual",
      cultivated_area: "1",
      area_unit: "acre",
      boundary_details: { boundary: shape, gps_accuracy_m: null },
      calculated_area_sqm: "100",
    },
    onDirty() {},
    onValidity() {},
    onSave: async (step, values) => {
      saves.push({ step, values });
      return { success: true };
    },
  };
  runtime.render(Component, props);
  await tick();
  let tree = runtime.render(Component, props);
  nodes(tree)
    .find((n) => n.type === "select" && n.props.id === "crop-boundary-part")
    .props.onChange({ target: { value: "1:0" } });
  session.boundary = box(5, 5, 7, 7);
  session.points = geometry.boundaryPoints(session.boundary);
  tree = runtime.render(Component, props);
  await tree.props.onSubmit();
  assert.equal(saves[0].step, 2);
  assert.deepEqual(
    clone(saves[0].values.boundary.coordinates[0]),
    shape.coordinates[0],
  );
  assert.deepEqual(
    clone(saves[0].values.boundary.coordinates[1]),
    box(5, 5, 7, 7).coordinates[0],
  );
  nodes(tree)
    .find((n) => n.type === "select" && n.props.id === "crop-boundary-part")
    .props.onChange({ target: { value: "0:1" } });
  session.boundary = box(1.6, 1.6, 2.1, 2.1);
  session.points = geometry.boundaryPoints(session.boundary);
  tree = runtime.render(Component, props);
  await tree.props.onSubmit();
  assert.deepEqual(
    clone(saves[1].values.boundary.coordinates[0][0]),
    shape.coordinates[0][0],
  );
  assert.deepEqual(
    clone(saves[1].values.boundary.coordinates[0][1]),
    [...box(1.6, 1.6, 2.1, 2.1).coordinates[0][0]].reverse(),
  );
  assert.equal(JSON.stringify(shape), original);
  assert.equal(JSON.stringify(farmBoundary), beforeFarm);
  runtime.cleanup();
});
const box = (x1, y1, x2, y2) => ({
  type: "MultiPolygon",
  coordinates: [
    [
      [
        [x1, y1],
        [x2, y1],
        [x2, y2],
        [x1, y2],
        [x1, y1],
      ],
    ],
  ],
});

function boundaryStepHarness({ crop = {}, overview = {}, response } = {}) {
  const runtime = hooks(),
    form = formHarness();
  const area = require("./helpers/areaUnits.cjs");
  const farmBoundary = box(75, 26, 75.001, 26.001);
  const farm = { id: 8, name: "Farm", area_unit: "acre" };
  const sqm = geometry.boundaryArea(geometry.boundaryPoints(farmBoundary));
  const stats = { value: "2.7", unit: "acre", square_metres: String(sqm) };
  const occupancy = {
    farm,
    farm_boundary: farmBoundary,
    existing_active_crops: [],
    measured_farm_area: stats,
    recorded_farm_area: { ...stats, value: "9" },
    remaining_area: stats,
    existing_crop_area: { ...stats, square_metres: "0" },
    can_use_full_farm_boundary: true,
    ...overview,
  };
  const requests = [],
    saves = [],
    validities = [],
    watches = [],
    cleared = [];
  let saveResult = { success: true },
    occupancyResponse = response;
  const useBoundary = load(
    "src/hooks/useFarmBoundary.ts",
    {
      react: runtime.react,
      "@/lib/areaUnits": area.utils,
      ["@/" + base.slice(4) + "_components/farmGeometry"]: geometry,
    },
    {
      document: { addEventListener() {}, removeEventListener() {} },
      window: { isSecureContext: true },
      navigator: {
        geolocation: {
          watchPosition(success, error) {
            watches.push({ success, error });
            return watches.length;
          },
          clearWatch(id) {
            cleared.push(id);
          },
        },
      },
      setInterval() {
        return 1;
      },
      clearInterval() {},
    },
  ).default;
  const Component = load(feature + "CropBoundaryStep.tsx", {
    ...formDeps(runtime, form),
    ...area.dependencies,
    "@/hooks/useFarmBoundary": useBoundary,
    "@/actions/account/farm-crops": {
      getCropOccupancy: async (...args) => {
        requests.push(args);
        return occupancyResponse ?? { success: true, data: occupancy };
      },
    },
    "@/components/common/maps/FarmBoundaryEditor": "Editor",
    "@/components/common/maps/farmMapStyle": { farmMapColor: () => "green" },
    "../../_components/farmGeometry": geometry,
  });
  const props = {
    crop: {
      id: 4,
      farm,
      boundary_source: null,
      area_unit: "acre",
      cultivated_area: null,
      calculated_area_sqm: null,
      boundary_details: { boundary: null, gps_accuracy_m: null },
      ...crop,
    },
    busy: false,
    onDirty() {},
    onValidity: (valid) => validities.push(valid),
    onSave: async (step, values) => {
      saves.push({ step, values: clone(values) });
      return saveResult;
    },
  };
  let tree;
  const render = () => (tree = runtime.render(Component.default, props));
  return {
    runtime,
    props,
    form,
    occupancy,
    requests,
    saves,
    watches,
    cleared,
    render,
    get valid() {
      return validities.at(-1);
    },
    get editor() {
      return nodes(render()).find((n) => n.type === "Editor").props;
    },
    /** "Use Farm Boundary" is now a floating map action on the editor. */
    get farmAction() {
      return nodes(render())
        .find((n) => n.type === "Editor")
        .props.extraActions?.find((action) => action.id === "farm");
    },
    get confirm() {
      return nodes(render()).find((n) => n.type === "Confirm").props;
    },
    button(label) {
      return nodes(render()).find(
        (n) => n.type === "button" && n.props.children === label,
      ).props;
    },
    submit: () => render().props.onSubmit(),
    setSaveResult(result) {
      saveResult = result;
    },
    setOccupancyResponse(result) {
      occupancyResponse = result;
    },
    async mount() {
      render();
      await tick();
      return render();
    },
  };
}

test("available farm initializes one independent full-farm crop, measured area and a ready form without confirmation", async () => {
  const h = boundaryStepHarness();
  await h.mount();
  const editor = h.editor;
  assert.deepEqual(clone(editor.displayGeometry), h.occupancy.farm_boundary);
  assert.notEqual(editor.displayGeometry, h.occupancy.farm_boundary);
  assert.notEqual(
    editor.displayGeometry.coordinates[0][0][0],
    h.occupancy.farm_boundary.coordinates[0][0][0],
  );
  assert.equal(editor.session.phase, "confirmed");
  assert.equal(editor.session.points.length, 4);
  assert.equal(
    editor.session.area,
    Number(h.occupancy.measured_farm_area.square_metres),
  );
  assert.equal(editor.boundaryStatus, "usingCompleteFarmBoundary");
  assert.equal(h.valid, true);
  assert.deepEqual(clone(h.form.values.boundary), h.occupancy.farm_boundary);
  for (let i = 0; i < 4; i++)
    assert.equal(h.editor.displayGeometry, editor.displayGeometry);
  assert.deepEqual(h.requests, [[8, 4]]);
  await h.submit();
  assert.equal(h.saves[0].step, 2);
  assert.equal(h.saves[0].values.boundary_source, "farm_boundary");
  assert.deepEqual(h.saves[0].values.boundary, h.occupancy.farm_boundary);
  h.runtime.cleanup();
});

test("default MultiPolygon editing retains other parcels and holes without changing any farm coordinates", async () => {
  const boundary = box(75, 26, 75.001, 26.001);
  boundary.coordinates[0].push(
    [...box(75.0002, 26.0002, 75.0003, 26.0003).coordinates[0][0]].reverse(),
  );
  boundary.coordinates.push(box(75.002, 26, 75.003, 26.001).coordinates[0]);
  const before = clone(boundary);
  const h = boundaryStepHarness({ overview: { farm_boundary: boundary } });
  await h.mount();
  assert.deepEqual(clone(h.editor.displayGeometry), before);
  h.editor.session.edit();
  nodes(h.render())
    .find((n) => n.props.id === "crop-boundary-part" && n.type === "select")
    .props.onChange({ target: { value: "1:0" } });
  h.editor.session.edit();
  const changed = box(75.0021, 26.0001, 75.0028, 26.0008);
  h.editor.session.update(geometry.boundaryPoints(changed));
  h.editor.session.confirm();
  await h.submit();
  assert.deepEqual(
    h.saves[0].values.boundary.coordinates[0],
    before.coordinates[0],
  );
  assert.deepEqual(
    h.saves[0].values.boundary.coordinates[1],
    changed.coordinates[0],
  );
  assert.deepEqual(boundary, before);
  h.runtime.cleanup();
});

test("editing the copied boundary updates only the crop, recalculates its area and requires custom confirmation", async () => {
  const h = boundaryStepHarness();
  await h.mount();
  const before = clone(h.occupancy.farm_boundary),
    oldArea = h.editor.session.area;
  h.editor.session.edit();
  assert.equal(h.form.values.boundary_source, "manual");
  assert.equal(h.editor.session.phase, "editing");
  const smaller = box(75.0001, 26.0001, 75.0008, 26.0008);
  h.editor.session.update(geometry.boundaryPoints(smaller));
  assert.equal(h.valid, false);
  assert.ok(h.editor.session.area < oldArea);
  assert.deepEqual(clone(h.editor.displayGeometry), smaller);
  await h.submit();
  assert.equal(h.saves.length, 0);
  assert.equal(h.form.errors.boundary.message, "confirmBoundary");
  assert.equal(h.editor.session.confirm(), true);
  assert.equal(h.editor.session.phase, "confirmed");
  await h.submit();
  assert.equal(h.saves[0].values.boundary_source, "manual");
  assert.deepEqual(h.saves[0].values.boundary, smaller);
  assert.deepEqual(h.occupancy.farm_boundary, before);
  h.runtime.cleanup();
});

test("clear and redraw never recreate the default or remove reference layers; Use Farm Boundary restores an independent ready selection", async () => {
  const h = boundaryStepHarness();
  await h.mount();
  const refs = h.editor.referenceLayers;
  h.editor.session.clear();
  assert.equal(h.editor.displayGeometry, null);
  assert.equal(h.editor.referenceLayers, refs);
  assert.equal(h.form.values.boundary_source, "manual");
  assert.equal(h.valid, false);
  assert.equal(h.editor.displayGeometry, null);
  h.editor.session.draw();
  for (const point of geometry.boundaryPoints(
    box(75.0001, 26.0001, 75.0008, 26.0008),
  ))
    h.editor.session.add(point);
  assert.equal(h.editor.session.phase, "drawing");
  assert.ok(h.editor.session.area > 0);
  assert.equal(h.valid, false);
  assert.equal(h.farmAction.label, "useFarmBoundary");
  assert.equal(h.farmAction.disabled, false);
  h.farmAction.run();
  h.confirm.onClose();
  assert.equal(h.form.values.boundary_source, "manual");
  h.farmAction.run();
  h.confirm.onConfirm();
  assert.equal(h.editor.session.phase, "confirmed");
  assert.equal(h.form.values.boundary_source, "farm_boundary");
  assert.equal(h.valid, true);
  assert.equal(h.farmAction, undefined, "hidden once the farm is selected");
  assert.notEqual(h.editor.displayGeometry, h.occupancy.farm_boundary);
  h.runtime.cleanup();
});

test("occupied farms keep read-only layers, disable full-farm selection and reject overlapping or outside custom geometry", async () => {
  const occupied = box(75, 26, 75.0005, 26.001);
  const h = boundaryStepHarness({
    overview: {
      can_use_full_farm_boundary: false,
      existing_active_crops: [
        {
          id: 99,
          boundary: occupied,
          crop_name: "Wheat",
          crop_color: "gold",
          cultivated_area: "1",
          area_unit: "acre",
        },
      ],
    },
  });
  await h.mount();
  assert.equal(h.form.values.boundary_source, "manual");
  assert.equal(h.editor.displayGeometry, null);
  assert.equal(h.farmAction, undefined, "an occupied farm cannot be reused");
  assert.deepEqual(
    clone(h.editor.referenceLayers.map((r) => [r.id, r.zIndex])),
    [
      ["farm", 1],
      ["crop-99", 2],
    ],
  );
  for (const [shape, error] of [
    [occupied, "overlap"],
    [box(75.002, 26, 75.003, 26.001), "outsideFarm"],
  ]) {
    h.editor.session.draw();
    for (const point of geometry.boundaryPoints(shape))
      h.editor.session.add(point);
    h.editor.session.confirm();
    await h.submit();
    assert.equal(h.saves.length, 0);
    assert.equal(h.form.errors.boundary.message, error);
  }
  h.editor.session.draw();
  for (const point of geometry.boundaryPoints(box(75.0005, 26, 75.001, 26.001)))
    h.editor.session.add(point);
  h.editor.session.confirm();
  await h.submit();
  assert.equal(h.saves.length, 1, "shared occupied edge remains allowed");
  h.editor.session.clear();
  assert.equal(h.editor.referenceLayers.length, 2);
  h.runtime.cleanup();
});

test("saved farm, manual and GPS boundaries survive resume and occupancy reload without being replaced", async () => {
  for (const source of ["farm_boundary", "manual", "gps"]) {
    const boundary = box(75.0001, 26.0001, 75.0008, 26.0008);
    const h = boundaryStepHarness({
      crop: {
        boundary_source: source,
        boundary_details: { boundary, gps_accuracy_m: "8" },
        calculated_area_sqm: "5000",
      },
    });
    await h.mount();
    assert.deepEqual(clone(h.editor.displayGeometry), boundary);
    assert.equal(h.editor.boundaryStatus, undefined);
    assert.equal(h.requests.length, 1);
    h.setSaveResult({
      success: false,
      conflict: true,
      errors: { boundary: ["Check allocation"] },
    });
    await h.submit();
    await tick();
    assert.deepEqual(clone(h.editor.displayGeometry), boundary);
    assert.equal(h.form.errors.boundary.message, "Check allocation");
    assert.equal(h.requests.length, 2);
    h.runtime.cleanup();
  }
});

test("occupancy failures block default selection and saving until retry, and unmapped farms retain manual-area fallback", async () => {
  const h = boundaryStepHarness({
    response: { success: false, message: "Unavailable" },
  });
  await h.mount();
  assert.equal(h.form.values.boundary, null);
  assert.equal(h.valid, false);
  await h.submit();
  assert.equal(h.saves.length, 0);
  h.setOccupancyResponse(undefined);
  h.button("retry").onClick();
  h.render();
  await tick();
  assert.equal(h.editor.session.phase, "confirmed");
  h.runtime.cleanup();
  const unmapped = boundaryStepHarness({
    overview: { farm_boundary: null, can_use_full_farm_boundary: false },
  });
  await unmapped.mount();
  assert.equal(unmapped.form.values.boundary_source, "manual_area");
  assert.equal(unmapped.form.values.boundary, null);
  assert.equal(
    nodes(unmapped.render()).some((n) => n.type === "Editor"),
    false,
  );
  unmapped.runtime.cleanup();
});

test("GPS retains the crop until a new route is reviewed and reuses the shared watcher cleanup", async () => {
  const h = boundaryStepHarness();
  await h.mount();
  const original = clone(h.editor.displayGeometry);
  h.editor.session.changeMode("gps");
  assert.deepEqual(clone(h.editor.displayGeometry), original);
  h.editor.session.start();
  assert.equal(h.watches.length, 1);
  assert.equal(h.valid, false);
  const route = geometry.boundaryPoints(
    box(75.0001, 26.0001, 75.0003, 26.0003),
  );
  for (let i = 0; i < route.length; i++) {
    h.watches[0].success({
      coords: { latitude: route[i].lat, longitude: route[i].lng, accuracy: 5 },
      timestamp: Date.now() - (route.length - i) * 3000,
    });
    h.render();
  }
  assert.deepEqual(clone(h.editor.displayGeometry), original);
  assert.equal(h.editor.session.confirm(), true);
  assert.deepEqual(
    clone(h.editor.displayGeometry),
    clone(geometry.pointsToBoundary(route)),
  );
  await h.submit();
  assert.equal(h.saves[0].values.boundary_source, "gps");
  assert.equal(h.saves[0].values.gps_accuracy_m, 5);
  h.editor.session.edit();
  h.editor.session.update(
    geometry.boundaryPoints(box(75.0001, 26.0001, 75.0002, 26.0002)),
  );
  assert.equal(h.form.values.boundary_source, "gps");
  assert.equal(h.valid, false);
  h.editor.session.confirm();
  await h.submit();
  assert.equal(h.saves[1].values.boundary_source, "gps");
  assert.notDeepEqual(h.saves[1].values.boundary, h.saves[0].values.boundary);
  assert.deepEqual(h.occupancy.farm_boundary, original);
  assert.ok(h.cleared.length > 0);
  h.runtime.cleanup();
});

test("crop allocation accepts shared edges and full-farm coverage, but rejects crossing, nesting and identical occupied areas", () => {
  const farm = box(0, 0, 10, 10);
  const before = JSON.stringify(farm);
  assert.equal(geometry.cropAllocationError(farm, farm, []), null);
  assert.equal(
    geometry.cropAllocationError(box(5, 0, 10, 10), farm, [box(0, 0, 5, 10)]),
    null,
  );
  for (const crop of [box(4, 0, 9, 10), box(1, 1, 2, 2), box(0, 0, 5, 10)])
    assert.equal(
      geometry.cropAllocationError(crop, farm, [box(0, 0, 5, 10)]),
      "overlap",
    );
  assert.equal(
    geometry.cropAllocationError(box(0, 0, 10, 10), farm, [box(4, 4, 5, 5)]),
    "overlap",
  );
  assert.equal(
    geometry.cropAllocationError(box(-1, 0, 3, 3), farm, []),
    "outsideFarm",
  );
  assert.equal(JSON.stringify(farm), before);
});
test("containment checks holes, concave edges and all components instead of comparing numeric areas", () => {
  const holed = box(0, 0, 10, 10);
  holed.coordinates[0].push(box(4, 4, 6, 6).coordinates[0][0]);
  assert.equal(
    geometry.cropAllocationError(box(3, 3, 7, 7), holed, []),
    "outsideFarm",
  );
  assert.equal(
    geometry.cropAllocationError(box(4.1, 4.1, 5.9, 5.9), holed, []),
    "outsideFarm",
  );
  const matchingHole = clone(holed);
  assert.equal(geometry.cropAllocationError(matchingHole, holed, []), null);
  const multi = {
    type: "MultiPolygon",
    coordinates: [
      ...box(1, 1, 2, 2).coordinates,
      ...box(7, 7, 8, 8).coordinates,
    ],
  };
  assert.equal(
    geometry.cropAllocationError(multi, box(0, 0, 10, 10), []),
    null,
  );
  assert.equal(
    geometry.cropAllocationError(multi, box(0, 0, 10, 10), [
      box(7.5, 7.5, 9, 9),
    ]),
    "overlap",
  );
  const concave = {
    type: "MultiPolygon",
    coordinates: [
      [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [7, 10],
          [7, 3],
          [3, 3],
          [3, 10],
          [0, 10],
          [0, 0],
        ],
      ],
    ],
  };
  const bridge = {
    type: "MultiPolygon",
    coordinates: [
      [
        [
          [1, 8],
          [9, 8],
          [1, 9],
          [1, 8],
        ],
      ],
    ],
  };
  assert.equal(
    geometry.cropAllocationError(bridge, concave, []),
    "outsideFarm",
  );
});
test("crop URL filters preserve backend pagination, draft state and the two supported historical statuses", () => {
  const { cropFilters } = load(feature + "cropFilters.ts");
  assert.deepEqual(
    clone(
      cropFilters({
        tab: "drafts",
        farm_id: "17",
        season_id: "2",
        page: "3",
        search: "अ".repeat(200),
      }),
    ),
    {
      status: "draft",
      farm_id: 17,
      season_id: 2,
      page: 3,
      per_page: 15,
      search: "अ".repeat(150),
    },
  );
  assert.equal(cropFilters({ tab: "history" }).status, "completed");
  assert.equal(
    cropFilters({ tab: "history", history_status: "cancelled" }).status,
    "cancelled",
  );
  const filters = cropFilters({
    page: "-2",
    farm_id: "NaN",
    season_id: "9007199254740999",
  });
  assert.equal(filters.page, 1);
  assert.equal(filters.farm_id, undefined);
  assert.equal(filters.season_id, undefined);
});
test("verified crop clients use web apiRequest, one draft ID, revisions and query-only edit discard for the three-step wizard", async () => {
  const calls = [];
  const { accountFarmCropsAPI: api, accountCropCatalogAPI: catalog } = load(
    "src/lib/apis/account/farm-crops.ts",
    {
      "server-only": {},
      "@/lib/api/request": {
        apiRequest: async (...args) => {
          calls.push(args);
          return { status: true, data: { id: 41 } };
        },
      },
    },
  );
  const selection = {
    farm_id: 3,
    crop_id: 7,
    crop_variety_id: null,
    season_id: 2,
    sowing_date: "2026-11-16",
  };
  const key = "00000000-0000-4000-8000-000000000001";
  await api.create(selection, key);
  await api.selection(41, 2, selection);
  await api.boundary(41, 3, {
    boundary_source: "farm_boundary",
    area_unit: "acre",
  });
  await api.discardEdit(41, 4);
  await api.finalize(41, 5);
  await api.map();
  await catalog.list("crops", { is_recommendate: true, per_page: 5 });
  assert.ok(calls.every(([, options]) => options.audience === "web"));
  assert.equal(calls[0][1].idempotencyKey, key);
  assert.equal(calls[0][1].data.sowing_date, "2026-11-16");
  assert.ok(!("sowing_method" in calls[0][1].data));
  assert.equal(calls[1][0], "/account/farm-crops/41/step-1");
  assert.equal(calls[1][1].data.revision, 2);
  assert.equal(calls[2][0], "/account/farm-crops/41/step-2");
  assert.equal(calls[3][1].method, "DELETE");
  assert.equal(calls[3][1].data, undefined);
  assert.equal(calls[3][1].params.revision, 4);
  assert.equal(calls[4][0], "/account/farm-crops/41/finalize");
  assert.deepEqual(clone(calls[5][1].params), { status: "active" });
  assert.equal(calls[6][1].params.is_recommendate, true);
  // The removed seed, soil and fertilizer wizard endpoints are gone.
  for (const removed of [
    "seed",
    "soil",
    "fertilizer",
    "seedRecommendation",
    "fertilizerRecommendation",
    "soilReport",
  ])
    assert.equal(api[removed], undefined, removed);
  for (const kind of ["arbitrary", "seeds", "fertilizers", "seedPrices"])
    assert.throws(() => catalog.list(kind), /Invalid catalogue/);
});
test("crop actions authenticate each call, retain 422 errors, flag revision conflicts and revalidate only successful activation", async () => {
  class ApiError extends Error {
    constructor(message, status, errors) {
      super(message);
      this.status = status;
      this.errors = errors;
    }
  }
  let auth = 0,
    mode = "ok";
  const paths = [];
  const errorMap = { sowing_date: ["Enter a valid sowing date."] };
  const api = {
    selection: async () => {
      if (mode === "invalid") throw new ApiError("invalid", 422, errorMap);
      if (mode === "conflict") throw new ApiError("changed", 409);
      return { status: true, data: { id: 8, revision: 4 } };
    },
    finalize: async () =>
      mode === "ok"
        ? { status: true, data: { id: 8, status: "active" } }
        : { status: false, data: null },
  };
  const actions = load("src/actions/account/farm-crops.ts", {
    "next-intl/server": { getTranslations: async () => (key) => key },
    "next/cache": { revalidatePath: (path) => paths.push(path) },
    "@/lib/userAuth/dal": {
      requireUser: async () => {
        auth++;
      },
    },
    "@/lib/api/ApiError": { ApiError },
    "@/lib/api/handleActionError": {
      handleActionError: async (error) => ({
        success: false,
        message: error.message,
        errors: error.errors,
      }),
    },
    "@/lib/apis/account/farm-crops": {
      accountFarmCropsAPI: api,
      accountCropCatalogAPI: {},
    },
  });
  assert.equal((await actions.saveCropSelection(8, 3, {})).data.revision, 4);
  mode = "invalid";
  assert.deepEqual(
    (await actions.saveCropSelection(8, 3, {})).errors,
    errorMap,
  );
  mode = "conflict";
  assert.equal((await actions.saveCropSelection(8, 3, {})).conflict, true);
  for (const removed of [
    "saveCropSeed",
    "saveCropSoil",
    "saveCropFertilizers",
    "getCropSeedRecommendation",
    "getCropFertilizerRecommendation",
    "downloadCropSoilReport",
  ])
    assert.equal(actions[removed], undefined, removed);
  await actions.finalizeFarmerCrop(8, 3);
  assert.equal(paths.length, 0);
  mode = "ok";
  await actions.finalizeFarmerCrop(8, 3);
  assert.deepEqual(paths, ["/account/crops"]);
  assert.equal(auth, 5);
});

const steps = ["crop_selection", "boundary", "review_save"];
function detail(next = 2, revision = 1, status = "draft") {
  return {
    id: 41,
    farm: { id: 8 },
    revision,
    status,
    next_step: next,
    completed_step: next - 1,
    can_finalize: next === 3,
    has_pending_edit: status === "active",
    wizard_progress: Object.fromEntries(
      steps.map((s, i) => [s, i + 1 < next ? "completed" : "pending"]),
    ),
  };
}
function wizardHarness({
  id,
  startStep,
  server = detail(),
  responses = {},
} = {}) {
  const runtime = hooks();
  const calls = [];
  const notices = [];
  let changed = 0,
    closed = 0,
    finalized = null;
  const actions = {
    getFarmerCrop: async (cropId) => {
      calls.push(["load", cropId]);
      return { success: true, data: server };
    },
    getCropReview: async (cropId) => {
      calls.push(["review", cropId]);
      return { success: true, data: server };
    },
    ...Object.fromEntries(
      [
        "createFarmerCrop",
        "saveCropSelection",
        "saveCropBoundary",
        "finalizeFarmerCrop",
        "deleteFarmerCrop",
        "discardCropEdit",
      ].map((name) => [
        name,
        async (...args) => {
          calls.push([name, ...args]);
          return responses[name]
            ? responses[name](...args)
            : { success: true, data: detail(3, 2), message: "saved" };
        },
      ]),
    ),
  };
  const deps = {
    react: runtime.react,
    "next-intl": { useTranslations: () => (key) => key },
    "react-hot-toast": {
      success: (message) => notices.push(message),
      error: (message) => notices.push(message),
    },
    "@headlessui/react": Object.fromEntries(
      [
        "Dialog",
        "DialogBackdrop",
        "DialogPanel",
        "DialogTitle",
        "Description",
      ].map((name) => [name, name]),
    ),
    "@/actions/account/farm-crops": actions,
    "@/icons": new Proxy({}, { get: (_, name) => name }),
    "./CropUi": {
      CropNotice: "Notice",
      cropButton: "button",
      cropPrimary: "primary",
    },
    "./CropWizardStepper": { default: "Stepper", cropSteps: steps },
  };
  for (const name of [
    "CropSelectionStep",
    "CropBoundaryStep",
    "CropReviewStep",
    "CropConfirmDialog",
  ])
    deps[`./${name}`] = name;
  const Component = load(feature + "CropWizardDialog.tsx", deps).default;
  const props = {
    id,
    startStep,
    onClose: () => closed++,
    onChanged: () => changed++,
    onSaved: (crop) => {
      finalized = crop;
    },
  };
  return {
    calls,
    notices,
    runtime,
    props,
    render: () => runtime.render(Component, props),
    get changed() {
      return changed;
    },
    get closed() {
      return closed;
    },
    get finalized() {
      return finalized;
    },
  };
}
test("new crop creation blocks duplicate submits, reuses its idempotency key after failure and advances only on success", async () => {
  let resolve;
  let count = 0;
  const h = wizardHarness({
    responses: {
      createFarmerCrop: () =>
        ++count === 1
          ? new Promise((r) => {
              resolve = r;
            })
          : { success: true, data: detail(2, 1) },
    },
  });
  const selection = nodes(h.render()).find(
    (n) => n.type === "CropSelectionStep",
  );
  const input = {
    farm_id: 1,
    crop_id: 2,
    season_id: 3,
    crop_variety_id: null,
    sowing_date: "2026-11-16",
  };
  const pending = selection.props.onSave(1, input);
  const duplicate = await selection.props.onSave(1, input);
  assert.equal(duplicate.success, false);
  assert.equal(h.calls.length, 1);
  assert.ok(nodes(h.render()).some((n) => n.type === "CropSelectionStep"));
  resolve({ success: false, message: "retry" });
  await pending;
  await nodes(h.render())
    .find((n) => n.type === "CropSelectionStep")
    .props.onSave(1, input);
  assert.equal(h.calls[0][2], h.calls[1][2]);
  const boundary = nodes(h.render()).find((n) => n.type === "CropBoundaryStep");
  assert.equal(boundary.props.crop.id, 41);
  assert.equal(h.changed, 1);
  h.runtime.cleanup();
});

test("Step 2 waits for the boundary API and advances directly to Review & Save with authoritative geometry, area and revision after one success toast", async () => {
  let resolve;
  const authoritative = {
    ...detail(3, 8),
    boundary_details: { boundary: box(75, 26, 75.001, 26.001) },
    calculated_area_sqm: "10000",
  };
  const h = wizardHarness({
    id: 41,
    server: detail(2, 7),
    responses: {
      saveCropBoundary: () =>
        new Promise((r) => {
          resolve = r;
        }),
    },
  });
  h.render();
  await tick();
  const step = nodes(h.render()).find((n) => n.type === "CropBoundaryStep");
  const values = {
    boundary_source: "farm_boundary",
    area_unit: "acre",
    boundary: authoritative.boundary_details.boundary,
  };
  const pending = step.props.onSave(2, values);
  assert.ok(nodes(h.render()).some((n) => n.type === "CropBoundaryStep"));
  assert.equal(h.notices.length, 0);
  assert.deepEqual(
    clone(h.calls.find((call) => call[0] === "saveCropBoundary")),
    ["saveCropBoundary", 41, 7, values],
  );
  resolve({ success: true, data: authoritative, message: "Boundary saved" });
  await pending;
  const tree = h.render();
  const next = nodes(tree).find((n) => n.type === "CropReviewStep");
  assert.equal(next.props.crop, authoritative);
  assert.deepEqual(h.notices, ["Boundary saved"]);
  // The primary action on Review & Save is "Save Crop"; no Skip action remains.
  const primary = nodes(tree).find((n) => n.props?.className === "primary");
  assert.ok(
    nodes(primary.props.children).includes("saveCrop") ||
      primary.props.children.includes("saveCrop"),
  );
  assert.ok(!JSON.stringify(tree).includes('"skip"'));
  h.runtime.cleanup();
});

test("closing before draft creation never offers to keep a draft that has not been saved", () => {
  const h = wizardHarness();
  const step = nodes(h.render()).find(
    (node) => node.type === "CropSelectionStep",
  );
  step.props.onDirty(true);
  const tree = h.render();
  tree.props.onClose();
  const confirm = nodes(h.render()).find(
    (node) => node.type === "CropConfirmDialog",
  );
  assert.equal(confirm.props.onAlternative, undefined);
  assert.equal(confirm.props.alternativeLabel, undefined);
  h.runtime.cleanup();
});

test("review shows only crop information, sowing date, maturity and the crop boundary with step edit links", () => {
  const runtime = hooks(),
    form = formHarness();
  const Component = load(feature + "CropReviewStep.tsx", {
    ...formDeps(runtime, form),
    "@/hooks/useAreaUnits": () => ({ label: (unit) => unit }),
    "@/lib/areaUnits": { formatArea: (value) => value },
    "@/components/common/maps/FarmBoundaryMap": "BoundaryMap",
    "../../_components/smart-actions/crop-details/CropDetailsSeed":
      "SeedDetails",
  }).default;
  const maturity = {
    maturity_status: "available",
    maturity_days_min: 148,
    maturity_days_max: 153,
    expected_harvest_date: null,
    expected_harvest_date_min: "2027-04-13",
    expected_harvest_date_max: "2027-04-18",
  };
  const crop = {
    id: 4,
    revision: 2,
    status: "draft",
    crop: { name: "Wheat" },
    farm: {
      name: "Mall 9 Bigha",
      village: "Bassi",
      tehsil: null,
      district: { name: "Jaipur" },
      state: { name: "Rajasthan" },
    },
    season: { name: "Rabi" },
    crop_variety: { name: "HD 2967" },
    sowing_date: "2026-11-16",
    cultivated_area: "2",
    area_unit: "acre",
    boundary_source: "manual_area",
    boundary_details: { farm_boundary: null, boundary: null },
    maturity,
    timeline_generated: false,
    validation_issues: {},
  };
  const edits = [];
  const tree = runtime.render(Component, {
    crop,
    onEdit: (step) => edits.push(step),
    onFinalize: async () => ({ success: true }),
  });
  const text = JSON.stringify(tree);
  assert.match(text, /16 Nov 2026/);
  assert.match(text, /Bassi, Jaipur, Rajasthan/);
  assert.match(text, /steps\.review_save/);
  assert.equal(
    nodes(tree).find((n) => n.type === "CropMaturityDetails").props.maturity,
    maturity,
  );
  for (const removed of [
    /expense/i,
    /soil/i,
    /fertilizer/i,
    /yield/i,
    /sowingMethod/,
  ])
    assert.doesNotMatch(text, removed);
  nodes(tree)
    .filter((n) => n.type === "CropSection" && n.props.action)
    .forEach((section) => section.props.action.props.onClick());
  assert.deepEqual(edits, [1, 2]);
  runtime.cleanup();
});
test("resume restores backend next_step/revision; a failed save keeps the current step and original draft", async () => {
  const h = wizardHarness({
    id: 41,
    server: detail(2, 8),
    responses: {
      saveCropBoundary: () => ({
        success: false,
        message: "invalid",
        errors: { cultivated_area: ["area"] },
      }),
    },
  });
  h.render();
  await tick();
  let tree = h.render();
  const boundary = nodes(tree).find((n) => n.type === "CropBoundaryStep");
  assert.equal(boundary.props.crop.revision, 8);
  await boundary.props.onSave(2, { boundary_source: "manual_area" });
  tree = h.render();
  assert.ok(nodes(tree).some((n) => n.type === "CropBoundaryStep"));
  assert.equal(
    h.calls.filter((call) => call[0] === "createFarmerCrop").length,
    0,
  );
  assert.equal(h.calls.at(-1)[2], 8);
  h.runtime.cleanup();
});
test("editing an active crop advances from the boundary to review and discarding never cancels the live crop", async () => {
  const h = wizardHarness({
    id: 41,
    server: detail(2, 10, "active"),
    responses: {
      saveCropBoundary: () => ({
        success: true,
        data: detail(3, 11, "active"),
      }),
    },
  });
  h.render();
  await tick();
  let tree = h.render();
  await nodes(tree)
    .find((n) => n.type === "CropBoundaryStep")
    .props.onSave(2, { boundary_source: "farm_boundary", area_unit: "acre" });
  tree = h.render();
  assert.ok(nodes(tree).some((n) => n.type === "CropReviewStep"));
  tree.props.onClose();
  tree = h.render();
  const confirm = nodes(tree).find((n) => n.type === "CropConfirmDialog");
  assert.equal(confirm.props.confirmLabel, "discardEdits");
  await confirm.props.onConfirm();
  assert.ok(
    h.calls.some((call) => call[0] === "discardCropEdit" && call[2] === 11),
  );
  assert.ok(!h.calls.some((call) => call[0] === "deleteFarmerCrop"));
  assert.equal(h.closed, 1);
  h.runtime.cleanup();
});
test("review is refreshed from the server and final save calls activation once without generating a timeline", async () => {
  let resolve;
  const server = detail(3, 12);
  const h = wizardHarness({
    id: 41,
    server,
    responses: {
      finalizeFarmerCrop: () =>
        new Promise((r) => {
          resolve = r;
        }),
    },
  });
  h.render();
  await tick();
  h.render();
  await tick();
  const review = nodes(h.render()).find((n) => n.type === "CropReviewStep");
  assert.ok(h.calls.some((c) => c[0] === "review"));
  const saving = review.props.onFinalize(12);
  assert.equal((await review.props.onFinalize(12)).success, false);
  assert.equal(h.calls.filter((c) => c[0] === "finalizeFarmerCrop").length, 1);
  resolve({ success: true, data: { ...server, status: "active" } });
  await saving;
  assert.equal(h.finalized.status, "active");
  assert.ok(!h.calls.some((c) => /timeline/i.test(c[0])));
  h.runtime.cleanup();
});
test("English/Hindi crop messages match, interpolation is preserved and every literal feature key resolves", () => {
  const messages = Object.fromEntries(
    ["en", "hi"].map((locale) => [
      locale,
      JSON.parse(fs.readFileSync(`src/messages/${locale}.json`, "utf8")),
    ]),
  );
  const flatten = (o, p = "") =>
    Object.fromEntries(
      Object.entries(o).flatMap(([k, v]) =>
        typeof v === "object"
          ? Object.entries(flatten(v, `${p}${k}.`))
          : [[p + k, v]],
      ),
    );
  const en = flatten(messages.en.farmerCrops),
    hi = flatten(messages.hi.farmerCrops);
  assert.deepEqual(Object.keys(en), Object.keys(hi));
  for (const key of Object.keys(en))
    assert.deepEqual(en[key].match(/\{\w+\}/g), hi[key].match(/\{\w+\}/g), key);
  const files = fs
    .readdirSync(feature)
    .filter((f) => f.endsWith("tsx"))
    .map((f) => feature + f)
    .concat([
      "src/components/common/maps/CropInfoWindow.tsx",
      "src/actions/account/farm-crops.ts",
    ]);
  const missing = [];
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/\bt\(\s*["']([^"']+)["']/g))
      if (typeof en[match[1]] !== "string")
        missing.push(`${file}: ${match[1]}`);
  }
  assert.deepEqual(missing, []);
  for (const locale of ["en", "hi"]) {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "farmerCrops",
    });
    assert.match(t("tabs.drafts", { count: 3 }), /3/);
    // A key the crop screens use; timelineUnavailable was removed (ea37c2c).
    assert.equal(
      t("timelineNotGenerated"),
      messages[locale].farmerCrops.timelineNotGenerated,
    );
  }
});

test("boundary step has no heading, choice buttons or unit picker and keeps a supported crop unit", async () => {
  const h = boundaryStepHarness({ crop: { area_unit: "bigha" } });
  let tree = await h.mount();
  for (const removed of ["h2", "AreaUnitSelect"])
    assert.equal(
      nodes(tree).some((n) => n.type === removed),
      false,
      removed,
    );
  for (const label of ["useFarmBoundary", "drawCustom", "boundaryDescription"])
    assert.equal(
      nodes(tree).some((n) => n.props?.children === label),
      false,
      label,
    );
  assert.equal(h.form.values.area_unit, "acre", "falls back to the farm unit");
  assert.equal(h.editor.collapsibleTools, undefined);
  assert.equal(h.editor.toolbar, undefined);

  const kept = boundaryStepHarness({ crop: { area_unit: "hectare" } });
  await kept.mount();
  assert.equal(kept.form.values.area_unit, "hectare", "a valid unit is kept");
  kept.runtime.cleanup();

  const manual = boundaryStepHarness({ overview: { farm_boundary: null } });
  tree = await manual.mount();
  const field = nodes(tree).find(
    (n) => n.type === "CropField" && n.props.id === "crop-manual-area",
  );
  assert.equal(field.props.label, 'areaInUnit:{"unit":"Acre"}');
  manual.setSaveResult({
    success: false,
    errors: { area_unit: ["The selected area unit is invalid."] },
  });
  manual.form.values.cultivated_area = "2";
  tree = manual.render();
  await manual.submit();
  tree = manual.render();
  assert.ok(
    nodes(tree).some(
      (n) =>
        n.type === "CropNotice" &&
        n.props.children === "The selected area unit is invalid.",
    ),
    "backend unit errors stay visible without the picker",
  );
  manual.runtime.cleanup();
  h.runtime.cleanup();
});

const toPoints = (coordinates) =>
  coordinates.map(([lng, lat]) => ({ lat, lng }));
test("live conflict preview marks corners and edges outside the farm (first) or over another crop, matching crop allocation", () => {
  const farm = box(0, 0, 10, 10);
  const crop = box(6, 0, 10, 4);
  const limits = { inside: farm, avoid: [crop] };
  const check = (coordinates, closed = true) =>
    clone(geometry.boundaryConflicts(toPoints(coordinates), limits, closed));
  assert.deepEqual(
    check([
      [0, 0],
      [6, 0],
      [6, 4],
      [0, 4],
    ]),
    {
      vertices: [null, null, null, null],
      edges: [null, null, null, null],
      enclosed: null,
    },
    "following the farm edge and sharing a crop edge are allowed",
  );
  const leaving = [
    [2, 6],
    [12, 6],
    [8, 9],
  ];
  assert.deepEqual(check(leaving), {
    vertices: [null, "outside", null],
    edges: ["outside", "outside", null],
    enclosed: null,
  });
  assert.deepEqual(
    check(leaving, false).edges,
    ["outside", "outside"],
    "an open drawing has no closing edge yet",
  );
  const overlapping = [
    [2, 2],
    [8, 2],
    [8, 6],
    [2, 6],
  ];
  assert.deepEqual(check(overlapping), {
    vertices: [null, "overlap", null, null],
    edges: ["overlap", "overlap", null, null],
    enclosed: null,
  });
  assert.equal(
    geometry.cropAllocationError(
      geometry.pointsToBoundary(toPoints(overlapping)),
      farm,
      [crop],
    ),
    "overlap",
  );
  assert.deepEqual(
    check([
      [4, 2],
      [12, 2],
      [12, 3],
      [4, 3],
    ]).edges,
    ["outside", "outside", "outside", null],
    "outside wins over overlap on the same edge",
  );
  const surrounding = clone(
    geometry.boundaryConflicts(
      toPoints([
        [1, 1],
        [9, 1],
        [9, 9],
        [1, 9],
      ]),
      { inside: farm, avoid: [box(4, 4, 5, 5)] },
      true,
    ),
  );
  assert.deepEqual(surrounding.edges, [null, null, null, null]);
  assert.equal(surrounding.enclosed, 0, "a surrounded crop is reported");
  const notched = {
    type: "MultiPolygon",
    coordinates: [
      [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [6, 10],
          [6, 4],
          [4, 4],
          [4, 10],
          [0, 10],
          [0, 0],
        ],
      ],
    ],
  };
  assert.deepEqual(
    clone(
      geometry.boundaryConflicts(
        toPoints([
          [2, 8],
          [8, 8],
        ]),
        { inside: notched, avoid: [] },
        false,
      ),
    ),
    { vertices: [null, null], edges: ["outside"], enclosed: null },
    "both corners inside, but the edge crosses the notch",
  );
});

function conflictLayerHarness(props) {
  const runtime = hooks();
  const created = [],
    overlays = [],
    shielded = [];
  class OverlayView {
    constructor() {
      overlays.push(this);
    }
    setMap(map) {
      const previous = this.map;
      this.map = map;
      if (map && !previous) this.onAdd?.();
      if (!map && previous) this.onRemove?.();
    }
    getPanes() {
      return { floatPane: { appendChild() {} } };
    }
    getProjection() {
      return { fromLatLngToDivPixel: ({ lat, lng }) => ({ x: lng, y: lat }) };
    }
    static preventMapHitsAndGesturesFrom(element) {
      shielded.push(element);
    }
  }
  const shape = (kind) =>
    function (options) {
      const item = {
        kind,
        options,
        map: options?.map,
        setMap: (map) => (item.map = map),
        addGeoJson: (value) => (item.geojson = value),
        setStyle: (value) => (item.style = value),
      };
      created.push(item);
      return item;
    };
  const sdk = {
    OverlayView,
    Polyline: shape("line"),
    Data: shape("data"),
    SymbolPath: { CIRCLE: 0 },
    event: { clearInstanceListeners() {} },
  };
  const Layer = load(
    "src/components/common/maps/BoundaryConflictLayer.tsx",
    {
      react: runtime.react,
      "react-dom": {
        createPortal: (child) => ({
          type: "Portal",
          props: { children: child },
        }),
      },
      "next-intl": { useTranslations: () => (key) => key },
      "@/icons": new Proxy({}, { get: (_, name) => name }),
      "@/app/[locale]/(account)/account/(protected)/_components/farmGeometry":
        geometry,
      "@/components/common/Tooltip": "Tooltip",
    },
    { document: { createElement: () => ({ style: {}, remove() {} }) } },
  ).default;
  const current = {
    sdk,
    map: {},
    closed: true,
    limits: {
      inside: box(0, 0, 10, 10),
      avoid: [box(6, 0, 10, 4)],
      messages: { outside: "outsideFarm", overlap: "overlap" },
    },
    ...props,
  };
  const render = (next = {}) => {
    Object.assign(current, next);
    runtime.render(Layer, current);
    return runtime.render(Layer, current);
  };
  const live = () => created.filter((item) => item.map);
  const alert = (tree) => nodes(tree).find((n) => n.props?.role === "alert");
  return { render, runtime, live, alert, overlays, shielded };
}

test("conflict layer paints outside edges red, overlaps orange, and shows a wide alert with Undo while drawing", () => {
  let undone = 0;
  const h = conflictLayerHarness({
    points: toPoints([
      [2, 6],
      [12, 6],
      [8, 9],
    ]),
    onUndo: () => undone++,
  });
  let tree = h.render();
  const lines = h.live().filter((item) => item.kind === "line");
  assert.deepEqual(
    lines.map((line) => line.options.strokeColor),
    ["#f04438", "#f04438"],
  );
  assert.equal(
    lines.every((line) => line.options.clickable === false),
    true,
  );
  const corners = h.live().find((item) => item.kind === "data");
  assert.deepEqual(
    clone(corners.geojson.features.map((feature) => feature.id)),
    [1],
  );
  assert.equal(
    corners.style({ getProperty: () => "outside" }).icon.fillColor,
    "#f04438",
  );
  let alert = h.alert(tree);
  assert.match(alert.props.className, /bg-error-600/);
  assert.match(alert.props.className, /w-max/, "sized to its text");
  assert.doesNotMatch(alert.props.className, /max-w-56/);
  assert.equal(
    nodes(alert).some((n) => n.props?.children === "outsideFarm"),
    true,
  );
  const undo = nodes(alert).find((n) => n.type === "button");
  assert.equal(undo.props["aria-label"], "wizard.undoPoint");
  assert.equal(undo.props.type, "button");
  undo.props.onClick();
  assert.equal(undone, 1);
  assert.equal(h.shielded.length, 1, "taps on the alert never add points");

  tree = h.render({
    points: toPoints([
      [2, 2],
      [8, 2],
      [8, 6],
      [2, 6],
    ]),
    onUndo: undefined,
  });
  assert.deepEqual(
    h
      .live()
      .filter((item) => item.kind === "line")
      .map((line) => line.options.strokeColor),
    ["#fb6514", "#fb6514"],
  );
  alert = h.alert(tree);
  assert.match(alert.props.className, /bg-orange-600/);
  assert.equal(
    nodes(alert).some((n) => n.props?.children === "overlap"),
    true,
  );
  assert.equal(
    nodes(alert).some((n) => n.type === "button"),
    false,
    "no Undo once the shape is closed or being edited",
  );

  tree = h.render({
    points: toPoints([
      [1, 5],
      [5, 5],
      [5, 9],
      [1, 9],
    ]),
  });
  assert.equal(h.live().length, 0, "nothing coloured once the shape is clear");
  assert.equal(h.alert(tree), undefined);
  h.runtime.cleanup();
  assert.equal(
    h.overlays.every((overlay) => !overlay.map),
    true,
  );
});

test("conflict layer outlines a crop the closed shape surrounds in orange", () => {
  const h = conflictLayerHarness({
    points: toPoints([
      [1, 1],
      [9, 1],
      [9, 9],
      [1, 9],
    ]),
    limits: {
      inside: box(0, 0, 10, 10),
      avoid: [box(4, 4, 5, 5)],
      messages: { outside: "outsideFarm", overlap: "overlap" },
    },
  });
  const tree = h.render();
  const lines = h.live().filter((item) => item.kind === "line");
  assert.equal(lines.length, 1);
  assert.equal(lines[0].options.strokeColor, "#fb6514");
  assert.equal(lines[0].options.path.length, 5);
  assert.ok(h.alert(tree));
  h.runtime.cleanup();
});

test("crop step limits drawing to the farm and away from existing crop boundaries", async () => {
  const occupied = box(75, 26, 75.0005, 26.001);
  const h = boundaryStepHarness({
    overview: {
      can_use_full_farm_boundary: false,
      existing_active_crops: [
        {
          id: 99,
          boundary: occupied,
          crop_name: "Wheat",
          crop_color: "gold",
          cultivated_area: "1",
          area_unit: "acre",
        },
      ],
    },
  });
  await h.mount();
  const limits = h.editor.limits;
  assert.deepEqual(clone(limits), {
    inside: h.occupancy.farm_boundary,
    avoid: [occupied],
    messages: { outside: "outsideFarm", overlap: "overlap" },
  });
  assert.equal(h.editor.limits, limits, "stable between renders");
  h.runtime.cleanup();
});
