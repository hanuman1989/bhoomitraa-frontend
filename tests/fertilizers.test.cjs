const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const root = "src/app/[locale]/(admin)/admin/(pages)/fertilizers/_components/";
const clone = (value) => JSON.parse(JSON.stringify(value));
const languages = [
  { id: "en", name: "English", dir: "ltr" },
  { id: "hi", name: "Hindi", dir: "ltr" },
  { id: "ar", name: "Arabic", dir: "rtl" },
];
function load(file, dependencies = {}, globals = {}) {
  const loadedModule = { exports: {} };
  const code = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  ).outputText;
  vm.runInNewContext(code, {
    module: loadedModule,
    exports: loadedModule.exports,
    FormData,
    File,
    URLSearchParams,
    console,
    ...globals,
    require(name) {
      if (name === "react/jsx-runtime") return jsx;
      if (Object.hasOwn(dependencies, name)) return dependencies[name];
      throw new Error(`Unexpected dependency ${name}`);
    },
  });
  return loadedModule.exports;
}

const seedDomain = load("src/types/admin/seed.ts");
const domain = load("src/types/admin/fertilizer.ts", {
  "@/types/admin/seed": seedDomain,
});
const ApiError = load("src/lib/api/ApiError.ts").ApiError;
const basic = {
  name: "Urea",
  slug: "urea",
  fertilizer_code: "FRT-001",
  fertilizer_type: "straight",
  form: "granular",
  grade: "46-0-0",
  brand_name: "IFFCO",
  manufacturer_name: null,
  default_unit_code: "kg",
  reference_pack_quantity: "50.0000",
  reference_pack_unit_code: "kg",
  application_method: null,
};
const images = [
  { id: 11, image_url: "/image-11.jpg", alt_text: "First", sort_order: 1 },
  { id: 12, image_url: "/image-12.jpg", alt_text: null, sort_order: 2 },
];
const nutrients = [
  {
    id: 8,
    nutrient_code: "N",
    content_value: "46.0000",
    content_unit_code: "percent_ww",
  },
  {
    id: 9,
    nutrient_code: "S",
    content_value: "0.0000",
    content_unit_code: "percent_ww",
  },
];
// The nutrient options as GET /admin/nutrients/options returns them:
// codes in the backend's code order, with the group order given separately.
const nutrientGroupOf = {
  N: "primary",
  P2O5: "primary",
  K2O: "primary",
  S: "secondary",
  Zn: "micronutrient",
  Fe: "micronutrient",
  Mn: "micronutrient",
  Cu: "micronutrient",
  B: "micronutrient",
  Mo: "micronutrient",
  Cl: "micronutrient",
  Ni: "micronutrient",
  Ca: "secondary",
  Mg: "secondary",
  OC: "organic",
};
const nutrientOptions = {
  nutrient_codes: Object.entries(nutrientGroupOf).map(([value, group]) => ({
    value,
    label: `${value} label`,
    group,
    group_label: `${group} heading`,
  })),
  nutrient_groups: ["primary", "secondary", "micronutrient", "organic"].map(
    (value) => ({ value, label: `${value} heading` }),
  ),
  content_units: [
    { value: "percent_ww", label: "% w/w" },
    { value: "percent_wv", label: "% w/v" },
    { value: "g_per_l", label: "g/L" },
  ],
};
// The same response with the real P2O5 label and a unit only the API knows.
const apiOnlyOptions = {
  ...nutrientOptions,
  nutrient_codes: nutrientOptions.nutrient_codes.map((option) =>
    option.value === "P2O5" ? { ...option, label: "Phosphate (P₂O₅)" } : option,
  ),
  content_units: [
    { value: "g_per_kg", label: "g/kg" },
    ...nutrientOptions.content_units,
  ],
};
const fertilizer = {
  ...basic,
  id: 42,
  fertilizer_id: 42,
  name: "यूरिया",
  source_id: null,
  source: null,
  description: null,
  usage_instructions: null,
  composition_notes: "Label values",
  nutrients,
  verification_status: "pending",
  is_active: false,
  requested_is_active: false,
  setup_status: "draft",
  completed_step: 1,
  next_step: 2,
  primary_image: images[0],
  images,
  translations: {
    en: {
      name: basic.name,
      description: "English description",
      usage_instructions: null,
    },
    hi: {
      name: "यूरिया",
      description: null,
      usage_instructions: "Instructions",
    },
  },
  ready_to_finalize: false,
  readiness_errors: { completed_step: ["Complete all steps"] },
};
const pagination = {
  current_page: 1,
  last_page: 1,
  per_page: 10,
  total: 1,
  from: 1,
  to: 1,
};
function serviceHarness(responses = [], admin = { is_super_user: true }) {
  const calls = [],
    invalidations = [];
  const service = load("src/lib/apis/admin/fertilizers.ts", {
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
  const translations = { getTranslations: async () => (key) => key };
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
  const actions = load("src/actions/admin/fertilizers.ts", {
    "next/cache": { revalidatePath: (path) => invalidations.push(path) },
    "next-intl/server": translations,
    "@/lib/auth/dal": {
      requireAdmin: async () => {
        if (!admin) throw new ApiError("Sign in", 401);
        return admin;
      },
    },
    "@/lib/apis/admin/fertilizers": service,
    "@/lib/api/handleActionError": errorHandler,
    "@/i18n/languages": { languages },
    "@/types/admin/fertilizer": domain,
    "@/types/admin/seed": seedDomain,
  });
  return { service: service.fertilizersAPI, actions, calls, invalidations };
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
  const slots = [],
    cleanups = [];
  let cursor = 0;
  const react = {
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
    useId() {
      return "test-fertilizer-form";
    },
    useEffect(callback) {
      const cleanup = callback();
      if (cleanup) cleanups.push(cleanup);
    },
    useTransition() {
      return [false, (callback) => callback()];
    },
  };
  return {
    react,
    reset() {
      cursor = 0;
    },
    cleanup() {
      cleanups.forEach((fn) => fn());
    },
  };
}
const ui = {
  "next-intl": {
    useLocale: () => "en-IN",
    useTranslations: () =>
      Object.assign(
        (key, args) => (args ? `${key}:${JSON.stringify(args)}` : key),
        { has: () => true },
      ),
  },
  "@/i18n/languages": {
    languages,
    getLanguage: (id) => languages.find((language) => language.id === id),
  },
  "@/i18n/routing": { routing: { defaultLocale: "en" } },
  "@/icons": new Proxy({}, { get: () => () => null }),
  "@/types/admin/fertilizer": domain,
  "@/types/admin/seed": seedDomain,
  "@/components/admin/common/ComponentCard": {
    __esModule: true,
    default: "card",
  },
  "@/components/admin/form/input/InputField": {
    __esModule: true,
    default: "input",
  },
  "@/components/admin/form/Label": { __esModule: true, default: "label" },
  "@/components/admin/common/FilterSelect": {
    __esModule: true,
    default: "select",
  },
  "@/components/admin/form/switch/Switch": {
    __esModule: true,
    default: "switch",
  },
  "@/components/admin/ui/badge/Badge": { __esModule: true, default: "badge" },
  "@/components/common/ImagePreview": { __esModule: true, default: "image" },
  "@/app/[locale]/(admin)/admin/(pages)/crop-stage-timelines/_components/TimelineRelationSelect":
    { __esModule: true, default: "relation" },
  "@/i18n/navigation": { Link: "link" },
};
function stepHarness(
  file,
  record = fertilizer,
  respond = async () => ({ success: false, message: "Retry" }),
) {
  const state = hooks(),
    rules = {},
    fieldErrors = [],
    calls = [],
    revoked = [];
  let values,
    drop,
    sequence = 0;
  const form = {
    control: {},
    formState: { errors: {}, isDirty: false },
    register(name, rule) {
      rules[name] = rule;
      return { name };
    },
    getValues(name) {
      return name
        ? name.split(".").reduce((object, key) => object[key], values)
        : values;
    },
    setValue(name, value) {
      values[name] = value;
      form.formState.isDirty = true;
    },
    clearErrors() {},
    setError(name, error) {
      fieldErrors.push({ name, ...error });
    },
    handleSubmit(submit) {
      return () => submit(values);
    },
  };
  const Form = load(
    file.startsWith("src/") ? file : root + file,
    {
      ...ui,
      "@/components/admin/common/ProductImageGallery": "Gallery",
      react: state.react,
      "react-hook-form": {
        Controller: "controller",
        useForm(options) {
          values ??= options.defaultValues;
          return form;
        },
        useWatch: ({ name }) => values[name],
        useFieldArray({ name, rules: rule }) {
          rules[name] = rule;
          return {
            fields: values[name].map((row, index) => ({
              ...row,
              id: "row-" + index,
            })),
            append: (row) => {
              values[name].push(row);
              form.formState.isDirty = true;
            },
            remove: (index) => {
              values[name].splice(index, 1);
              form.formState.isDirty = true;
            },
          };
        },
        useController({ name, rules: rule }) {
          rules[name] = rule;
          return {
            field: {
              value: values[name],
              onChange: (value) => form.setValue(name, value),
            },
          };
        },
      },
      "react-dropzone": {
        useDropzone(options) {
          drop = options;
          return {
            getRootProps: () => ({}),
            getInputProps: () => ({}),
            isDragActive: false,
          };
        },
      },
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
      "@/components/admin/common/ProductConfirmDialog": {
        __esModule: true,
        default: "confirm",
      },
      "./SeedConfirmDialog": { __esModule: true, default: "confirm" },
    },
    {
      URL: {
        createObjectURL: () => `blob:test-${++sequence}`,
        revokeObjectURL: (value) => revoked.push(value),
      },
      crypto: { randomUUID: () => `key-${sequence}` },
    },
  ).default;
  const render = (extra = {}) => {
    state.reset();
    return Form({
      fertilizer: record,
      seed: record,
      namespace: "fertilizers",
      instructionsField: "usage_instructions",
      requireSourceWhenVerified: false,
      nutrientOptions,
      choices: {},
      selections: {},
      busy: false,
      canReview: true,
      onDirty() {},
      onSave: async (...args) => {
        calls.push(args);
        return respond(...args);
      },
      ...extra,
    });
  };
  render();
  return {
    render,
    rules,
    fieldErrors,
    calls,
    revoked,
    values: () => values,
    fill: (next) => Object.assign(values, next),
    drop: (accepted, rejected = []) => drop.onDrop(accepted, rejected),
    submit: () =>
      findAll(render(), (e) => e.type === "form")[0].props.onSubmit({
        preventDefault() {},
      }),
    cleanup: state.cleanup,
  };
}

test("fertilizer client uses eleven verified routes and empty finalize/delete bodies", async () => {
  const h = serviceHarness();
  await h.service.list({
    fertilizer_type: "straight",
    form: "granular",
    verification_status: "pending",
    is_active: "0",
    page: 2,
  });
  await h.service.show(42);
  await h.service.createStepOne(basic);
  await h.service.updateStepOne(42, basic);
  await h.service.saveNutrients(42, { nutrients: [], composition_notes: null });
  await h.service.saveTranslations(42, fertilizer.translations);
  await h.service.saveMedia(42, new FormData());
  await h.service.review(42);
  await h.service.finalize(42);
  await h.service.updateStatus(42, false);
  await h.service.delete(42);
  assert.deepEqual(
    h.calls.map((c) => [c.url, c.options.method ?? "GET"]),
    [
      ["/admin/fertilizers", "GET"],
      ["/admin/fertilizers/42", "GET"],
      ["/admin/fertilizers/step-1", "POST"],
      ["/admin/fertilizers/42/step-1", "PATCH"],
      ["/admin/fertilizers/42/step-2", "PATCH"],
      ["/admin/fertilizers/42/step-3", "PATCH"],
      ["/admin/fertilizers/42/step-4", "POST"],
      ["/admin/fertilizers/42/review", "GET"],
      ["/admin/fertilizers/42/finalize", "POST"],
      ["/admin/fertilizers/42/status", "PATCH"],
      ["/admin/fertilizers/42", "DELETE"],
    ],
  );
  assert.equal(h.calls[0].options.params.is_active, "0");
  assert.equal(h.calls[8].options.data, undefined);
  assert.equal(h.calls[10].options.data, undefined);
  assert.deepEqual(clone(h.calls[9].options.data), { is_active: false });
});
test("basic and nutrient saves allowlist actual fields, retain strings and update the existing ID", async () => {
  const h = serviceHarness(Array(3).fill({ status: true, data: fertilizer }));
  await h.actions.saveFertilizerBasic(null, {
    ...basic,
    is_active: true,
    verification_status: "verified",
    translations: {},
    crop_id: 3,
  });
  assert.deepEqual(clone(h.calls[0].options.data), basic);
  await h.actions.saveFertilizerBasic(42, basic);
  assert.equal(h.calls[1].url, "/admin/fertilizers/42/step-1");
  await h.actions.saveFertilizerNutrients(42, {
    nutrients: [{ ...nutrients[1], is_primary: true }],
    composition_notes: "Saved",
  });
  assert.deepEqual(clone(h.calls[2].options.data), {
    nutrients: [
      {
        nutrient_code: "S",
        content_value: "0.0000",
        content_unit_code: "percent_ww",
      },
    ],
    composition_notes: "Saved",
  });
  assert.equal(h.invalidations.length, 9);
});
test("translations derive all configured locales and writable fields while omitted stored languages stay untouched", async () => {
  const h = serviceHarness([{ status: true, data: fertilizer }]);
  await h.actions.saveFertilizerTranslations(42, {
    ...fertilizer.translations,
    ar: {
      name: "Arabic fertilizer",
      description: null,
      usage_instructions: "RTL instructions",
      id: 9,
    },
    legacy: { name: "Preserve" },
  });
  const sent = h.calls[0].options.data.translations;
  assert.deepEqual(Object.keys(sent), ["en", "hi", "ar"]);
  assert.equal("id" in sent.ar, false);
  assert.equal(sent.ar.usage_instructions, "RTL instructions");
  assert.equal(
    (
      await serviceHarness().actions.saveFertilizerTranslations(
        42,
        fertilizer.translations,
      )
    ).success,
    false,
  );
});
test("multipart mixed-gallery ordering sends retained IDs and new tokens without re-uploading existing images", async () => {
  const h = serviceHarness([{ status: true, data: fertilizer }]);
  const uploads = new FormData();
  uploads.append(
    "images[k1]",
    new File(["image"], "fertilizer.webp", { type: "image/webp" }),
  );
  const result = await h.actions.saveFertilizerMedia(
    42,
    {
      source_id: null,
      verification_status: "pending",
      is_active: false,
      retain_image_ids: [12],
      remove_image_ids: [11],
      image_order: ["new:k1", "id:12"],
    },
    uploads,
  );
  assert.equal(result.success, true);
  const body = h.calls[0].options.data;
  assert.equal(body.get("source_id"), "");
  assert.equal(body.get("is_active"), "0");
  assert.deepEqual(body.getAll("image_order[]"), ["new:k1", "id:12"]);
  assert.deepEqual(body.getAll("retain_image_ids[]"), ["12"]);
  assert.deepEqual(body.getAll("remove_image_ids[]"), ["11"]);
  assert.equal(
    [...body.values()].filter((value) => value instanceof File).length,
    1,
  );
});
test("gallery reorder-only and removal-all payloads keep backend image-plan semantics", async () => {
  const h = serviceHarness(Array(2).fill({ status: true, data: fertilizer }));
  await h.actions.saveFertilizerMedia(
    42,
    {
      source_id: 9,
      verification_status: "verified",
      is_active: true,
      retain_image_ids: [11, 12],
      remove_image_ids: [],
      image_order: ["id:12", "id:11"],
    },
    new FormData(),
  );
  assert.equal(
    [...h.calls[0].options.data.values()].filter(
      (value) => value instanceof File,
    ).length,
    0,
  );
  await h.actions.saveFertilizerMedia(
    42,
    {
      source_id: null,
      verification_status: "pending",
      is_active: false,
      retain_image_ids: [],
      remove_image_ids: [11, 12],
      image_order: [],
    },
    new FormData(),
  );
  assert.deepEqual(h.calls[1].options.data.getAll("remove_image_ids[]"), [
    "11",
    "12",
  ]);
});
test("uploads reject empty, oversized, unsupported, excessive and malformed files; reviewer boundaries remain authoritative", async () => {
  const values = {
    source_id: null,
    verification_status: "pending",
    is_active: false,
    retain_image_ids: [],
    remove_image_ids: [],
    image_order: ["new:k1"],
  };
  for (const file of [
    new File([], "fertilizer.jpg", { type: "image/jpeg" }),
    new File(["x"], "fertilizer.svg", { type: "image/svg+xml" }),
    new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.jpg", {
      type: "image/jpeg",
    }),
  ]) {
    const h = serviceHarness();
    const data = new FormData();
    data.append("images[k1]", file);
    assert.equal(
      (await h.actions.saveFertilizerMedia(42, values, data)).success,
      false,
    );
    assert.equal(h.calls.length, 0);
  }
  const h = serviceHarness();
  const tooMany = new FormData();
  for (let i = 0; i < 9; i++)
    tooMany.append(
      `images[k${i}]`,
      new File(["x"], "fertilizer.jpg", { type: "image/jpeg" }),
    );
  assert.equal(
    (await h.actions.saveFertilizerMedia(42, values, tooMany)).success,
    false,
  );
  const ordinary = serviceHarness([{ status: true, data: fertilizer }], {
    is_super_user: false,
  });
  assert.equal(
    (
      await ordinary.actions.saveFertilizerMedia(
        42,
        { ...values, verification_status: "verified" },
        new FormData(),
      )
    ).success,
    false,
  );
  assert.equal(
    (await ordinary.actions.updateFertilizerStatus(42, true)).success,
    false,
  );
  assert.equal(
    (await ordinary.actions.updateFertilizerStatus(42, false)).success,
    true,
  );
});

