const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const root =
  "src/app/[locale]/(admin)/admin/(pages)/fertilizer-recommendations/_components/";
const clone = (value) => JSON.parse(JSON.stringify(value));
/** Values built inside vm contexts have other prototypes; compare plain copies. */
const same = (actual, expected, message) =>
  assert.deepEqual(clone(actual), clone(expected), message);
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
  getLocale: async () => "hi",
};
const errorHandler = load("src/lib/api/handleActionError.ts", {
  "server-only": {},
  "next/navigation": {
    unstable_rethrow(error) {
      if (error.controlFlow) throw error;
    },
  },
  "next-intl/server": translations,
  "@/lib/api/ApiError": { ApiError },
});
const payload = {
  crop_id: 3,
  variety_scope: "specific",
  crop_variety_ids: [5, 6],
  season_scope: "specific",
  season_ids: [7],
  region_scope: "specific",
  region_ids: [12],
  irrigation_condition: null,
  is_verified: false,
  is_active: false,
  nutrients: [
    {
      nutrient_code: "N",
      soil_status: "general",
      recommended_quantity: "0.0000",
      unit_code: "kg",
      area_unit_code: "ha",
    },
  ],
};
const generalRows = payload.nutrients.map(
  ({ soil_status, recommended_quantity, ...row }) => ({
    ...row,
    quantities: { [soil_status]: recommended_quantity },
    units_checked: false,
  }),
);
/** One saved API row, as the resource returns it. */
const savedRow = (overrides = {}) => ({
  ...payload.nutrients[0],
  id: 20,
  soil_test_standard_code: null,
  soil_test_standard_label: null,
  soil_test_standard_available: false,
  nutrient_label: "Backend Nitrogen",
  soil_status_label: "Backend General",
  status_name: { en: "General", hi: "सामान्य" },
  light: null,
  stale: false,
  stale_message: null,
  unit_label: "Backend kg",
  area_unit_label: "Backend hectare",
  created_at: null,
  updated_at: null,
  ...overrides,
});
const level = (status_code, light = "red") => ({
  status_code,
  name: { en: `Level ${status_code}`, hi: `स्तर ${status_code}` },
  light,
  range_label: `range ${status_code}`,
});
const soilTest = (code, codes) => ({
  available: true,
  standard: {
    code,
    parameter_label: `Parameter ${code}`,
    method_label: "DTPA",
    unit_label: "mg/kg",
  },
  levels: codes.map((status) => level(status)),
  reason: null,
});
const unavailable = (reason) => ({
  available: false,
  standard: null,
  levels: [],
  reason,
});
/** The resource's nutrient_groups for saved rows, with the nutrient's current soil test. */
function groupsFor(rows, tests = {}) {
  return [...new Set(rows.map((row) => row.nutrient_code))].map((code) => {
    const test =
      tests[code] ?? unavailable(`The ${code} standard is not active.`);
    return {
      nutrient_code: code,
      nutrient_label: `Backend ${code}`,
      general:
        rows.find(
          (row) => row.nutrient_code === code && row.soil_status === "general",
        ) ?? null,
      soil_test_rows: rows.filter(
        (row) => row.nutrient_code === code && row.soil_status !== "general",
      ),
      levels: test.levels,
      soil_test: test,
    };
  });
}
const record = {
  ...payload,
  id: 4,
  crop_name: "Mustard",
  crop_image_url: "/images/crop.png",
  crop_color: null,
  crop: {
    id: 3,
    name: "Mustard",
    image_url: "/images/crop.png",
    crop_color: null,
  },
  varieties_count: 2,
  varieties: [
    { id: 5, name: "Pusa Bold", is_active: true },
    { id: 6, name: "Brijraj", is_active: false },
  ],
  seasons_count: 1,
  seasons: [{ id: 7, name: "Rabi", is_active: true }],
  regions_count: 1,
  regions: [
    {
      id: 12,
      parent_id: 1,
      name: "Saved district",
      region_type: "district",
      is_active: false,
      state: { id: 1, name: "State", is_active: true },
    },
  ],
  has_general: true,
  has_soil_test_based: false,
  irrigation_condition_label: "Backend Unrestricted",
  nutrients: [savedRow()],
  nutrient_groups: groupsFor([savedRow()]),
  nutrient_plan_summary: {
    nutrients_count: 1,
    records_count: 1,
    soil_statuses_count: 1,
  },
  permissions: { can_manage: true, can_activate: true, can_verify: true },
  created_at: null,
  updated_at: null,
};
const scopes = [
  { value: "all", label: "Backend All" },
  { value: "specific", label: "Backend Specific" },
];
const configuration = {
  coverage_options: [
    { value: "all", label: "All" },
    { value: "general_only", label: "Backend General Only" },
    { value: "soil_test_based_only", label: "Backend Soil Only" },
    { value: "both", label: "Backend Both" },
  ],
  variety_scopes: scopes,
  season_scopes: scopes,
  region_scopes: scopes,
  irrigation_conditions: [{ value: "irrigated", label: "Backend Irrigated" }],
  nutrient_codes: [
    { value: "N", label: "Backend Nitrogen" },
    { value: "S", label: "Backend Sulphur" },
  ],
  unit_codes: [{ value: "kg", label: "Backend kg" }],
  area_unit_codes: [{ value: "ha", label: "Backend hectare" }],
  resolved_standard_by_nutrient: {
    N: {
      nutrient_code: "N",
      soil_test: unavailable("The N standard is not verified."),
    },
    S: {
      nutrient_code: "S",
      soil_test: unavailable("No soil test standard is linked to S."),
    },
  },
};
const statistics = {
  total: 84,
  verified: 62,
  pending_verification: 22,
  general_coverage: 70,
  soil_test_based_coverage: 20,
  active: 48,
};
const pagination = {
  current_page: 1,
  per_page: 15,
  last_page: 2,
  total: 16,
  from: 1,
  to: 15,
};
const states = [
  {
    id: 1,
    name: "State",
    is_active: true,
    districts: [
      { id: 11, name: "Active", is_active: true },
      { id: 12, name: "Saved district", is_active: false },
      { id: 13, name: "Inactive", is_active: false },
    ],
  },
];
const ok = (data) => ({ status: true, data, message: "Backend saved" });
function serviceHarness(responses = [], admin = { is_super_user: true }) {
  const calls = [],
    invalidations = [];
  const service = load("src/lib/apis/admin/fertilizerRecommendations.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (url, options = {}) => {
        calls.push({ url, options });
        const next = responses.shift();
        if (next instanceof Error || next instanceof ApiError) throw next;
        return next;
      },
    },
  });
  const actions = load("src/actions/admin/fertilizerRecommendations.ts", {
    "next/cache": { revalidatePath: (...args) => invalidations.push(args) },
    "next-intl/server": translations,
    "@/lib/auth/dal": {
      requireAdmin: async () => {
        if (!admin) throw new ApiError("Sign in", 401);
        return admin;
      },
    },
    "@/lib/apis/admin/fertilizerRecommendations": service,
    "@/lib/api/handleActionError": errorHandler,
  });
  return {
    service: service.fertilizerRecommendationsAPI,
    actions,
    calls,
    invalidations,
  };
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
      useId: () => "nutrient-input",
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
      useEffect() {},
      useTransition: () => [
        false,
        (fn) => {
          pending = Promise.resolve(fn());
        },
      ],
    },
  };
}
const mock = (name) => ({ __esModule: true, default: name });
const ui = {
  "@headlessui/react": {
    Disclosure: "disclosure",
    DisclosureButton: "disclosureButton",
    DisclosurePanel: "disclosurePanel",
  },
  "next-intl": { useTranslations: () => t, useLocale: () => "hi" },
  "@/i18n/navigation": {
    Link: ({ href, children, ...props }) =>
      jsx.jsx("a", { ...props, href, children }),
  },
  "@/components/admin/form/input/Checkbox": mock("checkbox"),
  "@/app/[locale]/(admin)/admin/(pages)/soil-test-standards/_components/StandardLevels":
    {
      LIGHT_DOT: {
        red: "bg-error-500",
        amber: "bg-warning-500",
        green: "bg-success-500",
        grey: "bg-gray-400",
      },
    },
  "@/icons": new Proxy({}, { get: (_, key) => key }),
  "@/components/admin/common/ComponentCard": mock("card"),
  "@/components/admin/common/FilterSelect": mock("select"),
  "@/components/admin/common/ProductConfirmDialog": mock("confirm"),
  "@/components/admin/form/input/InputField": mock("input"),
  "@/components/admin/form/Label": mock("label"),
  "@/components/admin/form/switch/Switch": mock("switch"),
  "@/components/common/Tooltip": mock("tooltip"),
  "@/components/common/ImagePreview": mock("image"),
  "@/components/admin/ui/badge/Badge": mock("badge"),
  "@/components/admin/ui/table": {
    Table: "table",
    TableHeader: "thead",
    TableBody: "tbody",
    TableRow: "tr",
    TableCell: "td",
  },
  "@/app/[locale]/(admin)/admin/(pages)/crop-stage-timelines/_components/TimelineRelationSelect":
    mock("relation"),
  "@/app/[locale]/(admin)/admin/(pages)/crop-activity-templates/_components/CropActivityTemplateMultiSelect":
    mock("multi"),
  "@/app/[locale]/(admin)/admin/(pages)/crop-activity-timeline-builders/_components/ApplicabilityFields":
    { ScopeCards: "scope" },
};
const regionModule = load(
  "src/components/admin/common/RegionScopeSelector.tsx",
  { ...ui, "./DistrictCheckboxTree": mock("tree") },
);
function formHarness(
  initialRecord = record,
  response = async () => ({ success: false, message: "Retry" }),
  testConfiguration = configuration,
) {
  const state = hooks(),
    rules = {},
    errors = [],
    calls = [],
    pushes = [],
    notices = [],
    triggered = [];
  let values,
    pending = Promise.resolve();
  const nested = (name) =>
    name
      ? name.split(".").reduce((value, key) => value?.[key], values)
      : values;
  const form = {
    control: {},
    formState: { errors: {}, isSubmitting: false },
    register(name, rule) {
      rules[name] = rule;
      return {
        name,
        onChange(event) {
          values[name] = event.target.value;
          rule?.onChange?.(event);
        },
      };
    },
    getValues: nested,
    setValue(name, value) {
      const keys = name.split(".");
      let target = values;
      for (const key of keys.slice(0, -1)) target = target[key];
      target[keys.at(-1)] = value;
    },
    setError(name, error) {
      errors.push({ name, ...error });
    },
    clearErrors() {},
    trigger: async (name) => triggered.push(name),
    handleSubmit: (fn) => () => {
      pending = Promise.resolve(fn(values));
      return pending;
    },
  };
  const Form = load(root + "FertilizerRecommendationForm.tsx", {
    ...ui,
    react: state.react,
    "react-hook-form": {
      Controller: "controller",
      useForm(options) {
        values ??= clone(options.defaultValues);
        return form;
      },
      useWatch: ({ name }) => nested(name),
    },
    "@/components/admin/common/RegionScopeSelector": {
      ...mock("regions"),
      validDistrictSelection: regionModule.validDistrictSelection,
    },
    "@/i18n/navigation": {
      useRouter: () => ({ push: (href) => pushes.push(href), refresh() {} }),
    },
    "react-hot-toast": {
      __esModule: true,
      default: {
        success: (message) => notices.push(["success", message]),
        error: (message) => notices.push(["error", message]),
      },
    },
    "@/actions/admin/fertilizerRecommendations": {
      saveFertilizerRecommendation: async (...args) => {
        calls.push(clone(args));
        return response(...args);
      },
    },
    "./NutrientRecommendations": mock("nutrients"),
    "./RecommendationSummary": mock("summary"),
  }).default;
  function render() {
    state.reset();
    return Form({
      recommendation: initialRecord,
      configuration: testConfiguration,
      choices: {},
      selections: {},
      states,
    });
  }
  render();
  function bind(name) {
    const element = findAll(
      render(),
      (element) => element.type === "controller" && element.props.name === name,
    )[0];
    rules[name] = element.props.rules;
    return element.props.render({
      field: {
        name,
        value: nested(name),
        onChange: (value) => (values[name] = value),
        onBlur() {},
        ref() {},
      },
    });
  }
  return {
    render,
    bind,
    values: () => values,
    rules,
    errors,
    calls,
    pushes,
    notices,
    triggered,
    form,
    async submit() {
      findAll(render(), (element) => element.type === "form")[0].props.onSubmit(
        {},
      );
      await pending;
    },
  };
}

