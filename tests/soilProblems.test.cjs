const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const base = "src/app/[locale]/(admin)/admin/(pages)/soil-problems/";
const languages = [
  { id: "en", name: "English", dir: "ltr" },
  { id: "hi", name: "Hindi", dir: "ltr" },
];
const plain = (value) => JSON.parse(JSON.stringify(value));
const copy = (value) =>
  value instanceof File
    ? value
    : Array.isArray(value)
      ? value.map(copy)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value).map(([key, entry]) => [key, copy(entry)]),
          )
        : value;
const translation = (name = "Soil salinity") => ({
  name,
  short_description: null,
  description: "Scientific description",
  possible_causes: null,
  crop_impact: null,
  identification_signs: null,
  confirmation_guidance: null,
});
const problem = (extra = {}) => ({
  id: 7,
  slug: "soil-salinity",
  problem_type: "chemical",
  problem_type_label: "Chemical",
  default_priority: "medium",
  default_priority_label: "Medium",
  sort_order: 0,
  verification_status: "pending",
  verification_status_label: "Pending",
  is_active: false,
  is_active_label: "Inactive",
  image: "soil-problems/existing.jpg",
  image_url: "/images/existing.jpg",
  name: "Soil salinity",
  name_en: "Soil salinity",
  name_hi: "मिट्टी की लवणीयता",
  translations: { en: translation(), hi: translation("मिट्टी की लवणीयता") },
  created_at: null,
  updated_at: null,
  ...extra,
});
const payload = () => ({
  slug: "soil-salinity",
  problem_type: "chemical",
  default_priority: "medium",
  sort_order: 0,
  is_active: false,
  translations: problem().translations,
});
const success = (data) => ({ status: true, data, message: "Backend saved" });
const configuration = (catalogue = languages, can_verify = true) => ({
  problem_types: [{ value: "chemical", label: "Chemical" }],
  default_priorities: [{ value: "medium", label: "Medium" }],
  verification_statuses: [
    { value: "pending", label: "Pending" },
    { value: "verified", label: "Verified" },
  ],
  active_statuses: [
    { value: true, label: "Active" },
    { value: false, label: "Inactive" },
  ],
  languages: catalogue.map(({ id, name }) => ({
    value: id,
    label: name,
    required: true,
  })),
  default_locale: "en",
  can_verify,
  image: {
    max_files: 1,
    extensions: ["jpg", "jpeg", "png", "webp"],
    max_kb: 5120,
    max_pixels: 16000000,
  },
});

function load(file, dependencies) {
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
      URLSearchParams,
      setTimeout,
      clearTimeout,
      requestAnimationFrame: (task) => task(),
      require: (name) =>
        name === "react/jsx-runtime"
          ? jsx
          : Object.hasOwn(dependencies, name)
            ? dependencies[name]
            : (() => {
                throw Error("Unexpected dependency " + name);
              })(),
    },
    { filename: file },
  );
  return compiled.exports;
}

function apiHarness(
  responses,
  { admin = { id: 1, is_super_user: true }, catalogue = languages } = {},
) {
  const requests = [],
    invalidations = [];
  const api = load("src/lib/apis/admin/soilProblems.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (url, options = {}) => {
        requests.push({ url, options });
        const result = responses.shift();
        if (result instanceof Error) throw result;
        return result;
      },
    },
  }).soilProblemsAPI;
  const actions = load("src/actions/admin/soilProblems.ts", {
    "next/cache": { revalidatePath: (route) => invalidations.push(route) },
    "next-intl/server": { getTranslations: async () => (key) => key },
    "@/i18n/languages": { languages: catalogue },
    "@/lib/auth/dal": {
      requireAdmin: async () => {
        if (!admin) throw Error("Sign in required");
        return admin;
      },
    },
    "@/lib/api/handleActionError": {
      handleActionError: async (error) => {
        if (error.message === "NEXT_REDIRECT") throw error;
        return { success: false, message: error.message, errors: error.errors };
      },
    },
    "@/lib/apis/admin/soilProblems": { soilProblemsAPI: api },
  });
  return { api, actions, requests, invalidations };
}