test("mutations authenticate, preserve 422/409 errors, hide 5xx details and never invalidate failures", async () => {
  const anon = serviceHarness([], null);
  await anon.actions.saveFertilizerBasic(null, basic);
  await anon.actions.saveFertilizerNutrients(42, {
    nutrients: [],
    composition_notes: null,
  });
  await anon.actions.finalizeFertilizer(42);
  assert.equal(anon.calls.length, 0);
  const fields = {
    "nutrients.0.content_value": ["Too high"],
    "translations.hi.name": ["Required"],
  };
  const h = serviceHarness([
    new ApiError("Invalid", 422, fields),
    new ApiError("Referenced", 409),
    new ApiError("Private database", 503),
  ]);
  assert.deepEqual(
    clone(
      (
        await h.actions.saveFertilizerNutrients(42, {
          nutrients: [],
          composition_notes: null,
        })
      ).errors,
    ),
    fields,
  );
  assert.match((await h.actions.deleteFertilizer(42)).message, /Referenced/);
  assert.doesNotMatch(
    (await h.actions.finalizeFertilizer(42)).message,
    /Private/,
  );
  assert.equal(h.invalidations.length, 0);
  const flow = Object.assign(Error("REDIRECT"), { controlFlow: true });
  await assert.rejects(
    serviceHarness([flow]).actions.finalizeFertilizer(42),
    /REDIRECT/,
  );
});
test("basic fields use the primary language, approved enums and exact paired mass/volume packaging", async () => {
  const h = stepHarness("Step1BasicDetails.tsx");
  assert.equal(h.values().name, "Urea");
  assert.equal(h.values().reference_pack_quantity, "50.0000");
  assert.equal(h.rules.name.validate("   "), "validation.required");
  assert.equal(h.rules.slug.pattern.value.test("urea-46"), true);
  assert.equal(h.rules.slug.pattern.value.test("Urea_46"), false);
  for (const value of ["0.0001", "9999999999.9999"])
    assert.equal(h.rules.reference_pack_quantity.validate.decimal(value), true);
  for (const value of ["0", "-1", "1e2", "1.00001", "10000000000"])
    assert.notEqual(
      h.rules.reference_pack_quantity.validate.decimal(value),
      true,
    );
  assert.notEqual(
    h.rules.reference_pack_unit_code.validate.dimension("l"),
    true,
  );
  h.fill({ default_unit_code: "l" });
  assert.equal(h.rules.reference_pack_unit_code.validate.dimension("ml"), true);
  h.fill({ reference_pack_quantity: "", reference_pack_unit_code: "kg" });
  assert.notEqual(h.rules.reference_pack_quantity.validate.pair(""), true);
  h.fill({ reference_pack_quantity: "50", reference_pack_unit_code: "" });
  assert.notEqual(h.rules.reference_pack_unit_code.validate.required(""), true);
  await h.submit();
  assert.equal(h.calls[0][0].reference_pack_quantity, "50");
  assert.equal(h.calls[0][0].description, undefined);
  assert.equal(h.calls[0][0].verification_status, undefined);
});
test("duplicate slug and code errors remain inline without losing basic draft values", async () => {
  const h = stepHarness("Step1BasicDetails.tsx", fertilizer, async () => ({
    success: false,
    errors: { slug: ["Taken"], fertilizer_code: ["Taken"] },
  }));
  h.fill({ brand_name: "Keep me" });
  await h.submit();
  assert.deepEqual(
    h.fieldErrors.map((e) => e.name),
    ["slug", "fertilizer_code"],
  );
  assert.equal(h.values().brand_name, "Keep me");
});
test("nutrient DOM IDs match independent SSR renders despite random field-array keys", () => {
  const React = require("react");
  const { renderToString } = require("react-dom/server");
  const reactHookForm = require("react-hook-form");
  const fieldArrayKeys = [];
  const Step = load(root + "Step2NutrientComposition.tsx", {
    ...ui,
    react: React,
    "react-hook-form": {
      ...reactHookForm,
      useFieldArray(options) {
        const result = reactHookForm.useFieldArray(options);
        fieldArrayKeys.push(result.fields.map((field) => field.id));
        return result;
      },
    },
    "@/components/admin/common/ComponentCard": {
      __esModule: true,
      default: ({ children }) => jsx.jsx("section", { children }),
    },
    "@/components/admin/form/input/InputField": {
      __esModule: true,
      default: ({ error, ...props }) => jsx.jsx("input", props),
    },
    "@/components/admin/common/FilterSelect": {
      __esModule: true,
      default: ({ label, id, ...props }) =>
        jsx.jsxs(React.Fragment, {
          children: [
            jsx.jsx("label", { htmlFor: id, children: label }),
            jsx.jsx("select", { id, ...props }),
          ],
        }),
    },
    "@/components/admin/ui/badge/Badge": {
      __esModule: true,
      default: ({ children }) => jsx.jsx("span", { children }),
    },
    "@/components/admin/common/ProductConfirmDialog": {
      __esModule: true,
      default: () => null,
    },
  }).default;
  const render = () =>
    renderToString(
      jsx.jsxs(React.Fragment, {
        children: [0, 1].map((key) =>
          jsx.jsx(
            Step,
            {
              fertilizer,
              nutrientOptions,
              busy: false,
              onDirty() {},
              onSave: async () => ({ success: true }),
            },
            key,
          ),
        ),
      }),
    );
  const server = render();
  const fresh = render();
  assert.notDeepEqual(fieldArrayKeys.slice(0, 2), fieldArrayKeys.slice(2));
  const ids = (html) =>
    Array.from(html.matchAll(/\bid="(nutrient-[^"]+)"/g), (match) => match[1]);
  const serverIds = ids(server);
  assert.equal(serverIds.length, 24);
  assert.equal(new Set(serverIds).size, serverIds.length);
  assert.deepEqual(ids(fresh), serverIds);
  for (const html of [server, fresh]) {
    for (const match of html.matchAll(
      /(?:for|aria-describedby)="(nutrient-[^"]+)"/g,
    )) {
      assert.ok(
        serverIds.includes(match[1]),
        `Unmatched field association: ${match[1]}`,
      );
    }
  }
});