test("client uses all verified configuration/statistics/CRUD/publication/duplicate routes and exact methods", async () => {
  const h = serviceHarness();
  await h.service.configuration();
  await h.service.statistics();
  await h.service.options();
  await h.service.list({ is_verified: "0", is_active: "0", page: 2 });
  await h.service.show(4);
  await h.service.create(payload);
  await h.service.update(4, payload);
  await h.service.updateStatus(4, false);
  await h.service.updateVerification(4, false);
  await h.service.duplicate(4);
  await h.service.delete(4);
  assert.deepEqual(
    h.calls.map((call) => [
      call.url.replace("/admin/fertilizer-recommendations", ""),
      call.options.method ?? "GET",
    ]),
    [
      ["/configuration", "GET"],
      ["/statistics", "GET"],
      ["/options", "GET"],
      ["", "GET"],
      ["/4", "GET"],
      ["", "POST"],
      ["/4", "PATCH"],
      ["/4/status", "PATCH"],
      ["/4/verification-status", "PATCH"],
      ["/4/duplicate", "POST"],
      ["/4", "DELETE"],
    ],
  );
  assert.deepEqual(clone(h.calls[7].options.data), { is_active: false });
  assert.deepEqual(clone(h.calls[8].options.data), { is_verified: false });
  assert.equal(h.calls[10].options.data, undefined);
  assert.equal(h.calls[3].options.params.is_verified, "0");
});
test("complete saves allowlist only the five-table contract, preserve zero and clear every All mapping", async () => {
  const h = serviceHarness([ok(record), ok(record)]);
  const result = await h.actions.saveFertilizerRecommendation(null, {
    ...payload,
    source_id: 99,
    reference_code: "removed",
    nutrients: [{ ...payload.nutrients[0], id: 99, notes: "removed" }],
  });
  assert.equal(result.success, true);
  assert.deepEqual(clone(h.calls[0].options.data), payload);
  await h.actions.saveFertilizerRecommendation(4, {
    ...payload,
    variety_scope: "all",
    season_scope: "all",
    region_scope: "all",
  });
  for (const key of ["crop_variety_ids", "season_ids", "region_ids"])
    assert.deepEqual(clone(h.calls[1].options.data[key]), []);
  assert.equal(h.invalidations.length, 6);
});
test("every action requires authentication and dedicated review operations enforce reviewer permission", async () => {
  const unauthenticated = serviceHarness([], null);
  for (const [name, args] of [
    ["saveFertilizerRecommendation", [null, payload]],
    ["getFertilizerRecommendation", [4]],
    ["updateFertilizerRecommendationStatus", [4, false]],
    ["updateFertilizerRecommendationVerification", [4, true]],
    ["duplicateFertilizerRecommendation", [4]],
    ["deleteFertilizerRecommendation", [4]],
  ])
    assert.equal((await unauthenticated.actions[name](...args)).success, false);
  assert.equal(unauthenticated.calls.length, 0);
  const ordinary = serviceHarness([ok(record), ok(record)], {
    is_super_user: false,
  });
  assert.equal(
    (await ordinary.actions.updateFertilizerRecommendationVerification(4, true))
      .success,
    false,
  );
  assert.equal(
    (await ordinary.actions.updateFertilizerRecommendationStatus(4, true))
      .success,
    false,
  );
  assert.equal(
    (await ordinary.actions.updateFertilizerRecommendationStatus(4, false))
      .success,
    true,
  );
  assert.equal(
    (await ordinary.actions.saveFertilizerRecommendation(null, payload))
      .success,
    true,
  );
  assert.equal(ordinary.calls.length, 2);
});
test("422 errors and 409 conflicts remain recoverable; failed writes do not refresh and 5xx stays private", async () => {
  const errors = {
    "nutrients.0.recommended_quantity": ["Invalid quantity"],
    "region_ids.0": ["Inactive district"],
  };
  const h = serviceHarness([
    new ApiError("Validation", 422, errors),
    new ApiError("History protected", 409),
    new ApiError("Secret SQL details", 500),
  ]);
  assert.deepEqual(
    clone((await h.actions.saveFertilizerRecommendation(4, payload)).errors),
    errors,
  );
  assert.equal(
    (await h.actions.deleteFertilizerRecommendation(4)).message,
    "History protected",
  );
  assert.doesNotMatch(
    (await h.actions.duplicateFertilizerRecommendation(4)).message,
    /Secret|SQL/,
  );
  assert.equal(h.invalidations.length, 0);
});
test("reads preserve Next control flow and do not invalidate data; every successful mutation does", async () => {
  const h = serviceHarness([
    ok(record),
    ok(record),
    ok(record),
    ok(record),
    ok(null),
  ]);
  assert.equal((await h.actions.getFertilizerRecommendation(4)).data.id, 4);
  assert.equal(h.invalidations.length, 0);
  await h.actions.updateFertilizerRecommendationVerification(4, true);
  await h.actions.updateFertilizerRecommendationStatus(4, false);
  await h.actions.duplicateFertilizerRecommendation(4);
  await h.actions.deleteFertilizerRecommendation(4);
  assert.equal(h.invalidations.length, 12);
  const controlFlow = Object.assign(new Error("Redirect"), {
    controlFlow: true,
  });
  await assert.rejects(
    serviceHarness([controlFlow]).actions.getFertilizerRecommendation(4),
    (error) => error === controlFlow,
  );
});
test("shared form restores all mappings, inactive records and explicit zero; creates start unpublished without fake quantities", () => {
  const edited = formHarness();
  assert.equal(edited.values().nutrients[0].quantities.general, "0.0000");
  for (const key of ["crop_variety_ids", "season_ids", "region_ids"])
    assert.deepEqual(edited.values()[key], payload[key]);
  assert.equal(
    edited.bind("crop_variety_ids").props.initialSelected[1].is_active,
    false,
  );
  const created = formHarness(null);
  assert.equal(created.values().is_verified, false);
  assert.equal(created.values().is_active, false);
  assert.deepEqual(created.values().nutrients, []);
  assert.equal(
    findAll(
      created.render(),
      (element) =>
        element.type === "input" && element.props.name === "source_id",
    ).length,
    0,
  );
});
test("changing crop clears incompatible varieties, revalidates global seasons and preserves nutrient quantities", () => {
  const h = formHarness();
  h.bind("crop_id").props.onChange("8");
  assert.deepEqual(clone(h.values().crop_variety_ids), []);
  assert.deepEqual(h.values().season_ids, [7]);
  assert.deepEqual(h.triggered, ["season_ids", "nutrients"]);
  assert.equal(h.values().nutrients[0].quantities.general, "0.0000");
});
test("All/Specific scopes clear mappings and require selections; region selector preserves eligible historical districts", () => {
  const h = formHarness();
  h.bind("variety_scope").props.onChange("all");
  h.bind("season_scope").props.onChange("all");
  assert.deepEqual(clone(h.values().crop_variety_ids), []);
  assert.deepEqual(clone(h.values().season_ids), []);
  h.bind("variety_scope").props.onChange("specific");
  h.bind("crop_variety_ids");
  assert.notEqual(h.rules.crop_variety_ids.validate([]), true);
  const regions = h.bind("region_ids");
  regions.props.scopeInput.onChange({ target: { value: "all" } });
  assert.deepEqual(clone(h.values().region_ids), []);
  assert.equal(
    regionModule.validDistrictSelection([11, 12], states, [12]),
    true,
  );
  assert.equal(regionModule.validDistrictSelection([13], states, [12]), false);
  assert.equal(
    regionModule.validDistrictSelection([11, 11], states, []),
    false,
  );
});
test("a complete create uses one request and success navigation; field errors preserve zero and every relationship for retry", async () => {
  const h = formHarness(null, async () => ({
    success: true,
    message: "Saved",
    data: record,
  }));
  Object.assign(h.values(), clone(payload), {
    crop_id: "3",
    irrigation_condition: "",
    nutrients: clone(generalRows),
  });
  await h.submit();
  assert.equal(h.calls.length, 1);
  assert.deepEqual(h.calls[0], [null, payload]);
  assert.deepEqual(h.pushes, ["/admin/fertilizer-recommendations"]);
  assert.equal(h.notices[0][0], "success");
  const failed = formHarness(record, async () => ({
    success: false,
    message: "Correct fields",
    errors: {
      "nutrients.0.recommended_quantity": ["Quantity error"],
      "crop_variety_ids.0": ["Variety error"],
      nutrients: ["Nutrients error"],
    },
  }));
  const before = clone(failed.values());
  await failed.submit();
  assert.deepEqual(failed.values(), before);
  assert.equal(failed.pushes.length, 0);
  assert.deepEqual(
    failed.errors.map((error) => error.name),
    ["nutrients.0.quantities.general", "crop_variety_ids", "nutrients", "root"],
  );
});
/** Renders child components too, so their inputs and rules can be inspected. */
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
function nutrientHarness(
  rows = generalRows,
  testConfiguration = configuration,
  groups = [],
) {
  const h = formHarness();
  h.values().nutrients = clone(rows);
  const state = hooks();
  const rules = {};
  const effects = [];
  const Nutrients = load(root + "NutrientRecommendations.tsx", {
    ...ui,
    react: { ...state.react, useEffect: (fn) => effects.push(fn) },
    "react-hook-form": {
      Controller: "controller",
      useWatch: () => h.values(),
      useFieldArray({ rules: rule }) {
        rules.nutrients = rule;
        return {
          fields: h
            .values()
            .nutrients.map((row, index) => ({ id: `row-${index}` })),
          append: (row) => h.values().nutrients.push(row),
          remove: (index) => h.values().nutrients.splice(index, 1),
          update: (index, row) => (h.values().nutrients[index] = row),
        };
      },
    },
  }).default;
  const register = h.form.register;
  h.form.register = (name, rule) => {
    rules[name] = rule;
    return register(name, rule);
  };
  const render = () => {
    state.reset();
    return expand(
      Nutrients({
        form: h.form,
        configuration: testConfiguration,
        groups,
        busy: false,
      }),
    );
  };
  render();
  const bind = (name) => {
    const item = findAll(
      render(),
      (element) => element.type === "controller" && element.props.name === name,
    )[0];
    rules[name] = item.props.rules;
    return item.props.render({
      field: {
        name,
        value: h.form.getValues(name),
        onChange: (value) => h.form.setValue(name, value),
        onBlur() {},
        ref() {},
      },
    });
  };
  return {
    ...h,
    render,
    rules,
    bind,
    runEffects: () => effects.splice(0).forEach((fn) => fn()),
  };
}
test("nutrient validation distinguishes blank from zero, enforces precision, supported units and unique nutrients", () => {
  const h = nutrientHarness();
  const quantity = h.rules["nutrients.0.quantities.general"];
  for (const value of ["", "0", "0.0000", "1.2500", "9999999999.9999"])
    assert.equal(quantity.validate(value), true, value);
  for (const value of [" ", "-1", "1.00001", "10000000000", "Infinity"])
    assert.notEqual(quantity.validate(value), true, value);
  assert.notEqual(h.rules["nutrients.0.unit_code"].validate("l"), true);
  assert.notEqual(h.rules["nutrients.0.area_unit_code"].validate("acre"), true);
  assert.notEqual(h.rules.nutrients.validate([]), true);
  const duplicate = nutrientHarness([generalRows[0], generalRows[0]]);
  duplicate.bind("nutrients.0.nutrient_code");
  assert.notEqual(
    duplicate.rules["nutrients.0.nutrient_code"].validate.unique("N"),
    true,
  );
});
test("adding rows leaves quantity blank; nutrient removal is local and requires confirmation", () => {
  const h = nutrientHarness();
  findAll(
    h.render(),
    (element) =>
      element.type === "button" &&
      Array.isArray(element.props.children) &&
      element.props.children.includes("nutrients.add"),
  )[0].props.onClick();
  same(h.values().nutrients[1], formRow("", { general: "" }));
  findAll(
    h.render(),
    (element) =>
      element.type === "button" &&
      element.props["aria-label"]?.startsWith("nutrients.removeRow"),
  )[0].props.onClick();
  assert.equal(h.values().nutrients.length, 2);
  findAll(
    h.render(),
    (element) => element.type === "confirm",
  )[0].props.onConfirm();
  assert.equal(h.values().nutrients.length, 1);
  assert.equal(h.calls.length, 0);
});
function contentHarness({
  list = { ...ok([record]), pagination },
  config = ok(configuration),
  stats = ok(statistics),
} = {}) {
  const calls = [],
    redirects = [];
  const Content = load(root + "FertilizerRecommendationsContent.tsx", {
    "next-intl/server": translations,
    "@/i18n/navigation": {
      redirect(args) {
        redirects.push(args);
        throw Object.assign(Error("Redirect"), { controlFlow: true });
      },
    },
    "@/lib/auth/dal": { requireAdmin: async () => ({}) },
    "@/lib/apis/admin/fertilizerRecommendations": {
      fertilizerRecommendationsAPI: {
        configuration: async () => config,
        statistics: async () => stats,
        list: async (params) => {
          calls.push(clone(params));
          return list;
        },
      },
    },
    "@/lib/apis/admin/cropStageTimelines": {
      getTimelineOptions: async () => ({}),
      getTimelineSelections: async () => ({}),
    },
    "@/lib/api/handleActionError": errorHandler,
    "@/lib/api/ApiError": { ApiError },
    "./FertilizerRecommendationsFilters": mock("filters"),
    "./FertilizerRecommendationsList": mock("list"),
    "./FertilizerRecommendationStatistics": mock("statistics"),
  }).default;
  return {
    calls,
    redirects,
    render: (params) => Content({ searchParams: Promise.resolve(params) }),
  };
}
test("server listing uses authoritative statistics, backend default pagination and only supported filters including false", async () => {
  const h = contentHarness();
  const tree = await h.render({
    keyword: " N ",
    is_verified: "0",
    is_active: "0",
    crop_id: "3",
    coverage: "both",
    irrigation_condition: "irrigated",
    source_id: "99",
    page: "2",
    per_page: "999",
  });
  assert.deepEqual(h.calls[0], {
    keyword: "N",
    crop_id: "3",
    coverage: "both",
    irrigation_condition: "irrigated",
    is_verified: "0",
    is_active: "0",
    page: 2,
  });
  assert.deepEqual(
    clone(
      findAll(tree, (element) => element.type === "statistics")[0].props
        .statistics,
    ),
    statistics,
  );
  const failure = await contentHarness({ config: { status: false } }).render(
    {},
  );
  assert.equal(failure.props.role, "alert");
});
test("out-of-range pagination redirects preserve filters and Next control flow", async () => {
  const h = contentHarness({
    list: {
      ...ok([]),
      pagination: { ...pagination, current_page: 5, last_page: 2 },
    },
  });
  await assert.rejects(
    h.render({ page: "5", is_active: "0", keyword: "N" }),
    (error) => error.controlFlow,
  );
  assert.equal(h.redirects[0].href.query.is_active, "0");
  assert.equal(h.redirects[0].href.query.page, 2);
});
test("list has ten requested columns, crop images, compact applicability and separate soil-status nutrient summaries", () => {
  const List = load(root + "FertilizerRecommendationsList.tsx", {
    ...ui,
    "@/i18n/navigation": {
      Link: ({ href, children, ...props }) =>
        jsx.jsx("a", { ...props, href, children }),
    },
    "@/components/admin/common/UrlPagination": mock("pagination"),
    "./FertilizerRecommendationRowActions": mock("actions"),
    "./RecommendationApplicability": mock("applicability"),
  }).default;
  const tree = List({
    result: { data: [record], pagination },
    configuration,
    filtered: false,
  });
  assert.equal(
    findAll(
      findAll(tree, (element) => element.type === "thead")[0],
      (element) => element.type === "td",
    ).length,
    10,
  );
  assert.equal(
    findAll(tree, (element) => element.type === "image")[0].props.src,
    record.crop_image_url,
  );
  assert.equal(
    findAll(tree, (element) => element.type === "applicability").length,
    3,
  );
  const soilTree = List({
    result: {
      data: [{ ...record, has_general: false, has_soil_test_based: true }],
      pagination,
    },
    configuration,
    filtered: false,
  });
  const soil = JSON.stringify(
    findAll(
      findAll(soilTree, (element) => element.type === "tbody")[0],
      (element) => element.type === "td",
    )[6],
  );
  assert.match(soil, /nutrientCount/);
  assert.doesNotMatch(soil, /0\.0000/);
});
test("applicability uses remaining-count badges and listing-supplied names without extra requests", () => {
  const state = hooks();
  const Applicability = load(root + "RecommendationApplicability.tsx", {
    ...ui,
    react: state.react,
    "@headlessui/react": {
      Popover: "popover",
      PopoverButton: "button",
      PopoverPanel: "panel",
    },
  }).default;
  const tree = Applicability({
    scope: "specific",
    items: record.varieties,
    label: "Varieties",
    allLabel: "All",
  });
  const expanded = tree.props.children({ open: false, close() {} });
  const button = findAll(expanded, (element) => element.type === "button")[0];
  assert.ok(
    button.props.children.some(
      (child) =>
        child?.type === "span" &&
        Array.isArray(child.props.children) &&
        child.props.children.join("") === "+1",
    ),
  );
  assert.match(JSON.stringify(expanded), /Pusa Bold/);
  assert.match(JSON.stringify(expanded), /Brijraj/);
  state.reset();
  assert.equal(
    Applicability({
      scope: "all",
      items: record.varieties,
      label: "Varieties",
      allLabel: "Backend All",
    }).props.children,
    "Backend All",
  );
});
test("filters debounce search, retain false values and unrelated URL parameters and reset pagination", async () => {
  const state = hooks(),
    effects = [],
    navigations = [],
    timers = new Map();
  let values,
    nextTimer = 0;
  const initial = {
    keyword: "",
    crop_id: "",
    coverage: "all",
    irrigation_condition: "",
    is_verified: "0",
    is_active: "0",
  };
  const params = new URLSearchParams(
    "is_active=0&is_verified=0&page=4&context=retained",
  );
  const form = {
    control: {},
    register(name, rules) {
      return {
        name,
        onChange(event) {
          values[name] = event.target.value;
          rules?.onChange?.();
        },
      };
    },
    getValues: () => values,
    reset(next) {
      values = clone(next);
    },
    handleSubmit: (fn) => () => fn(values),
  };
  const Filters = load(
    root + "FertilizerRecommendationsFilters.tsx",
    {
      ...ui,
      react: { ...state.react, useEffect: (fn) => effects.push(fn) },
      "next/navigation": { useSearchParams: () => params },
      "@/i18n/navigation": {
        useRouter: () => ({
          push: (href) => navigations.push(href),
          replace: (href) => navigations.push(href),
        }),
      },
      "react-hook-form": {
        Controller: "controller",
        useForm({ defaultValues }) {
          values ??= clone(defaultValues);
          return form;
        },
        useWatch: () => values.keyword,
      },
    },
    {
      setTimeout(fn) {
        const id = ++nextTimer;
        timers.set(id, fn);
        return id;
      },
      clearTimeout(id) {
        timers.delete(id);
      },
    },
  ).default;
  const render = () => {
    state.reset();
    return Filters({
      initialFilters: initial,
      configuration,
      choices: {},
      selections: {},
    });
  };
  render();
  effects.pop()();
  values.keyword = " N ";
  render();
  const cancel = effects.pop()();
  assert.equal(navigations.length, 0);
  values.keyword = " S ";
  cancel();
  render();
  effects.pop()();
  assert.equal(timers.size, 1);
  [...timers.values()][0]();
  let url = new URL(navigations.pop(), "http://localhost");
  assert.equal(url.searchParams.get("keyword"), "S");
  assert.equal(url.searchParams.get("is_active"), "0");
  assert.equal(url.searchParams.get("is_verified"), "0");
  assert.equal(url.searchParams.get("context"), "retained");
  assert.equal(url.searchParams.has("page"), false);
  const reset = findAll(
    render(),
    (element) =>
      element.type === "button" &&
      Array.isArray(element.props.children) &&
      element.props.children.includes("filters.reset"),
  )[0];
  reset.props.onClick();
  url = new URL(navigations.pop(), "http://localhost");
  assert.equal(url.search, "?context=retained");
});