test("listing and configuration use verified endpoints and retain combined inactive filters", async () => {
  const h = apiHarness([success([]), success(configuration())]);
  await h.api.list({
    search: "लवणीयता",
    problem_type: "chemical",
    verification_status: "pending",
    is_active: "0",
    page: 2,
    per_page: 15,
  });
  await h.api.options();
  assert.equal(h.requests[0].url, "/admin/soil-problems");
  assert.equal(h.requests[0].options.params.is_active, "0");
  assert.equal(h.requests[0].options.params.search, "लवणीयता");
  assert.equal(h.requests[1].url, "/admin/soil-problems/options");
  assert.equal(h.requests[1].options.method, undefined);
});

test("JSON create allowlists writable fields, all seven translation fields and configured locales", async () => {
  const h = apiHarness([success(problem())]);
  const result = await h.actions.saveSoilProblem(
    null,
    {
      ...payload(),
      owner_id: 123,
      image: "/private/path",
      translations: {
        ...payload().translations,
        en: { ...translation(), source_id: 42 },
        fr: translation("Unexpected"),
      },
    },
    new FormData(),
  );
  assert.equal(result.success, true);
  assert.equal(result.message, "Backend saved");
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].options.method, "POST");
  assert.deepEqual(plain(h.requests[0].options.data), payload());
  assert.equal(h.invalidations.length, 2);
});

test("multipart create saves record and image in one mutation and preserves Unicode/null semantics", async () => {
  const h = apiHarness([success(problem())]),
    uploads = new FormData();
  uploads.set(
    "image",
    new File(["image bytes"], "soil.webp", { type: "image/webp" }),
  );
  const result = await h.actions.saveSoilProblem(
    null,
    { ...payload(), verification_status: "verified", is_active: true },
    uploads,
  );
  assert.equal(result.success, true);
  assert.equal(h.requests.length, 1);
  const form = h.requests[0].options.data;
  assert.ok(form instanceof FormData);
  assert.equal(form.get("translations[hi][name]"), "मिट्टी की लवणीयता");
  assert.equal(form.get("translations[en][short_description]"), "");
  assert.equal(form.get("is_active"), "1");
  assert.equal(form.get("verification_status"), "verified");
  assert.equal(form.get("_method"), null);
});

test("multipart edit uses POST with PATCH override and returns backend re-verification state", async () => {
  const saved = problem({ verification_status: "pending", is_active: false }),
    h = apiHarness([success(saved)]),
    uploads = new FormData();
  uploads.set(
    "image",
    new File(["new image"], "new.png", { type: "image/png" }),
  );
  const result = await h.actions.saveSoilProblem(
    7,
    { ...payload(), is_active: true, verification_status: "verified" },
    uploads,
  );
  assert.equal(h.requests[0].url, "/admin/soil-problems/7");
  assert.equal(h.requests[0].options.method, "POST");
  assert.equal(h.requests[0].options.data.get("_method"), "PATCH");
  assert.equal(result.data.verification_status, "pending");
  assert.equal(result.data.is_active, false);
});

test("unchanged image is omitted; staged removal uses the verified JSON flag", async () => {
  const h = apiHarness([
    success(problem()),
    success(problem({ image: null, image_url: null })),
  ]);
  await h.actions.saveSoilProblem(7, payload(), new FormData());
  await h.actions.saveSoilProblem(
    7,
    { ...payload(), remove_image: true },
    new FormData(),
  );
  assert.equal(Object.hasOwn(h.requests[0].options.data, "image"), false);
  assert.equal(
    Object.hasOwn(h.requests[0].options.data, "remove_image"),
    false,
  );
  assert.equal(h.requests[1].options.method, "PATCH");
  assert.equal(h.requests[1].options.data.remove_image, true);
});