test("nutrient rows preserve explicit zero and four decimals, reject percentages above 100 and duplicate pairs", () => {
  const h = stepHarness("Step2NutrientComposition.tsx");
  assert.equal(h.values().nutrients[1].content_value, "0.0000");
  const value = h.rules["nutrients.0.content_value"].validate;
  assert.equal(value.decimal("99999999.9999"), true);
  assert.equal(value.decimal("0.0000"), true);
  for (const input of ["-1", "1.00001", "100000000", "1e2"])
    assert.notEqual(value.decimal(input), true);
  assert.notEqual(value.percentage("100.0001"), true);
  h.values().nutrients[0].content_unit_code = "g_per_l";
  assert.equal(value.percentage("1000"), true);
  h.values().nutrients.push({ ...h.values().nutrients[0] });
  assert.notEqual(
    h.rules["nutrients.0.nutrient_code"].validate.unique("N"),
    true,
  );
  h.values().nutrients[2].content_unit_code = "percent_wv";
  assert.equal(h.rules["nutrients.0.nutrient_code"].validate.unique("N"), true);
  assert.notEqual(h.rules.nutrients.validate([]), true);
  const organic = stepHarness("Step2NutrientComposition.tsx", {
    ...fertilizer,
    fertilizer_type: "organic",
    nutrients: [],
  });
  assert.equal(organic.rules.nutrients.validate([]), true);
  assert.equal(organic.values().nutrients.length, 0);
});
test("nutrient add/remove uses one field array, confirms populated removals and maps indexed errors", async () => {
  const h = stepHarness(
    "Step2NutrientComposition.tsx",
    fertilizer,
    async () => ({
      success: false,
      errors: {
        "nutrients.0.content_value": ["Too high"],
        nutrients: ["Invalid composition"],
      },
    }),
  );
  const button = () =>
    findAll(
      h.render(),
      (e) =>
        e.type === "button" && e.props.children?.includes?.("composition.add"),
    )[0];
  button().props.onClick();
  assert.equal(h.values().nutrients.length, 3);
  findAll(
    h.render(),
    (e) =>
      e.type === "button" &&
      e.props["aria-label"]?.startsWith("composition.removeRow"),
  )[0].props.onClick();
  assert.equal(h.values().nutrients.length, 3);
  findAll(h.render(), (e) => e.type === "confirm")[0].props.onConfirm();
  assert.equal(h.values().nutrients.length, 2);
  await h.submit();
  assert.equal(h.calls.length, 1);
  assert.deepEqual(
    h.fieldErrors.map((e) => e.name),
    ["nutrients.0.content_value", "nutrients"],
  );
  assert.equal(h.values().composition_notes, "Label values");
});
test("nutrient dropdown lists backend nutrients under unselectable group headings in backend group order", async () => {
  const h = stepHarness("Step2NutrientComposition.tsx");
  const select = findAll(
    h.render(),
    (e) => e.type === "select" && e.props.name === "nutrients.0.nutrient_code",
  )[0];
  const groups = findAll(select, (e) => e.type === "optgroup");
  assert.deepEqual(
    groups.map((group) => group.props.label),
    nutrientOptions.nutrient_groups.map((group) => group.label),
  );
  assert.deepEqual(
    groups.map((group) =>
      findAll(group, (e) => e.type === "option").map((o) => o.props.value),
    ),
    [
      ["N", "P2O5", "K2O"],
      ["S", "Ca", "Mg"],
      ["Zn", "Fe", "Mn", "Cu", "B", "Mo", "Cl", "Ni"],
      ["OC"],
    ],
  );
  // Headings are optgroup labels, never options a user could select.
  const values = findAll(select, (e) => e.type === "option").map(
    (o) => o.props.value,
  );
  assert.equal(values.length, 16);
  for (const group of nutrientOptions.nutrient_groups)
    assert.equal(values.includes(group.value), false);
  const code = h.rules["nutrients.0.nutrient_code"].validate;
  for (const value of ["Mo", "Cl", "Ni"])
    assert.equal(code.supported(value), true);
  assert.notEqual(code.supported("primary"), true);
  // 15 nutrients x 3 content units, as the backend allows.
  assert.equal(h.rules.nutrients.maxLength.value, 45);
  h.values().nutrients[0].nutrient_code = "Mo";
  await h.submit();
  assert.deepEqual(clone(h.calls[0][0].nutrients[0]), {
    nutrient_code: "Mo",
    content_value: "46.0000",
    content_unit_code: "percent_ww",
  });
});
test("composition takes its content units and nutrient labels from the API options", () => {
  const h = stepHarness("Step2NutrientComposition.tsx");
  const options = (name, nutrientOptions) =>
    findAll(
      findAll(
        h.render({ nutrientOptions }),
        (e) => e.type === "select" && e.props.name === name,
      )[0],
      (e) => e.type === "option",
    ).map((o) => [o.props.value, o.props.children]);
  assert.deepEqual(options("nutrients.0.content_unit_code", apiOnlyOptions), [
    ["", "composition.selectUnit"],
    ["g_per_kg", "g/kg"],
    ["percent_ww", "% w/w"],
    ["percent_wv", "% w/v"],
    ["g_per_l", "g/L"],
  ]);
  assert.equal(
    h.rules["nutrients.0.content_unit_code"].validate("g_per_kg"),
    true,
  );
  assert.deepEqual(
    options("nutrients.0.nutrient_code", apiOnlyOptions).find(
      ([value]) => value === "P2O5",
    ),
    ["P2O5", "Phosphate (P₂O₅)"],
  );
  // The preview badge uses the same unit label.
  assert.ok(
    findAll(h.render(), (e) => e.type === "badge")[0].props.children.includes(
      '"unit":"% w/w"',
    ),
  );
});
test("a new nutrient row defaults to percent_ww, or to the first API unit without it", () => {
  for (const [options, expected] of [
    [apiOnlyOptions, "percent_ww"],
    [
      {
        ...apiOnlyOptions,
        content_units: apiOnlyOptions.content_units.filter(
          (unit) => unit.value !== "percent_ww",
        ),
      },
      "g_per_kg",
    ],
  ]) {
    const h = stepHarness("Step2NutrientComposition.tsx");
    findAll(
      h.render({ nutrientOptions: options }),
      (e) =>
        e.type === "button" && e.props.children?.includes?.("composition.add"),
    )[0].props.onClick();
    assert.equal(h.values().nutrients.at(-1).content_unit_code, expected);
  }
});
test("a saved row with an unlisted nutrient or unit keeps showing its code but cannot be saved", () => {
  const h = stepHarness("Step2NutrientComposition.tsx", {
    ...fertilizer,
    nutrients: [
      { ...nutrients[0], nutrient_code: "Si", content_unit_code: "old_unit" },
    ],
  });
  for (const [field, code] of [
    ["nutrient_code", "Si"],
    ["content_unit_code", "old_unit"],
  ]) {
    const select = findAll(
      h.render(),
      (e) => e.type === "select" && e.props.name === `nutrients.0.${field}`,
    )[0];
    const unlisted = findAll(
      select,
      (e) => e.type === "option" && e.props.value === code,
    );
    assert.equal(unlisted.length, 1);
    assert.equal(unlisted[0].props.children, code);
  }
  assert.ok(
    findAll(h.render(), (e) => e.type === "badge")[0].props.children.includes(
      '"unit":"old_unit"',
    ),
  );
  assert.equal(
    h.rules["nutrients.0.nutrient_code"].validate.supported("Si"),
    "validation.selection",
  );
  assert.equal(
    h.rules["nutrients.0.content_unit_code"].validate("old_unit"),
    "validation.selection",
  );
});
test("shared translation step handles configured RTL languages, usage fields, legacy preservation and server errors", async () => {
  const file =
    "src/app/[locale]/(admin)/admin/(pages)/fertilizers/_components/Step3Translations.tsx";
  const record = {
    ...fertilizer,
    translations: {
      ...fertilizer.translations,
      ar: {
        name: "Arabic name",
        description: null,
        usage_instructions: "RTL usage",
      },
      old: {
        name: "Legacy",
        description: "Preserve",
        usage_instructions: null,
      },
    },
  };
  const h = stepHarness(file, record, async () => ({
    success: false,
    errors: { "translations.ar.usage_instructions": ["Fix usage"] },
  }));
  assert.equal(h.values().translations.ar.usage_instructions, "RTL usage");
  const arabic = findAll(
    h.render(),
    (e) => e.type === "input" && e.props.lang === "ar",
  )[0];
  assert.equal(arabic.props.dir, "rtl");
  const old = findAll(
    h.render(),
    (e) => e.type === "input" && e.props.lang === "old",
  )[0];
  assert.equal(old.props.readOnly, true);
  await h.submit();
  assert.equal(h.calls[0][0].ar.usage_instructions, "RTL usage");
  assert.equal(h.calls[0][0].ar.planting_instructions, undefined);
  assert.equal(h.calls[0][0].old, undefined);
  assert.equal(h.fieldErrors[0].name, "translations.ar.usage_instructions");
});
test("fertilizer media keeps optional source and complete ordered gallery drafts until Save", async () => {
  const h = stepHarness(
    "src/app/[locale]/(admin)/admin/(pages)/fertilizers/_components/Step4MediaSource.tsx",
    { ...fertilizer, verification_status: "verified" },
  );
  const gallery = () =>
    findAll(h.render(), (node) => node.type === "Gallery")[0];
  const file = new File(["png"], "new.png", { type: "image/png" });
  gallery().props.onChange([
    { token: "new:x", file, preview: "blob:x" },
    ...h.values().gallery,
  ]);
  assert.equal(h.calls.length, 0);
  await h.submit();
  assert.equal(h.calls[0][0].source_id, null);
  assert.equal(h.calls[0][0].image_order[0], "new:x");
  assert.deepEqual(clone(h.calls[0][0].retain_image_ids), [11, 12]);
  assert.equal([...h.calls[0][1].keys()].length, 1);
  gallery().props.onChange(
    h
      .values()
      .gallery.filter((item) => !("image" in item && item.image.id === 11)),
  );
  assert.equal(h.calls.length, 1);
  await h.submit();
  assert.deepEqual(clone(h.calls[1][0].remove_image_ids), [11]);
});