function rowActionHarness(
  recommendation = record,
  respond = async () => ({ success: true, message: "Saved" }),
  statusOnly = false,
) {
  const state = hooks(),
    calls = [],
    notices = [],
    refreshed = [];
  const invoke =
    (operation) =>
    async (...args) => {
      calls.push([operation, ...args]);
      return respond(operation, ...args);
    };
  const Actions = load(root + "FertilizerRecommendationRowActions.tsx", {
    ...ui,
    react: state.react,
    "@headlessui/react": {
      Menu: "menu",
      MenuButton: "menuButton",
      MenuItem: "item",
      MenuItems: "items",
    },
    "@/i18n/navigation": {
      Link: "link",
      useRouter: () => ({ refresh: () => refreshed.push(true) }),
    },
    "@/hooks/useModal": {
      useModal() {
        const [isOpen, change] = state.react.useState(false);
        return {
          isOpen,
          openModal: () => change(true),
          closeModal: () => change(false),
        };
      },
    },
    "react-hot-toast": {
      __esModule: true,
      default: {
        success: (message) => notices.push(message),
        error: (message) => notices.push(message),
      },
    },
    "@/actions/admin/fertilizerRecommendations": {
      deleteFertilizerRecommendation: invoke("delete"),
      updateFertilizerRecommendationStatus: invoke("status"),
      updateFertilizerRecommendationVerification: invoke("verify"),
      duplicateFertilizerRecommendation: invoke("duplicate"),
    },
    "./FertilizerRecommendationDetailsDialog": mock("details"),
  }).default;
  const render = () => {
    state.reset();
    return Actions({ recommendation, configuration, statusOnly });
  };
  const action = (key) =>
    findAll(
      render(),
      (element) =>
        element.type === "button" &&
        Array.isArray(element.props.children) &&
        element.props.children.includes("actions." + key),
    )[0];
  return {
    calls,
    notices,
    refreshed,
    render,
    action,
    done: state.done,
    dialog: () => findAll(render(), (element) => element.type === "confirm")[0],
  };
}
test("record deletion waits for confirmation, prevents duplicate requests and retains recoverable conflicts", async () => {
  let finish;
  const h = rowActionHarness(
    record,
    () => new Promise((resolve) => (finish = resolve)),
  );
  h.action("delete").props.onClick();
  assert.equal(h.calls.length, 0);
  h.dialog().props.onConfirm();
  h.dialog().props.onConfirm();
  h.dialog().props.onClose();
  assert.equal(h.calls.length, 1);
  assert.ok(h.dialog());
  finish({ success: false, message: "History protected" });
  await h.done();
  assert.match(h.dialog().props.description, /History protected/);
  assert.equal(h.refreshed.length, 0);
  h.dialog().props.onClose();
  assert.equal(h.dialog(), undefined);
});
test("verification and duplication use dedicated server actions; unverified activation and forbidden actions stay unavailable", async () => {
  const h = rowActionHarness();
  h.action("verify").props.onClick();
  h.dialog().props.onConfirm();
  await h.done();
  assert.deepEqual(h.calls[0], ["verify", 4, true]);
  assert.equal(h.refreshed.length, 1);
  h.action("duplicate").props.onClick();
  h.dialog().props.onConfirm();
  await h.done();
  assert.deepEqual(h.calls[1], ["duplicate", 4]);
  const status = rowActionHarness(record, undefined, true);
  const toggle = findAll(
    status.render(),
    (element) => element.props.role === "switch",
  )[0];
  assert.equal(toggle.props["aria-checked"], false);
  assert.equal(toggle.props["aria-disabled"], true);
  toggle.props.onClick();
  assert.equal(status.dialog(), undefined);
  const denied = rowActionHarness({
    ...record,
    permissions: { can_manage: false, can_activate: false, can_verify: false },
  });
  assert.equal(denied.action("delete"), undefined);
  assert.equal(denied.action("verify"), undefined);
  assert.equal(denied.action("duplicate"), undefined);
});
test("failed status changes preserve the saved switch state, while unverify explains deactivation", async () => {
  const active = { ...record, is_verified: true, is_active: true };
  const h = rowActionHarness(
    active,
    async () => ({
      success: false,
      errors: { is_active: ["Overlap conflict"] },
    }),
    true,
  );
  findAll(
    h.render(),
    (element) => element.props.role === "switch",
  )[0].props.onClick();
  h.dialog().props.onConfirm();
  await h.done();
  assert.equal(
    findAll(h.render(), (element) => element.props.role === "switch")[0].props[
      "aria-checked"
    ],
    true,
  );
  assert.match(h.dialog().props.description, /Overlap conflict/);
  const reviewer = rowActionHarness(active);
  assert.ok(reviewer.action("unverify"));
  assert.equal(reviewer.action("delete"), undefined);
});
test("nutrient form produces stable input/error IDs across independent server renders", () => {
  const React = require("react"),
    rhf = require("react-hook-form"),
    { renderToStaticMarkup } = require("react-dom/server");
  const Select = ({ id, children, label, ...props }) =>
    jsx.jsx("select", { ...props, id, children });
  const Input = ({ error, ...props }) => jsx.jsx("input", props);
  const Icon = () => jsx.jsx("span", {});
  const Nutrients = load(root + "NutrientRecommendations.tsx", {
    ...ui,
    react: React,
    "react-hook-form": rhf,
    "@/icons": new Proxy({}, { get: () => Icon }),
    "@/components/admin/ui/table": {
      ...ui["@/components/admin/ui/table"],
      TableCell: ({ isHeader, ...props }) =>
        jsx.jsx(isHeader ? "th" : "td", props),
    },
    "@/components/admin/common/FilterSelect": {
      __esModule: true,
      default: Select,
    },
    "@/components/admin/form/input/InputField": {
      __esModule: true,
      default: Input,
    },
  }).default;
  function Wrapper() {
    const form = rhf.useForm({
      defaultValues: {
        nutrients: clone(generalRows),
        coverage: "both",
        crop_id: "3",
        irrigation_condition: "",
        variety_scope: "all",
        crop_variety_ids: [],
        season_scope: "all",
        season_ids: [],
        region_scope: "all",
        region_ids: [],
      },
    });
    return jsx.jsx(Nutrients, { form, configuration, busy: false });
  }
  const first = renderToStaticMarkup(jsx.jsx(Wrapper, {})),
    second = renderToStaticMarkup(jsx.jsx(Wrapper, {}));
  const ids = (html) =>
    [...html.matchAll(/\b(?:id|for|aria-describedby)="([^"]+)"/g)].map(
      (match) => match[1],
    );
  assert.ok(ids(first).length > 8);
  assert.deepEqual(ids(first), ids(second));
});