test("multiple files and simultaneous replacement/removal are rejected before mutation", async () => {
  const h = apiHarness([]),
    uploads = new FormData();
  uploads.append("image", new File(["one"], "one.png", { type: "image/png" }));
  uploads.append("image", new File(["two"], "two.png", { type: "image/png" }));
  assert.equal(
    (await h.actions.saveSoilProblem(7, payload(), uploads)).success,
    false,
  );
  uploads.delete("image");
  uploads.append("image", new File(["one"], "one.png", { type: "image/png" }));
  assert.equal(
    (
      await h.actions.saveSoilProblem(
        7,
        { ...payload(), remove_image: true },
        uploads,
      )
    ).success,
    false,
  );
  assert.equal(h.requests.length, 0);
});

test("backend field errors and protected deletion failures retain errors and do not invalidate", async () => {
  const validation = Object.assign(Error("Validation failed"), {
    errors: {
      "translations.hi.description": ["Required"],
      image: ["Invalid pixels"],
    },
  });
  const h = apiHarness([validation, Error("Published or referenced")]);
  const result = await h.actions.saveSoilProblem(7, payload(), new FormData());
  assert.deepEqual(result.errors, validation.errors);
  assert.equal(
    (await h.actions.deleteSoilProblem(7)).message,
    "Published or referenced",
  );
  assert.deepEqual(h.invalidations, []);
});

test("mutations authenticate, validate identifiers and preserve control-flow exceptions", async () => {
  const guest = apiHarness([], { admin: null });
  assert.equal(
    (await guest.actions.saveSoilProblem(null, payload(), new FormData()))
      .success,
    false,
  );
  assert.equal(
    (await guest.actions.updateSoilProblemStatus(7, true)).success,
    false,
  );
  assert.equal((await guest.actions.deleteSoilProblem(7)).success, false);
  assert.equal(guest.requests.length, 0);
  const h = apiHarness([]);
  assert.equal((await h.actions.deleteSoilProblem(-1)).success, false);
  assert.equal(
    (await h.actions.updateSoilProblemStatus(7, "0")).success,
    false,
  );
  const redirect = apiHarness([Error("NEXT_REDIRECT")]);
  await assert.rejects(
    redirect.actions.saveSoilProblem(null, payload(), new FormData()),
    /NEXT_REDIRECT/,
  );
});

test("dedicated status update forwards false and uses authoritative mutation response", async () => {
  const h = apiHarness([success(problem())]);
  const result = await h.actions.updateSoilProblemStatus(7, false);
  assert.equal(h.requests[0].url, "/admin/soil-problems/7/status");
  assert.deepEqual(plain(h.requests[0].options.data), { is_active: false });
  assert.equal(result.data.is_active, false);
});

test("another configured language is retained by the server allowlist", async () => {
  const catalogue = [...languages, { id: "ar", name: "Arabic", dir: "rtl" }],
    h = apiHarness([success(problem())], { catalogue });
  const translations = {
    ...payload().translations,
    ar: translation("تملح التربة"),
  };
  await h.actions.saveSoilProblem(
    null,
    { ...payload(), translations },
    new FormData(),
  );
  assert.deepEqual(
    plain(h.requests[0].options.data.translations.ar),
    translations.ar,
  );
});