test("knowledge source is optional, lists every source whatever the status and clears to null", async () => {
  const choices = { source: { options: [], pagination: {} } };
  const h = stepHarness(
    "src/app/[locale]/(admin)/admin/(pages)/fertilizers/_components/Step4MediaSource.tsx",
    {
      ...fertilizer,
      source_id: 5,
      verification_status: "verified",
      requested_is_active: true,
    },
  );
  const field = findAll(
    h.render({ choices }),
    (e) => e.type === "controller" && e.props.name === "source_id",
  )[0];
  assert.equal(field.props.rules, undefined);
  assert.equal(h.values().source_id, "5");
  const relation = field.props.render({
    field: {
      value: h.values().source_id,
      onChange: (value) => h.fill({ source_id: value }),
    },
  });
  assert.equal(relation.props.required, undefined);
  assert.equal(relation.props.eligible, undefined);
  assert.equal(relation.props.initialPage, choices.source);
  relation.props.onChange("");
  await h.submit();
  assert.equal(h.calls[0][0].source_id, null);
  assert.equal(h.calls[0][0].verification_status, "verified");
  assert.equal(h.calls[0][0].is_active, true);
  assert.equal(h.fieldErrors.length, 0);
});
test("review shows a neutral placeholder for a missing source without blocking finalization", () => {
  const Review = load(root + "Step5ReviewSave.tsx", ui).default,
    calls = [];
  const tree = Review({
    fertilizer: {
      ...fertilizer,
      completed_step: 4,
      ready_to_finalize: true,
      readiness_errors: {},
    },
    nutrientOptions,
    busy: false,
    canReview: true,
    viewOnly: false,
    errors: {},
    onEdit() {},
    onSave: async () => {
      calls.push(42);
      return { success: true };
    },
  });
  const source = findAll(
    tree,
    (e) =>
      e.type === "div" &&
      findAll(e, (d) => d.type === "dt")[0]?.props.children ===
        "fields.source_id",
  ).at(-1);
  assert.equal(
    findAll(source, (e) => e.type === "dd")[0].props.children,
    "notSpecified",
  );
  tree.props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls, [42]);
});
test("both products use one stepper with four/five steps, completed checks and locked upcoming steps", () => {
  const Stepper = load("src/components/admin/common/ProductWizardSteps.tsx", {
    "@/icons": ui["@/icons"],
  }).default;
  for (const steps of [
    [1, 2, 3, 4],
    [1, 2, 3, 4, 5],
  ]) {
    const chosen = [];
    const tree = Stepper({
      steps,
      step: 2,
      completedStep: 1,
      maximumStep: 2,
      hasRecord: true,
      busy: false,
      label: "Setup",
      stepLabel: (n) => "Step " + n,
      onSelect: (n) => chosen.push(n),
    });
    const buttons = findAll(tree, (e) => e.type === "button");
    assert.equal(buttons.length, steps.length);
    assert.equal(buttons[0].props.disabled, false);
    assert.equal(buttons[1].props["aria-current"], "step");
    assert.equal(buttons[2].props.disabled, true);
    buttons[0].props.onClick();
    assert.deepEqual(chosen, [1]);
  }
});
function wizardHarness(record, step, responses, throwNavigation = false) {
  const state = hooks(),
    calls = [],
    routes = [],
    successes = [];
  const action =
    (operation) =>
    async (...args) => {
      calls.push({ operation, args });
      const response = responses.shift();
      if (response instanceof Error) throw response;
      return response;
    };
  const Wizard = load(
    root + "FertilizerForm.tsx",
    {
      ...ui,
      react: state.react,
      "@/i18n/navigation": {
        useRouter: () => ({
          push: (href) => {
            routes.push({ method: "push", href });
            if (throwNavigation) throw new Error("Navigation failed");
          },
          replace: (href) => {
            routes.push({ method: "replace", href });
            if (throwNavigation) throw new Error("Navigation failed");
          },
        }),
      },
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
      "react-hot-toast": {
        success: (message) => successes.push(message),
        error() {},
      },
      "@/actions/admin/fertilizers": {
        saveFertilizerBasic: action("basic"),
        saveFertilizerNutrients: action("nutrients"),
        saveFertilizerTranslations: action("translations"),
        saveFertilizerMedia: action("media"),
        finalizeFertilizer: action("finalize"),
      },
      "./Step1BasicDetails": { __esModule: true, default: "basic" },
      "@/components/admin/common/ProductWizardSteps": {
        __esModule: true,
        default: "stepper",
      },
      "./Step2NutrientComposition": { __esModule: true, default: "nutrients" },
      "./Step3Translations": { __esModule: true, default: "translations" },
      "./Step4MediaSource": { __esModule: true, default: "media" },
      "./Step5ReviewSave": { __esModule: true, default: "review" },
      "@/components/admin/common/ProductConfirmDialog": {
        __esModule: true,
        default: "confirm",
      },
    },
    { window: { addEventListener() {}, removeEventListener() {} } },
  ).default;
  return {
    calls,
    routes,
    successes,
    render(extra = {}) {
      state.reset();
      return Wizard({
        initialFertilizer: record,
        nutrientOptions,
        step,
        choices: {},
        selections: {},
        canReview: true,
        viewOnly: false,
        ...extra,
      });
    },
  };
}