const nTest = soilTest("nitrogen_in", ["low", "medium", "high"]);
const znLevels = [
  "acute_deficient",
  "deficient",
  "latent_deficient",
  "marginally_sufficient",
  "adequate",
  "high",
];
const znTest = soilTest("zinc_in", znLevels);
/** The configuration with Zn added and the given nutrients' soil tests available. */
function withSoilTests(tests) {
  const config = clone(configuration);
  config.nutrient_codes.push({ value: "Zn", label: "Backend Zinc" });
  config.resolved_standard_by_nutrient.Zn = {
    nutrient_code: "Zn",
    soil_test: unavailable("The Zn standard is not verified."),
  };
  for (const [code, test] of Object.entries(tests))
    config.resolved_standard_by_nutrient[code] = {
      nutrient_code: code,
      soil_test: clone(test),
    };
  return config;
}
const formRow = (nutrient_code, quantities, units = {}) => ({
  nutrient_code,
  quantities,
  unit_code: "kg",
  area_unit_code: "ha",
  units_checked: false,
  ...units,
});
test("create collapses specific applicability, edit expands saved restrictions, and regions stay outside the disclosure", () => {
  const created = formHarness(null),
    edited = formHarness();
  assert.equal(
    findAll(created.render(), (item) => item.type === "disclosure")[0].props
      .defaultOpen,
    false,
  );
  assert.equal(
    findAll(edited.render(), (item) => item.type === "disclosure")[0].props
      .defaultOpen,
    true,
  );
  const panel = findAll(
    edited.render(),
    (item) => item.type === "disclosurePanel",
  )[0];
  assert.equal(panel.props.unmount, false);
  assert.equal(
    findAll(
      panel,
      (item) => item.type === "controller" && item.props.name === "region_ids",
    ).length,
    0,
  );
  assert.equal(
    findAll(
      edited.render(),
      (item) => item.type === "controller" && item.props.name === "region_ids",
    ).length,
    1,
  );
  assert.equal(created.values().variety_scope, "all");
  assert.equal(created.values().season_scope, "all");
  assert.equal(created.values().irrigation_condition, "");
});
/** The quantity inputs of one nutrient row, as status codes in render order. */
const quantityInputs = (tree, index) =>
  findAll(
    tree,
    (element) =>
      element.type === "input" &&
      element.props.name?.startsWith(`nutrients.${index}.quantities.`),
  ).map((element) => element.props.name.split(".").pop());