function formHarness(
  record = null,
  catalogue = languages,
  responseFor = async () => ({
    success: true,
    data: problem(),
    message: "Backend saved",
  }),
  canVerify = true,
) {
  const hooks = [],
    rules = new Map(),
    fieldErrors = [],
    focuses = [],
    requests = [],
    notifications = [],
    navigations = [],
    components = new Map();
  let cursor = 0,
    defaults,
    values,
    submission;
  const noop = () => null;
  const react = {
    useRef: (initial) => {
      const i = cursor++;
      hooks[i] ??= { current: initial };
      return hooks[i];
    },
    useState: (initial) => {
      const i = cursor++;
      hooks[i] ??= { value: initial };
      return [
        hooks[i].value,
        (next) => {
          hooks[i].value =
            typeof next === "function" ? next(hooks[i].value) : next;
        },
      ];
    },
  };
  const form = {
    control: {},
    formState: {
      errors: {},
      get isDirty() {
        return JSON.stringify(defaults) !== JSON.stringify(values);
      },
    },
    register: (name, validation) => {
      rules.set(name, validation);
      return { name };
    },
    setValue: (name, value) => {
      values[name] = value;
    },
    setError: (name, error) => fieldErrors.push({ name, ...error }),
    setFocus: (name) => focuses.push(name),
    clearErrors: noop,
    reset: (next) => {
      values = copy(next);
    },
    handleSubmit: (submit) => () => {
      submission = Promise.resolve(submit(copy(values)));
      return submission;
    },
  };
  const dependencies = {
    react,
    "react-hook-form": {
      Controller: noop,
      useWatch: ({ name }) => values[name],
      useForm: (options) => {
        if (!values) {
          defaults = copy(options.defaultValues);
          values = copy(defaults);
        }
        return form;
      },
    },
    "next-intl": { useTranslations: () => (key) => key },
    "@/i18n/languages": {
      languages: catalogue,
      getLanguage: (id) => catalogue.find((language) => language.id === id),
    },
    "@/i18n/navigation": {
      useRouter: () => ({ push: (route) => navigations.push(route) }),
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
    "@/actions/admin/soilProblems": {
      saveSoilProblem: async (...args) => {
        requests.push(args);
        return responseFor(...args);
      },
    },
    "react-hot-toast": {
      success: (message) => notifications.push(["success", message]),
      error: (message) => notifications.push(["error", message]),
    },
    "@/icons": new Proxy({}, { get: () => noop }),
  };
  const dependencyProxy = new Proxy(dependencies, {
    getOwnPropertyDescriptor: (target, name) =>
      Object.getOwnPropertyDescriptor(target, name) ?? {
        configurable: true,
        enumerable: true,
      },
    get: (target, name) => {
      if (Object.hasOwn(target, name)) return target[name];
      if (!components.has(name))
        components.set(
          name,
          Object.assign(() => null, { displayName: name }),
        );
      return { __esModule: true, default: components.get(name) };
    },
  });
  const component = load(
    base + "_components/SoilProblemForm.tsx",
    dependencyProxy,
  ).default;
  const config = configuration(catalogue, canVerify);
  const render = () => {
    cursor = 0;
    return component({ problem: record, configuration: config });
  };
  function findIn(element, predicate) {
    if (!element) return undefined;
    if (predicate(element)) return element;
    for (const child of [element.props?.children ?? []].flat(Infinity)) {
      const result = findIn(child, predicate);
      if (result) return result;
    }
  }
  const find = (predicate) => findIn(render(), predicate);
  render();
  return {
    render,
    find,
    form,
    rules,
    fieldErrors,
    focuses,
    requests,
    notifications,
    navigations,
    config,
    dependencies: dependencyProxy,
    values: () => copy(values),
    fill: (next) => {
      values = copy(next);
    },
    async submit() {
      find((element) => element.type === "form").props.onSubmit({
        preventDefault() {},
      });
      await submission;
    },
  };
}
const named = (name) => (element) => element.type?.displayName?.endsWith(name);

test("form uses backend publication defaults and populates all translation fields by language ID", () => {
  const h = formHarness();
  assert.equal(h.values().default_priority, "medium");
  assert.equal(h.values().is_active, false);
  assert.equal(h.values().verification_status, "pending");
  assert.deepEqual(
    Object.keys(h.values().translations.hi).sort(),
    Object.keys(translation()).sort(),
  );
  const edited = formHarness(problem());
  assert.equal(edited.values().translations.hi.name, "मिट्टी की लवणीयता");
  assert.equal(
    edited.find((element) => element.props?.id === "soil-problem-slug").props
      .readOnly,
    true,
  );
});

test("image removal is confirmed and staged, Undo restores it, and failed saves preserve the draft", async () => {
  const h = formHarness(problem(), languages, async () => ({
    success: false,
    message: "Try again",
  }));
  h.find(named("ImageUpload")).props.onRemoveExisting();
  h.find(named("ProductConfirmDialog")).props.onConfirm();
  assert.equal(h.find(named("ImageUpload")).props.removalPending, true);
  assert.equal(h.requests.length, 0);
  h.find(named("ImageUpload")).props.onUndoRemove();
  assert.equal(h.find(named("ImageUpload")).props.removalPending, false);
  h.find(named("ImageUpload")).props.onRemoveExisting();
  h.find(named("ProductConfirmDialog")).props.onConfirm();
  await h.submit();
  assert.equal(h.requests[0][1].remove_image, true);
  assert.equal(h.find(named("ImageUpload")).props.removalPending, true);
  assert.equal(h.navigations.length, 0);
});

test("replacement discard restores the existing preview and file validation follows backend size", () => {
  const h = formHarness(problem());
  const original = h.find(named("ImageUpload")).props.existingImageUrl;
  const image = new File(["image"], "new.webp", { type: "image/webp" });
  assert.equal(h.find(named("ImageUpload")).props.onChange([image]), true);
  assert.equal(h.find(named("ImageUpload")).props.selectedFile, image);
  assert.equal(h.find(named("ImageUpload")).props.onChange([]), true);
  assert.equal(h.find(named("ImageUpload")).props.selectedFile, null);
  assert.equal(h.find(named("ImageUpload")).props.existingImageUrl, original);
  assert.equal(
    h
      .find(named("ImageUpload"))
      .props.onChange([new File([], "empty.png", { type: "image/png" })]),
    false,
  );
  h.config.image.max_kb = 1;
  assert.equal(
    h
      .find(named("ImageUpload"))
      .props.onChange([
        new File(["a".repeat(1025)], "big.png", { type: "image/png" }),
      ]),
    false,
  );
  assert.equal(
    h
      .find(named("ImageUpload"))
      .props.onChange([new File(["a"], "bad.gif", { type: "image/gif" })]),
    false,
  );
});

test("review controls omit unauthorized verification and backend field errors map to language paths", async () => {
  const h = formHarness(
    problem(),
    languages,
    async () => ({
      success: false,
      message: "Validation failed",
      errors: {
        "translations.hi.description": ["Required"],
        remove_image: ["Image rejected"],
      },
    }),
    false,
  );
  assert.equal(
    h.find(
      (element) => element.props?.id === "soil-problem-verification_status",
    ).props.disabled,
    true,
  );
  await h.submit();
  assert.equal(Object.hasOwn(h.requests[0][1], "verification_status"), false);
  assert.deepEqual(
    h.fieldErrors.map((error) => error.name),
    ["translations.hi.description", "image"],
  );
  assert.deepEqual(h.focuses, ["translations.hi.description"]);
  assert.equal(h.notifications.length, 1);
});

test("additional configured RTL language participates in edit defaults, errors, submission and create reset", async () => {
  const catalogue = [...languages, { id: "ar", name: "Arabic", dir: "rtl" }];
  const record = problem({
    translations: { ...problem().translations, ar: translation("تملح التربة") },
  });
  const edit = formHarness(record, catalogue, async () => ({
    success: false,
    message: "Correct Arabic",
    errors: { "translations.ar.name": ["Required"] },
  }));
  assert.equal(edit.values().translations.ar.name, "تملح التربة");
  await edit.submit();
  assert.equal(edit.requests[0][1].translations.ar.name, "تملح التربة");
  assert.equal(edit.fieldErrors[0].name, "translations.ar.name");
  const create = formHarness(null, catalogue);
  create.fill({
    ...create.values(),
    slug: "new-problem",
    problem_type: "chemical",
    translations: {
      ...create.values().translations,
      ar: {
        ...translation("New Arabic"),
        short_description: "",
        possible_causes: "",
        crop_impact: "",
        identification_signs: "",
        confirmation_guidance: "",
      },
    },
  });
  await create.submit();
  assert.equal(create.requests[0][1].translations.ar.name, "New Arabic");
  assert.deepEqual(create.notifications, [["success", "Backend saved"]]);
  assert.equal(create.values().translations.ar.name, "");
  assert.equal(create.navigations[0], "/admin/soil-problems");
  const fields = load(
    base + "_components/SoilProblemTranslationFields.tsx",
    edit.dependencies,
  ).default({ form: edit.form, configuration: edit.config });
  const sections = [];
  function visit(element) {
    if (!element) return;
    if (element.type === "section") sections.push(element);
    for (const child of [element.props?.children ?? []].flat(Infinity))
      visit(child);
  }
  visit(fields);
  assert.equal(sections[2].props.lang, "ar");
  assert.equal(sections[2].props.dir, "rtl");
});

test("required translated text rejects whitespace, HTML and limits without rejecting Unicode", () => {
  const h = formHarness();
  const fields = load(
    base + "_components/SoilProblemTranslationFields.tsx",
    h.dependencies,
  ).default({ form: h.form, configuration: h.config });
  const controllers = [];
  function visit(element) {
    if (!element) return;
    if (element.props?.rules) controllers.push(element);
    for (const child of [element.props?.children ?? []].flat(Infinity))
      visit(child);
  }
  visit(fields);
  const name = h.rules.get("translations.hi.name");
  assert.equal(name.maxLength.value, 255);
  assert.notEqual(name.validate.required("   "), true);
  assert.equal(name.validate.required("मिट्टी"), true);
  assert.notEqual(name.validate.plainText("<script>text</script>"), true);
  const description = controllers.find(
    (element) => element.props.name === "translations.hi.description",
  ).props.rules;
  assert.notEqual(description.validate.required(""), true);
  assert.equal(description.maxLength.value, 16000);
  assert.equal(
    h.rules.get("translations.hi.short_description").maxLength.value,
    500,
  );
});

test("duplicate form submits are guarded and controls stay pending until response", async () => {
  let resolve;
  const waiting = new Promise((done) => {
    resolve = done;
  });
  const h = formHarness(problem(), languages, () => waiting);
  const first = h.submit();
  const second = h.submit();
  assert.equal(h.requests.length, 1);
  assert.equal(
    h.find((element) => element.type === "fieldset").props.disabled,
    true,
  );
  resolve({ success: true, data: problem(), message: "Backend saved" });
  await Promise.all([first, second]);
  assert.equal(h.requests.length, 1);
});

test("English and Hindi messages have matching keys and interpolations", () => {
  const en = JSON.parse(fs.readFileSync("src/messages/en.json", "utf8")),
    hi = JSON.parse(fs.readFileSync("src/messages/hi.json", "utf8"));
  function flatten(value, prefix = "") {
    return Object.entries(value).flatMap(([key, entry]) =>
      typeof entry === "string"
        ? [[prefix + key, entry]]
        : flatten(entry, prefix + key + "."),
    );
  }
  const english = new Map(flatten(en.soilProblems)),
    hindi = new Map(flatten(hi.soilProblems));
  assert.deepEqual([...english.keys()], [...hindi.keys()]);
  for (const [key, message] of english)
    assert.deepEqual(
      (message.match(/\{\w+\}/g) ?? []).sort(),
      (hindi.get(key).match(/\{\w+\}/g) ?? []).sort(),
      key,
    );
  assert.ok(en.sidebar.items.soilProblems);
  assert.ok(hi.sidebar.items.soilProblems);
});

function elements(root, predicate) {
  const found = [];
  function visit(element) {
    if (!element || typeof element !== "object") return;
    if (predicate(element)) found.push(element);
    for (const child of [element.props?.children ?? []].flat(Infinity))
      visit(child);
  }
  visit(root);
  return found;
}

function uiMocks() {
  return new Proxy(
    {},
    {
      get: (_, name) =>
        Object.assign(() => null, { displayName: String(name) }),
    },
  );
}

test("list renders only the seven requested columns, bilingual names and real pagination", async () => {
  const ui = uiMocks();
  const list = load(base + "_components/SoilProblemList.tsx", {
    "next-intl/server": {
      getTranslations: async () => (key, values) =>
        values ? JSON.stringify(values) : key,
    },
    "@/components/common/ImagePreview": {
      default: ui.ImagePreview,
      __esModule: true,
    },
    "@/components/admin/ui/badge/Badge": {
      default: ui.Badge,
      __esModule: true,
    },
    "@/components/admin/common/UrlPagination": {
      default: ui.UrlPagination,
      __esModule: true,
    },
    "@/components/admin/ui/table": ui,
    "@/icons": ui,
    "./SoilProblemStatus": { default: ui.Status, __esModule: true },
    "./SoilProblemActions": { default: ui.Actions, __esModule: true },
  }).default;
  const pagination = {
    current_page: 2,
    last_page: 4,
    per_page: 15,
    total: 48,
    from: 16,
    to: 30,
  };
  const tree = await list({
    response: { ...success([problem({ image_url: null })]), pagination },
    filtered: true,
  });
  assert.deepEqual(
    elements(tree, (element) => element.props?.isHeader).map(
      (element) => element.props.children,
    ),
    [
      "table.problem",
      "table.problemType",
      "table.priority",
      "table.verification",
      "table.status",
      "table.sortOrder",
      "table.actions",
    ],
  );
  const paragraphs = elements(tree, (element) => element.type === "p");
  assert.ok(
    paragraphs.some((element) => element.props.children === "Soil salinity"),
  );
  assert.ok(
    paragraphs.some(
      (element) => element.props.children === "मिट्टी की लवणीयता",
    ),
  );
  const images = elements(
    tree,
    (element) => element.type?.displayName === "ImagePreview",
  );
  assert.equal(images[0].props.src, "");
  const pager = elements(
    tree,
    (element) => element.type?.displayName === "UrlPagination",
  )[0];
  assert.equal(pager.props.currentPage, 2);
  assert.equal(pager.props.totalPages, 4);
  assert.ok(
    paragraphs.some(
      (element) =>
        element.props.children ===
        JSON.stringify({ from: 16, to: 30, total: 48 }),
    ),
  );
});

test("filters reset pagination, preserve combined inactive values, clear and follow URL values", async () => {
  let query =
    "page=4&search=salinity&problem_type=chemical&verification_status=pending&is_active=0&context=kept";
  let values, cleanup;
  const routes = [],
    ui = uiMocks();
  const filter = load(base + "_components/SoilProblemFilters.tsx", {
    react: {
      useRef: () => ({ current: null }),
      useEffect: (effect) => {
        cleanup = effect();
      },
      useTransition: () => [false, (task) => task()],
    },
    "react-hook-form": {
      useForm: (options) => {
        values = copy(options.values);
        return {
          register: (name) => ({ name }),
          getValues: () => values,
          setValue: (name, value) => {
            values[name] = value;
          },
          reset: (next) => {
            values = copy(next);
          },
          handleSubmit: (submit) => () => submit(values),
        };
      },
    },
    "next/navigation": { useSearchParams: () => new URLSearchParams(query) },
    "next-intl": { useTranslations: () => (key) => key },
    "@/i18n/navigation": {
      usePathname: () => "/admin/soil-problems",
      useRouter: () => ({ push: (route) => routes.push(route) }),
    },
    "@/components/admin/form/input/InputField": {
      default: ui.Input,
      __esModule: true,
    },
    "@/components/admin/form/Label": { default: ui.Label, __esModule: true },
    "@/components/admin/common/FilterSelect": {
      default: ui.Select,
      __esModule: true,
    },
    "@/icons": ui,
  }).default;
  const initial = {
    search: "salinity",
    problem_type: "chemical",
    verification_status: "pending",
    is_active: "0",
  };
  let tree = filter({ initial, configuration: configuration() });
  elements(
    tree,
    (element) => element.props?.id === "soil-problem-filter-active",
  )[0].props.onChange({ target: { value: "0" } });
  let url = new URL(routes[0], "http://localhost");
  assert.equal(url.searchParams.get("page"), null);
  assert.equal(url.searchParams.get("is_active"), "0");
  assert.equal(url.searchParams.get("problem_type"), "chemical");
  assert.equal(url.searchParams.get("context"), "kept");
  elements(tree, (element) => element.type === "button")[0].props.onClick();
  url = new URL(routes[1], "http://localhost");
  assert.equal(url.searchParams.get("search"), null);
  assert.equal(url.searchParams.get("is_active"), null);
  assert.equal(url.searchParams.get("page"), null);
  query = "search=Back&is_active=1&page=2";
  tree = filter({
    initial: { ...initial, search: "Back", is_active: "1" },
    configuration: configuration(),
  });
  assert.equal(values.search, "Back");
  assert.equal(values.is_active, "1");
  const before = routes.length;
  elements(
    tree,
    (element) => element.props?.id === "soil-problem-search",
  )[0].props.onChange({ target: { value: "New search" } });
  assert.equal(routes.length, before);
  await new Promise((resolve) => setTimeout(resolve, 400));
  assert.equal(
    new URL(routes.at(-1), "http://localhost").searchParams.get("search"),
    "New search",
  );
  elements(
    tree,
    (element) => element.props?.id === "soil-problem-search",
  )[0].props.onChange({ target: { value: "Cancelled" } });
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 400));
  assert.equal(routes.length, before + 1, "unmount cancels pending debounce");
});