test("five-step wizard saves each step before navigating, retains new ID on navigation failure and prevents duplicate creates", async () => {
  const h = wizardHarness(
    null,
    1,
    [
      { success: true, data: fertilizer },
      { success: false, message: "Retry" },
    ],
    true,
  );
  let form = findAll(h.render(), (e) => e.type === "basic")[0];
  const first = form.props.onSave(basic),
    duplicate = await form.props.onSave(basic);
  assert.equal(duplicate.success, false);
  await first;
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].args[0], null);
  assert.equal(h.routes[0].href, "/admin/fertilizers/42/step/2");
  form = findAll(h.render(), (e) => e.type === "basic")[0];
  await form.props.onSave(basic);
  assert.equal(h.calls[1].args[0], 42);
  for (const [step, type, operation] of [
    [2, "nutrients", "nutrients"],
    [3, "translations", "translations"],
    [4, "media", "media"],
  ]) {
    const flow = wizardHarness({ ...fertilizer, completed_step: 4 }, step, [
      { success: false, message: "Keep values" },
      { success: true, data: { ...fertilizer, completed_step: step } },
    ]);
    let node = findAll(flow.render(), (e) => e.type === type)[0];
    await node.props.onSave({}, new FormData());
    assert.equal(flow.routes.length, 0);
    node = findAll(flow.render(), (e) => e.type === type)[0];
    await node.props.onSave({}, new FormData());
    assert.equal(flow.calls[1].operation, operation);
    assert.equal(flow.calls[1].args[0], 42);
    assert.equal(
      flow.routes[0].href,
      "/admin/fertilizers/42/step/" + (step + 1),
    );
  }
});
test("wizard confirms unsaved cancellation and finalizes only the saved record", async () => {
  const h = wizardHarness(fertilizer, 3, []);
  findAll(h.render(), (e) => e.type === "translations")[0].props.onDirty(true);
  findAll(
    h.render(),
    (e) => e.type === "button" && e.props.children === "cancel",
  )[0].props.onClick();
  assert.equal(h.routes.length, 0);
  findAll(h.render(), (e) => e.type === "confirm")[0].props.onConfirm();
  assert.equal(h.routes[0].href, "/admin/fertilizers");
  assert.equal(h.calls.length, 0);
  const final = wizardHarness(
    { ...fertilizer, completed_step: 4, ready_to_finalize: true },
    5,
    [
      {
        success: true,
        data: { ...fertilizer, setup_status: "completed", completed_step: 5 },
      },
    ],
  );
  await findAll(final.render(), (e) => e.type === "review")[0].props.onSave();
  assert.deepEqual(final.calls, [{ operation: "finalize", args: [42] }]);
  assert.equal(final.routes[0].href, "/admin/fertilizers");
});
test("review uses saved counts and readiness, supports all four edit targets and points errors to affected steps", () => {
  const Review = load(root + "Step5ReviewSave.tsx", ui).default,
    edits = [],
    calls = [];
  const render = (extra = {}) =>
    Review({
      fertilizer: {
        ...fertilizer,
        completed_step: 4,
        ready_to_finalize: true,
        readiness_errors: {},
      },
      nutrientOptions,
      busy: false,
      canReview: true,
      viewOnly: false,
      errors: {},
      onEdit: (n) => edits.push(n),
      onSave: async () => {
        calls.push(42);
        return { success: true };
      },
      ...extra,
    });
  const tree = render();
  assert.ok(JSON.stringify(tree).includes("review.nutrientCount"));
  assert.ok(JSON.stringify(tree).includes("0.0000"));
  const cards = findAll(tree, (e) => e.type === "card");
  for (const card of cards)
    findAll(card.props.title, (e) => e.type === "button")[0].props.onClick();
  assert.deepEqual(edits, [1, 2, 3, 4]);
  tree.props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls, [42]);
  render({
    fertilizer: { ...fertilizer, ready_to_finalize: false },
  }).props.onSubmit({ preventDefault() {} });
  assert.equal(calls.length, 1);
  const invalid = render({
    errors: {
      "nutrients.0.content_value": ["Invalid"],
      "translations.hi.name": ["Required"],
      source_id: ["Source"],
    },
  });
  const fixes = findAll(
    invalid,
    (e) =>
      e.type === "button" && e.props.children?.startsWith?.("review.fixStep"),
  );
  fixes.forEach((b) => b.props.onClick());
  assert.deepEqual(edits.slice(4), [2, 3, 4]);
});
test("review and view page show API nutrient and unit labels, or the code when it is not listed", () => {
  const Review = load(root + "Step5ReviewSave.tsx", ui).default;
  const record = {
    ...fertilizer,
    nutrients: [
      { ...nutrients[0], nutrient_code: "P2O5" },
      {
        ...nutrients[1],
        nutrient_code: "Si",
        content_unit_code: "old_unit",
      },
    ],
  };
  for (const [step, viewOnly] of [
    [5, false],
    [4, true],
  ]) {
    // The wizard hands its options to the review, also in view-only mode.
    const review = findAll(
      wizardHarness(record, step, []).render({
        nutrientOptions: apiOnlyOptions,
        viewOnly,
      }),
      (e) => e.type === "review",
    )[0];
    assert.equal(review.props.viewOnly, viewOnly);
    const texts = findAll(Review(review.props), (e) => e.type === "p").map(
      (e) => e.props.children,
    );
    assert.ok(texts.includes("Phosphate (P₂O₅)"));
    assert.ok(texts.includes("Si"));
    const values = texts.filter((text) =>
      String(text).startsWith("composition.valueLabel"),
    );
    assert.ok(values[0].includes('"unit":"% w/w"'));
    assert.ok(values[1].includes('"unit":"old_unit"'));
  }
});
test("editor loads one saved product, nutrient options only for composition, review and view, unrestricted sources only for media, and enforces saved progress", async () => {
  const calls = [];
  let record = { ...fertilizer, completed_step: 4 };
  let optionsResponse = { status: true, data: nutrientOptions };
  const flow = Object.assign(Error("REDIRECT"), { controlFlow: true });
  const Editor = load(root + "FertilizerEditor.tsx", {
    "next-intl/server": {
      getTranslations: async () => (key) => key,
      getLocale: async () => "hi",
    },
    "next/navigation": {
      notFound() {
        throw Object.assign(Error("NOT_FOUND"), { controlFlow: true });
      },
    },
    "@/i18n/navigation": {
      redirect(value) {
        calls.push(["redirect", value]);
        throw flow;
      },
    },
    "@/lib/auth/dal": { requireAdmin: async () => ({ is_super_user: true }) },
    "@/lib/apis/admin/fertilizers": {
      fertilizersAPI: {
        show: async (id) => {
          calls.push(["show", id]);
          return { status: true, data: record };
        },
        review: async (id) => {
          calls.push(["review", id]);
          return { status: true, data: record };
        },
        nutrientOptions: async () => {
          calls.push(["nutrientOptions"]);
          return optionsResponse;
        },
      },
    },
    "@/lib/apis/admin/cropStageTimelines": {
      getTimelineOptions: async (kind, cropId, eligible) => {
        calls.push(["options", kind, eligible]);
        return {};
      },
      getTimelineSelections: async () => ({}),
    },
    "@/lib/api/ApiError": { ApiError },
    "@/lib/api/handleActionError": {
      handleActionError: async (error) => {
        if (error.controlFlow) throw error;
        return { message: "Failed" };
      },
    },
    "./FertilizerForm": { __esModule: true, default: "wizard" },
    "./FertilizerHeader": { __esModule: true, default: "header" },
  }).default;
  const review = await Editor({ id: "42", step: "5" });
  assert.deepEqual(calls, [["review", 42], ["nutrientOptions"]]);
  assert.deepEqual(
    clone(findAll(review, (e) => e.type === "wizard")[0].props.nutrientOptions),
    nutrientOptions,
  );
  calls.length = 0;
  const view = await Editor({ id: "42", step: "4", viewOnly: true });
  assert.deepEqual(calls, [["show", 42], ["nutrientOptions"]]);
  assert.deepEqual(
    clone(findAll(view, (e) => e.type === "wizard")[0].props.nutrientOptions),
    nutrientOptions,
  );
  calls.length = 0;
  await Editor({ id: "42", step: "4" });
  assert.deepEqual(calls, [
    ["show", 42],
    ["options", "source", false],
  ]);
  calls.length = 0;
  // A verified product still lists every source.
  record = {
    ...fertilizer,
    completed_step: 4,
    verification_status: "verified",
  };
  await Editor({ id: "42", step: "4" });
  assert.deepEqual(calls.at(-1), ["options", "source", false]);
  calls.length = 0;
  const editor = await Editor({ id: "42", step: "2" });
  assert.deepEqual(calls, [["show", 42], ["nutrientOptions"]]);
  const wizard = findAll(editor, (e) => e.type === "wizard")[0];
  assert.deepEqual(clone(wizard.props.nutrientOptions), nutrientOptions);
  calls.length = 0;
  await Editor({ id: "42", step: "3" });
  assert.deepEqual(calls, [["show", 42]]);
  // An options response without its groups or units is a load failure, not an empty dropdown.
  for (const data of [
    { nutrient_codes: [] },
    { ...nutrientOptions, content_units: undefined },
  ]) {
    optionsResponse = { status: true, data };
    const failed = await Editor({ id: "42", step: "2" });
    assert.equal(failed.props.role, "alert");
  }
  calls.length = 0;
  record = { ...fertilizer, completed_step: 1 };
  await assert.rejects(Editor({ id: "42", step: "5" }), /REDIRECT/);
  assert.ok(calls.find((c) => c[0] === "redirect")[1].href.endsWith("/step/2"));
  await assert.rejects(Editor({ id: "bad" }), /NOT_FOUND/);
});
test("filters apply/reset all five values, preserve inactive zero and unrelated URL parameters", () => {
  const state = hooks(),
    routes = [];
  let values;
  const Filters = load(root + "FertilizersFilters.tsx", {
    ...ui,
    react: state.react,
    "react-hook-form": {
      useForm: (options) => {
        values ??= options.defaultValues;
        return {
          register: (name) => ({ name }),
          handleSubmit: (fn) => () => fn(values),
          reset: (next) => {
            values = next;
          },
        };
      },
    },
    "next/navigation": {
      useSearchParams: () => new URLSearchParams("page=9&extra=keep"),
    },
    "@/i18n/navigation": {
      useRouter: () => ({ push: (href) => routes.push(href) }),
    },
  }).default;
  const render = () => {
    state.reset();
    return Filters({
      initialFilters: {
        keyword: " urea ",
        fertilizer_type: "straight",
        form: "granular",
        verification_status: "pending",
        is_active: "0",
      },
    });
  };
  findAll(render(), (e) => e.type === "form")[0].props.onSubmit();
  const query = new URLSearchParams(routes[0].split("?")[1]);
  assert.equal(query.get("is_active"), "0");
  assert.equal(query.get("fertilizer_type"), "straight");
  assert.equal(query.get("form"), "granular");
  assert.equal(query.get("page"), null);
  assert.equal(query.get("keyword"), "urea");
  findAll(
    render(),
    (e) => e.type === "button" && e.props.type === "button",
  )[0].props.onClick();
  assert.equal(routes[1], "/admin/fertilizers?extra=keep");
});
test("listing has ten columns, backend names, primary thumbnails, nutrient units and draft state", () => {
  const List = load(root + "FertilizersList.tsx", {
    ...ui,
    "@/components/admin/common/UrlPagination": {
      __esModule: true,
      default: "pagination",
    },
    "@/components/admin/ui/table": {
      Table: "table",
      TableHeader: "thead",
      TableBody: "tbody",
      TableRow: "tr",
      TableCell: "td",
    },
    "./FertilizerRowActions": { __esModule: true, default: "actions" },
  }).default;
  const tree = List({
    result: {
      data: [
        fertilizer,
        {
          ...fertilizer,
          id: 43,
          grade: null,
          nutrients: [],
          primary_image: null,
          setup_status: "completed",
          is_active: true,
        },
      ],
      pagination,
    },
    contentUnits: nutrientOptions.content_units,
    filtered: false,
    canReview: false,
  });
  const rows = findAll(
    findAll(tree, (e) => e.type === "tbody")[0],
    (e) => e.type === "tr",
  );
  assert.equal(rows[0].props.children.length, 10);
  assert.ok(JSON.stringify(tree).includes("यूरिया"));
  const nutrientBadge = (element) =>
    findAll(
      element,
      (e) =>
        e.type === "badge" &&
        String(e.props.children).startsWith("composition.valueLabel"),
    )[0].props.children;
  assert.ok(nutrientBadge(tree).includes('"unit":"% w/w"'));
  assert.ok(JSON.stringify(tree).includes("setup.draft"));
  assert.ok(JSON.stringify(tree).includes("active"));
  assert.equal(
    findAll(tree, (e) => e.type === "image")[0].props.src,
    "/image-11.jpg",
  );
  assert.ok(
    JSON.stringify(
      List({
        result: { data: [], pagination },
        contentUnits: [],
        filtered: true,
        canReview: false,
      }),
    ).includes("emptyFiltered"),
  );
});
test("list page loads its unit labels beside the list and shows unit codes when only the options fail", async () => {
  const flow = Object.assign(Error("REDIRECT"), { controlFlow: true });
  const list = { status: true, data: [fertilizer], pagination };
  const List = load(root + "FertilizersList.tsx", {
    ...ui,
    "@/components/admin/common/UrlPagination": "pagination",
    "@/components/admin/ui/table": {
      Table: "table",
      TableHeader: "thead",
      TableBody: "tbody",
      TableRow: "tr",
      TableCell: "td",
    },
    "./FertilizerRowActions": "actions",
  }).default;
  const rethrow = (error) => {
    if (error.controlFlow) throw error;
  };
  async function page(options, listResponse = async () => list) {
    const started = [];
    const Content = load(root + "FertilizersContent.tsx", {
      "next-intl/server": {
        getTranslations: async () => (key) => key,
        getLocale: async () => "en",
      },
      "next/navigation": { unstable_rethrow: rethrow },
      "@/i18n/navigation": { redirect() {} },
      "@/lib/auth/dal": { requireAdmin: async () => ({ is_super_user: true }) },
      "@/lib/apis/admin/fertilizers": {
        fertilizersAPI: {
          list: async () => {
            started.push("list");
            // The options request has started before the list answers.
            await new Promise((resolve) => setImmediate(resolve));
            assert.deepEqual(started, ["list", "options"]);
            return listResponse();
          },
          nutrientOptions: async () => {
            started.push("options");
            return options();
          },
        },
      },
      "@/lib/api/ApiError": { ApiError },
      "@/lib/api/handleActionError": {
        handleActionError: async (error) => {
          rethrow(error);
          return { message: "Failed" };
        },
      },
      "@/types/admin/fertilizer": domain,
      "./FertilizersFilters": { __esModule: true, default: "filters" },
      "./FertilizersList": { __esModule: true, default: "list" },
    }).default;
    return Content({ searchParams: Promise.resolve({}) });
  }
  const badge = (tree) =>
    findAll(
      List(findAll(tree, (e) => e.type === "list")[0].props),
      (e) =>
        e.type === "badge" &&
        String(e.props.children).startsWith("composition.valueLabel"),
    )[0].props.children;
  const loaded = await page(async () => ({
    status: true,
    data: nutrientOptions,
  }));
  assert.ok(badge(loaded).includes('"unit":"% w/w"'));
  for (const options of [
    async () => {
      throw new ApiError("Unavailable", 503);
    },
    async () => ({ status: true, data: { nutrient_codes: [] } }),
  ]) {
    const tree = await page(options);
    assert.equal(findAll(tree, (e) => e.props?.role === "alert").length, 0);
    assert.ok(badge(tree).includes('"unit":"percent_ww"'));
  }
  // A failed list is still the list's load error, and Next.js control flow is not swallowed.
  const failed = await page(
    async () => ({ status: true, data: nutrientOptions }),
    async () => {
      throw new ApiError("Unavailable", 503);
    },
  );
  assert.equal(findAll(failed, (e) => e.props?.role === "alert").length, 1);
  await assert.rejects(
    page(async () => {
      throw flow;
    }),
    /REDIRECT/,
  );
});
test("English/Hindi fertilizer messages compile, match interpolations and cover all approved options", () => {
  const en = JSON.parse(
      fs.readFileSync("src/messages/en.json", "utf8"),
    ).fertilizers,
    hi = JSON.parse(
      fs.readFileSync("src/messages/hi.json", "utf8"),
    ).fertilizers;
  const { IntlMessageFormat } = require("intl-messageformat");
  function flatten(object, prefix = "") {
    return Object.entries(object).flatMap(([key, value]) =>
      typeof value === "object"
        ? flatten(value, prefix + key + ".")
        : [[prefix + key, value]],
    );
  }
  const translated = new Map(flatten(hi));
  for (const [key, value] of flatten(en)) {
    assert.equal(typeof translated.get(key), "string", key);
    assert.deepEqual(
      translated
        .get(key)
        .match(/\{\w+\}/g)
        ?.sort(),
      value.match(/\{\w+\}/g)?.sort(),
      key,
    );
    new IntlMessageFormat(value, "en");
    new IntlMessageFormat(translated.get(key), "hi");
    assert.doesNotMatch(translated.get(key), /\?\?|\uFFFD/);
  }
  for (const key of domain.fertilizerTypes)
    assert.ok(en.types[key] && hi.types[key]);
  // Nutrient and content unit labels come from the API, so no local copy remains.
  for (const messages of [en, hi]) {
    assert.equal(messages.nutrients, undefined);
    assert.equal(messages.contentUnits, undefined);
  }
  assert.equal(en.notSpecified, "Not specified");
  assert.equal(hi.notSpecified, "निर्दिष्ट नहीं");
  assert.doesNotMatch(en.media.sourceHelp, /verified|active/i);
  assert.match(hi.title, /[\u0900-\u097f]/);
});