test("Zn renders six level inputs in API order with names, dots and range labels; N renders three", () => {
  const config = withSoilTests({ N: nTest, Zn: znTest });
  config.resolved_standard_by_nutrient.Zn.soil_test.levels[5].name = {
    en: "English only",
  };
  const h = nutrientHarness(
    [formRow("N", { general: "" }), formRow("Zn", { general: "" })],
    config,
  );
  const tree = h.render(),
    text = JSON.stringify(tree);
  assert.deepEqual(quantityInputs(tree, 0), [
    "general",
    "low",
    "medium",
    "high",
  ]);
  assert.deepEqual(quantityInputs(tree, 1), ["general", ...znLevels]);
  for (const code of znLevels.slice(0, 5)) {
    assert.match(text, new RegExp(`स्तर ${code}`));
    assert.match(text, new RegExp(`range ${code}`));
  }
  // A name without the interface language falls back to English.
  assert.match(text, /English only/);
  const dots = findAll(
    tree,
    (element) =>
      element.type === "span" &&
      /rounded-full bg-error-500/.test(element.props.className ?? ""),
  );
  assert.equal(dots.length, 9);
  assert.match(text, /nutrients.standardLine/);
  assert.match(text, /Parameter zinc_in/);
  assert.match(text, /nutrients.levelsHelp/);
  for (const code of ["", "0"])
    assert.equal(
      h.rules["nutrients.1.quantities.adequate"].validate(code),
      true,
    );
});
test("there is no standard dropdown, and changing the nutrient after entering quantities asks first", () => {
  const config = withSoilTests({ N: nTest, Zn: znTest });
  const h = nutrientHarness(
    [formRow("N", { general: "1", low: "0", medium: "", high: "" })],
    config,
  );
  assert.equal(
    findAll(h.render(), (element) =>
      String(element.props?.name ?? "").includes("soil_test_standard_code"),
    ).length,
    0,
  );
  const change = () =>
    h.bind("nutrients.0.nutrient_code").props.onChange({
      target: { value: "Zn" },
    });
  change();
  assert.equal(h.values().nutrients[0].nutrient_code, "N");
  findAll(h.render(), (item) => item.type === "confirm")[0].props.onClose();
  assert.equal(h.values().nutrients[0].quantities.low, "0");
  change();
  findAll(h.render(), (item) => item.type === "confirm")[0].props.onConfirm();
  assert.equal(h.values().nutrients[0].nutrient_code, "Zn");
  same(
    h.values().nutrients[0].quantities,
    Object.fromEntries(["general", ...znLevels].map((code) => [code, ""])),
  );
});
test("on edit the saved nutrient_groups levels are used, over the configuration's", () => {
  const regional = soilTest("nitrogen_rj", ["low", "high"]);
  const rows = [
    savedRow(),
    savedRow({
      id: 21,
      soil_status: "high",
      recommended_quantity: "4.0000",
      soil_test_standard_code: "nitrogen_rj",
    }),
  ];
  const groups = groupsFor(rows, { N: regional });
  const config = withSoilTests({ N: nTest });
  const edited = formHarness(
    { ...record, nutrients: rows, nutrient_groups: groups },
    undefined,
    config,
  );
  same(edited.values().nutrients[0].quantities, {
    general: "0.0000",
    low: "",
    high: "4.0000",
  });
  const h = nutrientHarness(edited.values().nutrients, config, groups);
  assert.deepEqual(quantityInputs(h.render(), 0), ["general", "low", "high"]);
});
test("edit sends only filled levels with 0 kept and no standard code, drops stale rows and maps 422s to level inputs", async () => {
  const levelRow = (id, soil_status, recommended_quantity, extra = {}) =>
    savedRow({
      id,
      soil_status,
      recommended_quantity,
      soil_test_standard_code: "nitrogen_in",
      ...extra,
    });
  const rows = [
    savedRow({ recommended_quantity: "2.0000" }),
    levelRow(21, "low", "0.0000"),
    levelRow(22, "high", "7.1250"),
    levelRow(23, "very_high", "3.0000", {
      stale: true,
      stale_message: "This level is no longer in the N standard. Review it.",
    }),
  ];
  const groups = groupsFor(rows, { N: nTest });
  const h = formHarness(
    { ...record, nutrients: rows, nutrient_groups: groups },
    async () => ({
      success: false,
      message: "Correct cells",
      errors: {
        "nutrients.2.recommended_quantity": ["High error"],
        "nutrients.1.soil_test_standard_code": ["Standard error"],
        "nutrients.1.soil_status": ["Unknown level"],
      },
    }),
    withSoilTests({ N: nTest }),
  );
  same(h.values().nutrients[0].quantities, {
    general: "2.0000",
    low: "0.0000",
    medium: "",
    high: "7.1250",
  });
  await h.submit();
  const sent = h.calls[0][1].nutrients;
  assert.deepEqual(
    sent.map((row) => [row.soil_status, row.recommended_quantity]),
    [
      ["general", "2.0000"],
      ["low", "0.0000"],
      ["high", "7.1250"],
    ],
  );
  assert.ok(sent.every((row) => !("soil_test_standard_code" in row)));
  const errorFor = (name) =>
    h.errors
      .filter((error) => error.name === name)
      .map((error) => error.message);
  same(errorFor("nutrients.0.quantities.high"), ["High error"]);
  same(errorFor("nutrients.0.quantities.low"), [
    "Standard error",
    "Unknown level",
  ]);
  assert.equal(h.values().nutrients[0].quantities.low, "0.0000");
  // The stale row shows under the nutrient, with the removal line.
  const text = JSON.stringify(
    nutrientHarness(
      h.values().nutrients,
      withSoilTests({ N: nTest }),
      groups,
    ).render(),
  );
  assert.match(text, /nutrients.staleRow.*very_high.*3\.0000/);
  assert.match(text, /no longer in the N standard/);
  assert.match(text, /nutrients.staleRemoved/);
});
test("unified saves General, lab-only and combined guidance in one request without a parent type", async () => {
  const test4 = soilTest("n", ["low", "medium", "high", "very_high"]);
  for (const quantities of [
    { general: "0.0000" },
    { general: "", low: "0", medium: "" },
    { general: "2.1250", low: "0", medium: "", very_high: "1" },
  ]) {
    const h = formHarness(
      null,
      async () => ({ success: true, message: "Saved", data: record }),
      withSoilTests({ N: test4 }),
    );
    Object.assign(h.values(), {
      crop_id: "3",
      nutrients: [formRow("N", quantities)],
    });
    await h.submit();
    assert.equal(h.calls.length, 1);
    const sent = h.calls[0][1];
    assert.equal(Object.hasOwn(sent, "recommendation_type"), false);
    assert.deepEqual(
      sent.nutrients.map((row) => [row.soil_status, row.recommended_quantity]),
      Object.entries(quantities).filter(([, quantity]) => quantity !== ""),
    );
    for (const row of sent.nutrients)
      assert.equal(Object.hasOwn(row, "soil_test_standard_code"), false);
  }
});
test("an unavailable nutrient shows only General, the API reason and a link, for every reason code", async () => {
  for (const reason of [
    "No soil test standard is linked to N.",
    "More than one active All India standard is linked to N.",
    "The N standard is not verified.",
    "The N standard is not active.",
  ]) {
    const config = clone(configuration);
    config.resolved_standard_by_nutrient.N.soil_test = unavailable(reason);
    const tree = nutrientHarness(undefined, config).render();
    assert.deepEqual(quantityInputs(tree, 0), ["general"]);
    assert.match(JSON.stringify(tree), new RegExp(reason));
    const link = findAll(
      tree,
      (element) =>
        element.type === "a" &&
        element.props.href === "/admin/soil-test-standards",
    );
    assert.equal(link.length, 1);
    assert.equal(link[0].props.children, "nutrients.openStandards");
  }
  const h = formHarness(record, async () => ({
    success: true,
    message: "Saved",
    data: record,
  }));
  await h.submit();
  same(
    h.calls[0][1].nutrients.map((row) => row.soil_status),
    ["general"],
  );
});
test("a level the form holds but the nutrient no longer has is not sent", async () => {
  const h = formHarness(
    null,
    async () => ({ success: true, message: "Saved", data: record }),
    withSoilTests({ N: nTest }),
  );
  Object.assign(h.values(), {
    crop_id: "3",
    nutrients: [formRow("N", { general: "1", low: "0", very_high: "2" })],
  });
  await h.submit();
  same(
    h.calls[0][1].nutrients.map((row) => row.soil_status),
    ["general", "low"],
  );
});
test("mixed saved units: one unit is sent on every row, and Save is blocked until the re-check box is ticked", async () => {
  const config = withSoilTests({ N: nTest });
  config.unit_codes.push({ value: "g", label: "Backend g" });
  config.area_unit_codes.push({ value: "acre", label: "Backend acre" });
  const rows = [
    savedRow({ recommended_quantity: "1.0000" }),
    savedRow({
      id: 21,
      soil_status: "low",
      recommended_quantity: "1.2345",
      soil_test_standard_code: "nitrogen_in",
      status_name: { en: "Low", hi: "कम" },
      unit_code: "g",
      area_unit_code: "acre",
      unit_label: "Backend g",
      area_unit_label: "Backend acre",
    }),
  ];
  const groups = groupsFor(rows, { N: nTest });
  const h = formHarness(
    { ...record, nutrients: rows, nutrient_groups: groups },
    async () => ({ success: true, message: "Saved", data: record }),
    config,
  );
  assert.equal(h.values().nutrients[0].unit_code, "kg");
  assert.equal(h.values().nutrients[0].area_unit_code, "ha");
  const editor = nutrientHarness(h.values().nutrients, config, groups);
  const tree = editor.render(),
    text = JSON.stringify(tree);
  assert.match(text, /nutrients.mixedUnitsWarning/);
  assert.match(text, /सामान्य/);
  assert.match(text, /Backend g/);
  assert.doesNotMatch(text, /status_units/);
  const check = findAll(
    tree,
    (element) =>
      element.type === "controller" &&
      element.props.name === "nutrients.0.units_checked",
  )[0];
  assert.notEqual(check.props.rules.validate(false), true);
  assert.equal(check.props.rules.validate(true), true);
  // After the row moves to another nutrient, the leftover rule no longer blocks.
  editor.values().nutrients[0].nutrient_code = "S";
  assert.equal(check.props.rules.validate(false), true);
  editor.values().nutrients[0].nutrient_code = "N";
  await h.submit();
  same(
    h.calls[0][1].nutrients.map((row) => [
      row.soil_status,
      row.unit_code,
      row.area_unit_code,
    ]),
    [
      ["general", "kg", "ha"],
      ["low", "kg", "ha"],
    ],
  );
  // One unit pair: no warning or check box.
  const single = nutrientHarness(
    [formRow("N", { general: "1" })],
    config,
    groupsFor([savedRow()], { N: nTest }),
  );
  assert.doesNotMatch(JSON.stringify(single.render()), /mixedUnitsWarning/);
});
test("the summary keeps the coverage category and adds a level count per nutrient", () => {
  const config = withSoilTests({ N: nTest });
  const values = {
    ...clone(payload),
    crop_id: "3",
    irrigation_condition: "",
    nutrients: [],
  };
  const Summary = load(root + "RecommendationSummary.tsx", {
    ...ui,
    "react-hook-form": { useWatch() {} },
  }).default;
  const text = () =>
    JSON.stringify(
      expand(
        Summary({
          control: {},
          getValues: () => values,
          configuration: config,
          crop: null,
        }),
      ),
    );
  assert.match(text(), /coverage.none/);
  values.nutrients = [
    formRow("N", { general: "0", low: "", medium: "", high: "" }),
  ];
  assert.match(text(), /coverage.generalOnly/);
  assert.match(
    text(),
    /coverageCount.levels:{\\"nutrient\\":\\"N\\",\\"filled\\":0,\\"total\\":3,\\"general\\":\\"yes\\"}/,
  );
  values.nutrients[0].quantities.low = "0";
  values.nutrients[0].quantities.high = "2";
  assert.match(text(), /coverage.both/);
  assert.match(text(), /\\"filled\\":2,\\"total\\":3/);
  values.nutrients[0].quantities.general = "";
  assert.match(text(), /coverage.soilOnly/);
  values.nutrients[0].quantities.low = "-1";
  values.nutrients[0].quantities.high = "x";
  assert.match(text(), /coverage.none/);
  values.nutrients = [formRow("S", { general: "1" })];
  assert.match(
    text(),
    /coverageCount.noLevels:{\\"nutrient\\":\\"S\\",\\"general\\":\\"yes\\"}/,
  );
});
test("coverage filters use all four backend values and statistics preserve overlapping coverage counts", async () => {
  for (const coverage of [
    "all",
    "general_only",
    "soil_test_based_only",
    "both",
  ]) {
    const h = contentHarness();
    await h.render({ coverage, is_active: "0" });
    assert.equal(h.calls[0].coverage, coverage);
    assert.equal(Object.hasOwn(h.calls[0], "recommendation_type"), false);
  }
  const Cards = load(
    root + "FertilizerRecommendationStatistics.tsx",
    ui,
  ).default;
  const tree = Cards({
    statistics: {
      total: 2,
      general_coverage: 2,
      soil_test_based_coverage: 2,
      verified: 1,
      active: 1,
      pending_verification: 1,
    },
  });
  const cardNumbers = findAll(
    tree,
    (item) => item.type === "p" && typeof item.props.children === "number",
  ).map((item) => item.props.children);
  assert.deepEqual(cardNumbers, [2, 2, 2, 1, 1]);
});
test("details show General and soil-specific records, units and a level count without stale rows", () => {
  const Details = load(
    root + "FertilizerRecommendationDetails.tsx",
    ui,
  ).default;
  const rows = [
    savedRow(),
    savedRow({
      id: 21,
      soil_status: "low",
      soil_status_label: "Backend low",
      soil_test_standard_code: "nitrogen_in",
      soil_test_standard_label: "Reviewed standard",
      soil_test_standard_available: true,
      recommended_quantity: "0.1250",
    }),
    savedRow({
      id: 22,
      soil_status: "very_high",
      soil_test_standard_code: "nitrogen_in",
      stale: true,
      stale_message: "Stale",
    }),
  ];
  const text = JSON.stringify(
    expand(
      Details({
        recommendation: {
          ...record,
          has_general: true,
          has_soil_test_based: true,
          nutrients: rows,
          nutrient_groups: groupsFor(rows, { N: nTest }),
        },
      }),
    ),
  );
  assert.match(text, /coverage.both/);
  assert.match(
    text,
    /coverageCount.levels:{\\"nutrient\\":\\"N\\",\\"filled\\":1,\\"total\\":3,\\"general\\":\\"yes\\"}/,
  );
  assert.match(text, /Backend low/);
  assert.match(text, /Reviewed standard/);
  assert.match(text, /0\.1250/);
  assert.match(text, /Backend kg/);
  assert.doesNotMatch(text, /recommendation_type/);
});

