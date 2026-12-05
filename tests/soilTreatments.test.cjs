const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const base =
  "src/app/[locale]/(admin)/admin/(pages)/soil-treatments/_components/";
const plain = (value) => JSON.parse(JSON.stringify(value));
const catalog = [
  { id: "en", name: "English", dir: "ltr" },
  { id: "hi", name: "Hindi", dir: "ltr" },
];
const version = "2026-12-05T10:00:00.123456Z";
const translation = () => ({
  name: "Compost",
  short_description: null,
  description: "Scientific content",
  benefits: null,
  application_guidance: null,
  precautions: null,
  expected_improvement: null,
});
const basic = () => ({
  slug: "organic-matter",
  treatment_type: "organic",
  application_timing: "condition_based",
  application_days: null,
  sort_order: 0,
  requires_soil_test: false,
  requires_expert_review: false,
  verification_status: "pending",
  requested_is_active: false,
});
const record = (extra = {}) => ({
  ...basic(),
  id: 14,
  name: "organic-matter",
  name_en: null,
  name_hi: null,
  setup_status: "draft",
  setup_status_label: "Draft",
  completed_step: 1,
  next_step: 2,
  is_active: false,
  is_active_label: "Inactive",
  expected_updated_at: version,
  can_finalize: false,
  validation_issues: {},
  translations: { en: translation(), hi: translation() },
  images: [],
  image_count: 0,
  problem_mappings: [],
  fertilizers: [],
  ...extra,
});
const configuration = (languages = catalog) => ({
  treatment_types: [{ value: "organic", label: "Organic" }],
  application_timings: [
    {
      value: "condition_based",
      label: "Condition based",
      requires_days: false,
    },
    { value: "after_sowing", label: "After sowing", requires_days: true },
  ],
  verification_statuses: [
    { value: "pending", label: "Pending" },
    { value: "verified", label: "Verified" },
  ],
  setup_statuses: [
    { value: "draft", label: "Draft" },
    { value: "completed", label: "Completed" },
  ],
  recommendation_types: [{ value: "supportive", label: "Supportive" }],
  evidence_statuses: [{ value: "suspected", label: "Suspected" }],
  active_statuses: [{ value: false, label: "Inactive" }],
  languages: languages.map((language) => ({
    value: language.id,
    label: language.name,
    required: true,
  })),
  default_locale: "en",
  can_verify: true,
  applicability_enabled: false,
  applicability_notice: "Not supported",
  images: { max_files: 8, max_kb: 5120 },
});
const success = (data) => ({ status: true, data, message: "Backend saved" });