test("activation is blocked for unverified rows, failed status writes retain the prior value", async () => {
  let activeProblem = problem(),
    cursor = 0;
  const hooks = [],
    calls = [],
    ui = uiMocks(),
    notifications = [];
  const status = load(base + "_components/SoilProblemStatus.tsx", {
    react: {
      useRef: (initial) => {
        const i = cursor++;
        hooks[i] ??= { current: initial };
        return hooks[i];
      },
      useState: (initial) => {
        const i = cursor++;
        hooks[i] ??= { value: initial };
        return [
          hooks[i].value,
          (next) => {
            hooks[i].value = next;
          },
        ];
      },
    },
    "next-intl": { useTranslations: () => (key) => key },
    "react-hot-toast": {
      success: (message) => notifications.push(message),
      error: (message) => notifications.push(message),
    },
    "@/components/admin/form/switch/Switch": {
      default: ui.Switch,
      __esModule: true,
    },
    "@/actions/admin/soilProblems": {
      updateSoilProblemStatus: async (...args) => {
        calls.push(args);
        return { success: false, message: "Backend refused" };
      },
    },
  }).default;
  const render = () => {
    cursor = 0;
    return status({ problem: activeProblem });
  };
  const toggle = () =>
    elements(render(), (element) => element.type?.displayName === "Switch")[0];
  assert.equal(toggle().props.disabled, true);
  await toggle().props.onChange(true);
  assert.equal(calls.length, 0);
  activeProblem = problem({ is_active: true, verification_status: "verified" });
  assert.equal(toggle().props.disabled, false);
  toggle().props.onChange(false);
  assert.equal(
    toggle().props.checked,
    true,
    "there is no optimistic success state",
  );
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, [[7, false]]);
  assert.equal(toggle().props.checked, true);
  assert.ok(
    elements(render(), (element) => element.props?.role === "alert").length,
  );
  assert.deepEqual(notifications, ["Backend refused"]);
});