test("English and Hindi message keys, ICU syntax and interpolation match with valid UTF-8 Hindi", () => {
  const en = JSON.parse(
      fs.readFileSync("src/messages/en.json", "utf8"),
    ).fertilizerRecommendations,
    hi = JSON.parse(
      fs.readFileSync("src/messages/hi.json", "utf8"),
    ).fertilizerRecommendations;
  const { IntlMessageFormat } = require("intl-messageformat");
  function flatten(object, prefix = "") {
    return Object.entries(object).flatMap(([key, value]) =>
      typeof value === "object"
        ? flatten(value, prefix + key + ".")
        : [[prefix + key, value]],
    );
  }
  const hindi = new Map(flatten(hi));
  assert.equal(flatten(en).length, hindi.size);
  for (const [key, value] of flatten(en)) {
    assert.equal(typeof hindi.get(key), "string", key);
    assert.deepEqual(
      hindi
        .get(key)
        .match(/\{\w+\}/g)
        ?.sort(),
      value.match(/\{\w+\}/g)?.sort(),
      key,
    );
    new IntlMessageFormat(value, "en");
    new IntlMessageFormat(hindi.get(key), "hi");
    assert.doesNotMatch(hindi.get(key), /\?\?|\uFFFD/, key);
  }
  assert.match(hi.summary.help, /[\u0900-\u097f]/);
});