function load(file, dependencies, globals = {}) {
  const compiled = { exports: {} };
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
      module: compiled,
      exports: compiled.exports,
      FormData,
      File,
      URL,
      URLSearchParams,
      setTimeout,
      clearTimeout,
      ...globals,
      require: (name) =>
        name === "react/jsx-runtime" ? jsx : dependencies[name],
    },
    { filename: file },
  );
  return compiled.exports;
}
function apiHarness(
  responses = [],
  { admin = true, languages = catalog } = {},
) {
  const requests = [],
    invalidations = [];
  const api = load("src/lib/apis/admin/soilTreatments.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (path, options = {}) => {
        requests.push({ path, options });
        const response = responses.shift();
        if (response instanceof Error) throw response;
        return response;
      },
    },
  }).soilTreatmentsAPI;
  const actions = load("src/actions/admin/soilTreatments.ts", {
    "next/cache": { revalidatePath: (path) => invalidations.push(path) },
    "next-intl/server": { getTranslations: async () => (key) => key },
    "@/lib/auth/dal": {
      requireAdmin: async () => {
        if (!admin) throw Error("Sign in required");
        return { is_super_user: true };
      },
    },
    "@/i18n/languages": { languages },
    "@/lib/apis/admin/soilTreatments": { soilTreatmentsAPI: api },
    "@/lib/apis/admin/soilProblems": {
      soilProblemsAPI: {
        list: async (params) => {
          requests.push({ path: "/admin/soil-problems", options: { params } });
          return responses.shift();
        },
      },
    },
    "@/lib/api/handleActionError": {
      handleActionError: async (error) => {
        if (error.message === "NEXT_REDIRECT") throw error;
        return { success: false, message: error.message, errors: error.errors };
      },
    },
  });
  return { api, actions, requests, invalidations };
}
test("listing, statistics, configuration and selectors use the verified contracts", async () => {
  const h = apiHarness([
    success([]),
    success({}),
    success(configuration()),
    success([]),
    success([]),
  ]);
  await h.api.list({
    search: "draft-slug",
    setup_status: "draft",
    is_active: "0",
    application_timing: "after_sowing",
    page: 2,
  });
  await h.api.statistics();
  await h.api.configuration();
  await h.api.fertilizerOptions({ search: "compost", page: 3 });
  await h.actions.searchTreatmentProblems("salinity", 4);
  assert.deepEqual(
    h.requests.map((request) => request.path),
    [
      "/admin/soil-treatments",
      "/admin/soil-treatments/statistics",
      "/admin/soil-treatments/configuration",
      "/admin/soil-treatments/fertilizer-options",
      "/admin/soil-problems",
    ],
  );
  assert.equal(h.requests[0].options.params.is_active, "0");
  assert.equal(h.requests[4].options.params.page, 4);
});
test("Step 1 creates once, updates by ID and allowlists fields without a name", async () => {
  const h = apiHarness([success(record()), success(record())]);
  await h.actions.saveTreatmentBasic(
    null,
    { ...basic(), owner_id: 99, name: "Wrong step" },
    null,
  );
  await h.actions.saveTreatmentBasic(14, basic(), version);
  assert.equal(h.requests[0].path, "/admin/soil-treatments/step-1");
  assert.deepEqual(plain(h.requests[0].options.data), basic());
  assert.equal(h.requests[1].options.method, "PATCH");
  assert.deepEqual(plain(h.requests[1].options.data), {
    ...basic(),
    expected_updated_at: version,
  });
});
test("authentication, invalid IDs and missing version tokens prevent writes", async () => {
  const h = apiHarness([], { admin: false });
  assert.equal((await h.actions.finalizeTreatment(14, version)).success, false);
  assert.equal(h.requests.length, 0);
  const allowed = apiHarness();
  assert.equal(
    (await allowed.actions.saveTreatmentBasic(-1, basic(), version)).success,
    false,
  );
  assert.equal(
    (await allowed.actions.finalizeTreatment(14, "")).success,
    false,
  );
  assert.equal(allowed.requests.length, 0);
});
test("translation writes use all configured languages and exactly seven writable fields", async () => {
  const languages = [...catalog, { id: "ar", name: "Arabic", dir: "rtl" }];
  const h = apiHarness([success(record())], { languages });
  const values = Object.fromEntries(
    [...languages, { id: "unknown" }].map(({ id }) => [
      id,
      { ...translation(), source_id: 4 },
    ]),
  );
  await h.actions.saveTreatmentTranslations(14, values, version);
  const data = plain(h.requests[0].options.data);
  assert.deepEqual(Object.keys(data.translations), ["en", "hi", "ar"]);
  assert.deepEqual(data.translations.ar, translation());
  assert.equal(data.expected_updated_at, version);
});
test("mixed gallery manifests preserve order and upload keys with multipart PATCH override", async () => {
  const h = apiHarness([success(record())]);
  const uploads = new FormData();
  uploads.append(
    "images[abc]",
    new File(["png"], "soil.png", { type: "image/png" }),
  );
  await h.actions.saveTreatmentImages(
    14,
    {
      retain_image_ids: [8],
      remove_image_ids: [9],
      image_order: ["new:abc", "id:8"],
    },
    uploads,
    version,
  );
  const { path, options } = h.requests[0];
  assert.equal(path, "/admin/soil-treatments/14/step-2");
  assert.equal(options.method, "POST");
  assert.equal(options.data.get("_method"), "PATCH");
  assert.equal(options.data.get("expected_updated_at"), version);
  assert.deepEqual(options.data.getAll("image_order[]"), ["new:abc", "id:8"]);
  assert.equal(options.data.get("images[abc]").name, "soil.png");
  assert.deepEqual(options.data.getAll("remove_image_ids[]"), ["9"]);
});
test("empty galleries send explicit removals and never send a fake empty file", async () => {
  const h = apiHarness([success(record())]);
  await h.actions.saveTreatmentImages(
    14,
    { retain_image_ids: [], remove_image_ids: [8, 9], image_order: [] },
    new FormData(),
    version,
  );
  const data = h.requests[0].options.data;
  assert.deepEqual(data.getAll("remove_image_ids[]"), ["8", "9"]);
  assert.equal(data.has("images"), false);
  assert.equal(data.has("retain_image_ids"), false);
});
test("invalid media and recoverable backend errors never invalidate rendered data", async () => {
  const h = apiHarness();
  const uploads = new FormData();
  uploads.append("images[x]", new File([], "empty.png", { type: "image/png" }));
  assert.equal(
    (
      await h.actions.saveTreatmentImages(
        14,
        { retain_image_ids: [], remove_image_ids: [], image_order: [] },
        uploads,
        version,
      )
    ).success,
    false,
  );
  assert.equal(h.requests.length, 0);
  assert.equal(h.invalidations.length, 0);
  const error = Object.assign(Error("Stale version"), {
    errors: { expected_updated_at: ["Reload this record"] },
  });
  const stale = apiHarness([error]);
  const result = await stale.actions.finalizeTreatment(14, version);
  assert.equal(result.message, "Stale version");
  assert.deepEqual(result.errors.expected_updated_at, ["Reload this record"]);
  assert.equal(stale.invalidations.length, 0);
});
test("relations clear both sets explicitly, omit mapping IDs and preserve opaque conditions by omission", async () => {
  const h = apiHarness([success(record()), success(record())]);
  await h.actions.saveTreatmentRelations(
    14,
    { problem_mappings: [], fertilizer_ids: [] },
    version,
  );
  assert.deepEqual(plain(h.requests[0].options.data), {
    problem_mappings: [],
    fertilizer_ids: [],
    expected_updated_at: version,
  });
  await h.actions.saveTreatmentRelations(
    14,
    {
      fertilizer_ids: [6],
      problem_mappings: [
        {
          id: 45,
          soil_problem_id: 2,
          recommendation_type: "supportive",
          allowed_evidence: ["suspected"],
          applicability_conditions: { legacy: true },
          verification_status: "pending",
          is_active: false,
          sort_order: 0,
        },
      ],
    },
    version,
  );
  const mapping = h.requests[1].options.data.problem_mappings[0];
  assert.equal(Object.hasOwn(mapping, "id"), false);
  assert.equal(Object.hasOwn(mapping, "applicability_conditions"), false);
  assert.equal(mapping.soil_problem_id, 2);
});
test("finalization sends only the version; deletion uses a query token without a DELETE body", async () => {
  const h = apiHarness([success(record()), success(null)]);
  await h.actions.finalizeTreatment(14, version);
  await h.actions.deleteTreatment(14, version);
  assert.equal(h.requests[0].path, "/admin/soil-treatments/14/finalize");
  assert.deepEqual(plain(h.requests[0].options.data), {
    expected_updated_at: version,
  });
  assert.equal(h.requests[1].options.method, "DELETE");
  assert.equal(h.requests[1].options.data, undefined);
  assert.equal(h.requests[1].options.params.expected_updated_at, version);
});

function findAll(node, predicate, values = []) {
  if (node && predicate(node)) values.push(node);
  for (const child of [node?.props?.children ?? []].flat(Infinity))
    findAll(child, predicate, values);
  return values;
}
const named = (name) => (node) => node.type?.displayName?.endsWith(name);
function uiHarness(file, props, { actions = {}, languages = catalog } = {}) {
  const slots = [],
    rules = new Map(),
    fieldErrors = [],
    navigations = [],
    notices = [],
    components = new Map();
  let cursor = 0,
    values,
    submission;
  const get = (path) =>
    path.split(".").reduce((value, key) => value?.[key], values);
  const put = (path, value) => {
    const keys = path.split(".");
    let object = values;
    for (const key of keys.slice(0, -1)) object = object[key];
    object[keys.at(-1)] = value;
  };
  const react = {
    useEffect: () => {},
    useRef: (initial) => {
      const index = cursor++;
      slots[index] ??= { current: initial };
      return slots[index];
    },
    useState: (initial) => {
      const index = cursor++;
      slots[index] ??= {
        value: typeof initial === "function" ? initial() : initial,
      };
      return [
        slots[index].value,
        (next) => {
          slots[index].value =
            typeof next === "function" ? next(slots[index].value) : next;
        },
      ];
    },
  };
  const dependencies = {
    react,
    "next-intl": { useTranslations: () => (key) => key },
    "react-hook-form": {
      Controller: () => null,
      useWatch: ({ name }) => get(name),
      useForm: (options) => {
        values ??= plain(options.defaultValues ?? options.values);
        return {
          control: {},
          formState: { errors: {}, isDirty: false },
          register: (name, validation) => {
            rules.set(name, validation);
            return { name };
          },
          setValue: put,
          setError: (name, error) => fieldErrors.push({ name, ...error }),
          clearErrors: () => {},
          handleSubmit: (handler) => () => {
            submission = Promise.resolve(handler(values));
            return submission;
          },
        };
      },
    },
    "@/i18n/languages": {
      languages,
      getLanguage: (id) => languages.find((language) => language.id === id),
    },
    "@/i18n/navigation": {
      useRouter: () => ({
        push: (href) => navigations.push(["push", href]),
        replace: (href) => navigations.push(["replace", href]),
      }),
    },
    "@/hooks/useModal": {
      useModal: () => {
        const [isOpen, setOpen] = react.useState(false);
        return {
          isOpen,
          openModal: () => setOpen(true),
          closeModal: () => setOpen(false),
        };
      },
    },
    "react-hot-toast": {
      success: (message) => notices.push(["success", message]),
      error: (message) => notices.push(["error", message]),
    },
    "@/actions/admin/soilTreatments": actions,
    "@/icons": new Proxy({}, { get: () => () => null }),
  };
  const mocks = new Proxy(dependencies, {
    get: (target, name) => {
      if (Object.hasOwn(target, name)) return target[name];
      if (!components.has(name))
        components.set(
          name,
          Object.assign(() => null, { displayName: name }),
        );
      return {
        __esModule: true,
        default: components.get(name),
        Table: components.get(name),
        TableRow: components.get(name),
        TableHeader: components.get(name),
        TableBody: components.get(name),
        TableCell: components.get(name),
      };
    },
  });
  const component = load(base + file + ".tsx", mocks).default;
  function render() {
    cursor = 0;
    return component(props);
  }
  render();
  return {
    render,
    rules,
    fieldErrors,
    notices,
    navigations,
    get,
    put,
    find: (predicate) => findAll(render(), predicate)[0],
    all: (predicate) => findAll(render(), predicate),
    async submit() {
      findAll(render(), (node) => node.type === "form")[0].props.onSubmit({
        preventDefault() {},
        stopPropagation() {},
      });
      await submission;
    },
  };
}
test("basic form keeps the slug immutable, validates days only for relative timing and accepts duplicate sort zero", async () => {
  const saves = [];
  const h = uiHarness("TreatmentBasicStep", {
    treatment: record(),
    configuration: configuration(),
    busy: false,
    onDirty() {},
    onSave: async (data) => {
      saves.push(data);
      return { success: true };
    },
  });
  assert.equal(
    h.find((node) => node.props?.id === "treatment-slug").props.readOnly,
    true,
  );
  assert.equal(h.rules.get("sort_order").validate("0"), true);
  h.put("application_timing", "after_sowing");
  h.render();
  assert.equal(
    h.rules.get("application_days").validate("0"),
    "validation.days",
  );
  assert.equal(
    h.rules.get("application_days").validate("2.5"),
    "validation.days",
  );
  assert.equal(h.rules.get("application_days").validate("65535"), true);
  h.put("application_days", "5");
  await h.submit();
  assert.equal(saves[0].application_days, 5);
  h.put("application_timing", "condition_based");
  h.render();
  await h.submit();
  assert.equal(saves[1].application_days, null);
});
test("translation form supports an additional RTL language, limits, nested errors and retry values", async () => {
  const languages = [...catalog, { id: "ar", name: "Arabic", dir: "rtl" }],
    saves = [];
  const h = uiHarness(
    "TreatmentTranslationsStep",
    {
      treatment: record({
        translations: { ar: { ...translation(), name: "Arabic saved" } },
      }),
      configuration: configuration(languages),
      busy: false,
      onDirty() {},
      onSave: async (data) => {
        saves.push(data);
        return {
          success: false,
          errors: {
            "translations.ar.description": ["Required Arabic description"],
          },
        };
      },
    },
    { languages },
  );
  assert.equal(h.get("translations.ar.name"), "Arabic saved");
  assert.equal(
    h.find((node) => node.type === "section" && node.props.lang === "ar").props
      .dir,
    "rtl",
  );
  assert.equal(
    h.rules.get("translations.ar.description").validate("   "),
    "validation.required",
  );
  assert.equal(
    h.rules.get("translations.ar.description").validate("<b>HTML</b>"),
    "validation.plainText",
  );
  assert.equal(
    h.rules.get("translations.ar.short_description").validate("x".repeat(501)),
    "validation.max",
  );
  h.put("translations.ar.description", "Unsaved retry content");
  await h.submit();
  assert.equal(saves[0].ar.description, "Unsaved retry content");
  assert.equal(h.fieldErrors[0].name, "translations.ar.description");
  assert.equal(h.get("translations.ar.description"), "Unsaved retry content");
});
test("image reset preserves removals and new files; failed persistence retains the complete draft", async () => {
  const saves = [];
  const h = uiHarness("TreatmentImagesStep", {
    treatment: record({
      images: [
        { id: 8, image_url: "/a", sort_order: 0 },
        { id: 9, image_url: "/b", sort_order: 1 },
      ],
    }),
    configuration: configuration(),
    busy: false,
    onDirty() {},
    onSave: async (...args) => {
      saves.push(args);
      return { success: false, errors: { "images.abc": ["Bad file"] } };
    },
  });
  const file = new File(["image"], "soil.webp", { type: "image/webp" });
  const [first, second] = h.get("gallery");
  h.find(named("ProductImageGallery")).props.onChange([
    first,
    second,
    { token: "new:abc", file, preview: "blob:abc" },
  ]);
  h.find(named("ProductImageGallery")).props.onChange([
    h.get("gallery")[2],
    second,
  ]);
  h.find(
    (node) => node.type === "button" && node.props.children === "media.reset",
  ).props.onClick();
  assert.deepEqual(
    plain(h.get("gallery").map((item) => item.token)),
    ["id:9", "new:abc"],
  );
  await h.submit();
  assert.deepEqual(plain(saves[0][0]), {
    retain_image_ids: [9],
    remove_image_ids: [8],
    image_order: ["id:9", "new:abc"],
  });
  assert.equal(saves[0][1].get("images[abc]").name, "soil.webp");
  assert.equal(h.get("gallery")[1].file, file);
});
test("wizard stays put on failure, blocks duplicate submissions and replaces the create URL after save", async () => {
  let finish;
  const calls = [];
  const h = uiHarness(
    "SoilTreatmentForm",
    {
      initialTreatment: null,
      step: 1,
      configuration: configuration(),
      viewOnly: false,
    },
    {
      actions: {
        saveTreatmentBasic: (...args) => {
          calls.push(args);
          return new Promise((resolve) => {
            finish = resolve;
          });
        },
      },
    },
  );
  const step = h.find(named("TreatmentBasicStep"));
  const pending = step.props.onSave(basic());
  const duplicate = await step.props.onSave(basic());
  assert.equal(duplicate.success, false);
  assert.equal(calls.length, 1);
  finish({ success: false, message: "Correct fields" });
  await pending;
  assert.equal(h.navigations.length, 0);
  const retry = h.find(named("TreatmentBasicStep")).props.onSave(basic());
  finish({ success: true, data: record(), message: "Saved" });
  await retry;
  assert.deepEqual(h.navigations, [
    ["replace", "/admin/soil-treatments/14/step/2"],
  ]);
  assert.equal(h.notices.filter(([type]) => type === "success").length, 1);
});
test("completed records allow direct steps and returned draft progress is respected", async () => {
  const h = uiHarness(
    "SoilTreatmentForm",
    {
      initialTreatment: record({
        setup_status: "completed",
        completed_step: 5,
        next_step: null,
      }),
      step: 1,
      configuration: configuration(),
      viewOnly: false,
    },
    {
      actions: {
        saveTreatmentBasic: async () => ({
          success: true,
          data: record({ completed_step: 4, next_step: 5 }),
        }),
      },
    },
  );
  assert.equal(h.find(named("ProductWizardSteps")).props.maximumStep, 5);
  await h.find(named("TreatmentBasicStep")).props.onSave(basic());
  assert.equal(h.find(named("ProductWizardSteps")).props.completedStep, 4);
  assert.equal(h.find(named("ProductWizardSteps")).props.maximumStep, 5);
  assert.deepEqual(h.navigations[0], [
    "push",
    "/admin/soil-treatments/14/step/2",
  ]);
});
test("activation is unavailable for pending or draft records while active records can deactivate", () => {
  for (const item of [
    record(),
    record({ setup_status: "completed" }),
    record({ verification_status: "verified" }),
  ]) {
    const h = uiHarness("SoilTreatmentStatus", { record: item });
    assert.equal(h.find(named("Switch")).props.disabled, true);
  }
  const h = uiHarness("SoilTreatmentStatus", {
    record: record({ is_active: true }),
  });
  assert.equal(h.find(named("Switch")).props.disabled, false);
});
test("English and Hindi have matching keys and interpolation with real Hindi text", () => {
  const en = JSON.parse(
    fs.readFileSync("src/messages/en.json", "utf8"),
  ).soilTreatments;
  const hi = JSON.parse(
    fs.readFileSync("src/messages/hi.json", "utf8"),
  ).soilTreatments;
  function walk(left, right, path = "") {
    assert.deepEqual(Object.keys(left), Object.keys(right), path);
    for (const key of Object.keys(left)) {
      if (typeof left[key] === "object")
        walk(left[key], right[key], `${path}.${key}`);
      else {
        assert.equal(typeof right[key], "string");
        assert.deepEqual(
          (left[key].match(/\{\w+/g) ?? []).sort(),
          (right[key].match(/\{\w+/g) ?? []).sort(),
          `${path}.${key}`,
        );
        assert.equal(right[key].includes("??"), false);
      }
    }
  }
  walk(en, hi);
  assert.match(hi.title, /[\u0900-\u097f]/);
});
