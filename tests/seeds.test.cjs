const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const root = "src/app/[locale]/(admin)/admin/(pages)/seeds/_components/";
const languages = [
  { id: "en", name: "English", dir: "ltr" },
  { id: "hi", name: "Hindi", dir: "ltr" },
  { id: "ar", name: "Arabic", dir: "rtl" },
];
function load(file, deps = {}, globals = {}) {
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
      FormData,
      File,
      URLSearchParams,
      ...globals,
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
const input = {
  crop_id: 3,
  crop_variety_id: null,
  producer_name: null,
  brand_name: null,
  material_type: "seed",
  treatment_status: null,
  default_unit_code: "kg",
  thousand_unit_weight_g: 40,
  germination_reference_pct: null,
  sort_order: 10,
  is_active: true,
  translations: {
    en: { name: "Seed A", description: null },
    ar: { name: "Arabic seed", description: "Arabic description" },
  },
  retain_image_ids: [11],
  remove_image_ids: [12],
  image_order: ["id:11"],
};
const { ApiError } = load("src/lib/api/ApiError.ts");
function harness(
  response = { status: true, data: { id: 42, images: [] }, message: "Saved" },
  authenticated = true,
) {
  const calls = [],
    invalidations = [];
  const api = load("src/lib/apis/admin/seeds.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (path, options) => {
        calls.push({ path, options });
        if (response instanceof ApiError) throw response;
        return response;
      },
    },
  }).seedsAPI;
  const actions = load("src/actions/admin/seeds.ts", {
    "next/cache": { revalidatePath: (path) => invalidations.push(path) },
    "next-intl/server": { getTranslations: async () => (key) => key },
    "@/lib/auth/dal": {
      requireAdmin: async () => {
        if (!authenticated) throw Error("Unauthenticated");
        return { is_super_user: false };
      },
    },
    "@/lib/api/handleActionError": {
      handleActionError: async (error) => ({
        success: false,
        message: error.message,
      }),
    },
    "@/lib/api/ApiError": { ApiError },
    "@/lib/apis/admin/seeds": { seedsAPI: api },
    "@/i18n/languages": { languages },
  });
  return { api, actions, calls, invalidations };
}
function nodes(tree) {
  if (!tree || typeof tree !== "object") return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return [tree, ...nodes(tree.props?.children)];
}
test("seed client uses plain CRUD, registry and multipart update without retired wizard routes", async () => {
  const h = harness();
  await h.api.list({ is_active: 0 });
  await h.api.options();
  await h.api.show(42);
  await h.api.create(new FormData());
  const data = new FormData();
  await h.api.update(42, data);
  await h.api.updateStatus(42, true);
  await h.api.delete(42);
  assert.deepEqual(
    h.calls.map((call) => call.path),
    [
      "/admin/seeds",
      "/admin/seeds/options",
      "/admin/seeds/42",
      "/admin/seeds",
      "/admin/seeds/42",
      "/admin/seeds/42/status",
      "/admin/seeds/42",
    ],
  );
  assert.equal(data.get("_method"), "PATCH");
  assert.equal(h.calls[4].options.method, "POST");
  assert.equal(h.calls[6].options.method, "DELETE");
});
test("one authenticated seed save sends writable fields, all configured locales and a complete ordered image plan", async () => {
  const h = harness();
  const files = new FormData();
  files.append(
    "images[newfile]",
    new File(["png"], "front.png", { type: "image/png" }),
  );
  const result = await h.actions.saveSeed(
    42,
    {
      ...input,
      owner_id: 999,
      translations: { ...input.translations, zz: { name: "Excluded" } },
      image_order: ["new:newfile", "id:11"],
    },
    files,
  );
  assert.equal(result.success, true);
  const data = h.calls[0].options.data;
  assert.equal(data.get("owner_id"), null);
  assert.equal(data.get("translations[zz][name]"), null);
  assert.equal(data.get("translations[ar][name]"), "Arabic seed");
  assert.equal(data.get("translations[en][description]"), "");
  assert.equal(data.get("thousand_unit_weight_g"), "40");
  assert.equal(data.get("is_active"), "1");
  assert.deepEqual(data.getAll("image_order[]"), ["new:newfile", "id:11"]);
  assert.deepEqual(data.getAll("remove_image_ids[]"), ["12"]);
  assert.equal(data.get("slug"), null);
  assert.equal(data.get("alt_texts[id:11]"), null);
  assert.ok(data.get("images[newfile]") instanceof File);
  assert.equal(h.invalidations.length, 3);
});
test("failed saves preserve validation errors and never invalidate; invalid files and unauthenticated calls never reach the API", async () => {
  const h = harness({ status: false, message: "Failed" });
  assert.equal(
    (await h.actions.saveSeed(null, input, new FormData())).success,
    false,
  );
  assert.equal(h.invalidations.length, 0);
  const bad = harness();
  const files = new FormData();
  files.append(
    "images[x]",
    new File(["bad"], "bad.svg", { type: "image/svg+xml" }),
  );
  assert.equal((await bad.actions.saveSeed(null, input, files)).success, false);
  assert.equal(bad.calls.length, 0);
  const guest = harness(undefined, false);
  assert.equal(
    (await guest.actions.saveSeed(null, input, new FormData())).success,
    false,
  );
  assert.equal(guest.calls.length, 0);
});
test("ordinary admins use backend publication authorization and deletion still requires a valid ID", async () => {
  const h = harness();
  assert.equal((await h.actions.updateSeedStatus(42, true)).success, true);
  assert.equal(h.calls[0].options.data.is_active, true);
  assert.equal((await h.actions.deleteSeed(-1)).success, false);
  assert.equal(h.calls.length, 1);
});
function formHarness(seed = null) {
  let cursor = 0,
    values,
    errors = {};
  const slots = [],
    rules = {},
    routes = [],
    saved = [],
    fieldErrors = [];
  const get = (name) =>
    name.split(".").reduce((obj, key) => obj?.[key], values);
  const set = (name, value) => {
    const parts = name.split(".");
    let target = values;
    for (const key of parts.slice(0, -1)) target = target[key] ??= {};
    target[parts.at(-1)] = value;
  };
  const form = {
    register: (name, rule) => {
      rules[name] = rule;
      return { name };
    },
    control: {},
    handleSubmit: (fn) => () => fn(values),
    setValue: set,
    setError: (name, error) => {
      fieldErrors.push([name, error]);
      setErrorObject(name, error);
    },
    clearErrors: () => {},
    reset: (next) => {
      values = next;
    },
    formState: { errors, isDirty: false, isSubmitting: false },
  };
  function setErrorObject(name, error) {
    const parts = name.split(".");
    let object = errors;
    for (const key of parts.slice(0, -1)) object = object[key] ??= {};
    object[parts.at(-1)] = error;
  }
  const react = {
    useState: (initial) => {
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
    useRef: (initial) => (slots[cursor++] ??= { current: initial }),
    useEffect: () => {},
  };
  const options = {
    default_locale: "en",
    material_types: [
      {
        value: "seed",
        label: "Seed",
        quantity_basis: "weight",
        default_unit_code: "kg",
        unit_codes: ["g", "kg", "quintal"],
        viability_label: "Germination %",
        establishment_types: ["direct_sowing"],
      },
      {
        value: "seedling",
        label: "Seedling",
        quantity_basis: "count",
        default_unit_code: "count",
        unit_codes: ["count"],
        viability_label: "Survival %",
        establishment_types: ["transplanting"],
      },
      {
        value: "spawn",
        label: "Spawn",
        quantity_basis: "count",
        default_unit_code: "count",
        unit_codes: ["count"],
        viability_label: null,
        establishment_types: ["other"],
      },
    ],
    quantity_units: [
      { value: "kg", label: "Kilogram" },
      { value: "g", label: "Gram" },
      { value: "quintal", label: "Quintal" },
      { value: "count", label: "Number" },
    ],
    treatment_statuses: [],
  };
  const t = (key, params) =>
    params ? key + ":" + JSON.stringify(params) : key;
  const Form = load(root + "SeedForm.tsx", {
    react,
    "react-hook-form": {
      useForm: (options) => {
        values ??= options.defaultValues;
        return form;
      },
      useWatch: ({ name }) => get(name),
      Controller: "Controller",
    },
    "next-intl": { useTranslations: () => t },
    "react-hot-toast": { success() {}, error() {} },
    "@/i18n/navigation": {
      Link: "Link",
      useRouter: () => ({ push: (path) => routes.push(path) }),
    },
    "@/i18n/languages": {
      languages,
      getLanguage: (id) => languages.find((language) => language.id === id),
    },
    "@/components/admin/common/ComponentCard": "Card",
    "@/components/admin/common/ProductImageGallery": "Gallery",
    "@/components/admin/common/ProductConfirmDialog": "Confirm",
    "@/components/admin/form/input/InputField": "Input",
    "@/components/admin/form/Label": "Label",
    "@/components/admin/form/switch/Switch": "Switch",
    "@/app/[locale]/(admin)/admin/(pages)/crop-stage-timelines/_components/TimelineRelationSelect":
      "Relation",
    "@/actions/admin/seeds": {
      saveSeed: async (...args) => {
        saved.push(args);
        return {
          success: false,
          message: "Validation",
          errors: {
            "translations.ar.name": ["Fix Arabic"],
            images: ["Fix image"],
          },
        };
      },
    },
  });
  const render = () => {
    cursor = 0;
    return Form.default({
      initialSeed: seed,
      options,
      choices: {},
      selections: {},
    });
  };
  return { render, get, set, rules, fieldErrors, saved, routes };
}
test("the seed form follows the language catalog, validates limits and clears incompatible material properties", () => {
  const h = formHarness();
  let tree = h.render();
  const arabic = nodes(tree).find((node) => node.props?.id === "seed-ar-name");
  assert.equal(arabic.props.dir, "rtl");
  assert.equal(arabic.props.lang, "ar");
  assert.ok(h.rules["translations.ar.name"]);
  assert.equal(
    h.rules["translations.en.name"].validate(""),
    'validation.name:{"language":"English"}',
  );
  assert.equal(
    h.rules.thousand_unit_weight_g
      .validate("0")
      .startsWith("form.positiveDecimal"),
    true,
  );
  assert.equal(h.rules.thousand_unit_weight_g.validate("40.123"), true);
  h.set("thousand_unit_weight_g", "40");
  const controller = nodes(tree).find(
    (node) => node.props?.name === "material_type",
  );
  const select = controller.props.render({
    field: {
      value: "seed",
      onChange: (value) => h.set("material_type", value),
    },
  });
  select.props.onChange({ target: { value: "spawn" } });
  tree = h.render();
  assert.equal(h.get("thousand_unit_weight_g"), "");
  assert.equal(h.get("default_unit_code"), "count");
  assert.equal(
    nodes(tree).some(
      (node) => node.props?.id === "seed-thousand_unit_weight_g",
    ),
    false,
  );
  assert.equal(
    nodes(tree).some(
      (node) => node.props?.id === "seed-germination_reference_pct",
    ),
    false,
  );
});
test("deleting an active seed shows the deactivate-first message instead of the generic Conflict", async () => {
  const conflict = harness(new ApiError("Conflict.", 409));
  const result = await conflict.actions.deleteSeed(42);
  assert.equal(result.success, false);
  assert.equal(result.message, "deactivateFirst");
  assert.equal(conflict.invalidations.length, 0);
  const other = harness(new ApiError("Server error", 500));
  assert.equal((await other.actions.deleteSeed(42)).message, "Server error");
  const deleted = harness({ status: true, message: "Deleted" });
  assert.equal((await deleted.actions.deleteSeed(42)).success, true);
});
test("seed form submission includes an extra configured language and maps field/image errors without losing draft files", async () => {
  const h = formHarness();
  let tree = h.render();
  h.set("crop_id", "3");
  h.set("translations.en.name", "Seed");
  h.set("translations.ar.name", "Arabic");
  h.set("gallery", [
    {
      token: "new:x",
      file: new File(["image"], "x.png", { type: "image/png" }),
      preview: "blob:test",
    },
  ]);
  await tree.props.onSubmit();
  assert.equal(h.saved[0][1].translations.ar.name, "Arabic");
  assert.equal(h.saved[0][1].translations.hi, undefined);
  assert.deepEqual(
    h.fieldErrors.map(([field]) => field),
    ["translations.ar.name", "gallery"],
  );
  assert.equal(h.get("gallery").length, 1);
  assert.equal(h.routes.length, 0);
});
test("retired seed routes, menu items and seed-only fields are absent from runtime source", () => {
  const paths = [
    "src/types/admin/seed.ts",
    "src/lib/apis/admin/seeds.ts",
    "src/actions/admin/seeds.ts",
    ...fs.readdirSync(root).map((name) => root + name),
  ];
  for (const file of paths)
    assert.doesNotMatch(
      fs.readFileSync(file, "utf8"),
      /seed_lot|seed_price|seed_rate|seeds_per_gram|planting_instructions|verification_status|setup_status|reference_pack|\bsku\b/,
      file,
    );
  const sidebar = fs.readFileSync("src/layout/AppSidebar.tsx", "utf8");
  assert.doesNotMatch(
    sidebar,
    /\/admin\/(seed-lots|seed-prices|crop-seed-rates)/,
  );
  for (const locale of ["en", "hi"]) {
    const messages = JSON.parse(
      fs.readFileSync(`src/messages/${locale}.json`, "utf8"),
    );
    assert.equal(messages.seedLots, undefined);
    assert.equal(messages.seedPrices, undefined);
    assert.equal(messages.cropSeedRates, undefined);
  }
});

test("shared gallery validates files, reorders drafts and confirms existing-image removal before changing local state", () => {
  let cursor = 0,
    drop,
    value = [
      {
        token: "id:11",
        image: {
          id: 11,
          image_url: "/saved.png",
          sort_order: 1,
        },
      },
    ];
  const slots = [],
    errors = [];
  const react = {
    useState: (initial) => {
      const i = cursor++;
      slots[i] ??= { value: initial };
      return [
        slots[i].value,
        (value) => {
          slots[i].value = value;
        },
      ];
    },
    useRef: (initial) => (slots[cursor++] ??= { current: initial }),
    useEffect: () => {},
  };
  const Component = load(
    "src/components/admin/common/ProductImageGallery.tsx",
    {
      react,
      "react-dropzone": {
        useDropzone: (options) => {
          drop = options;
          return {
            getRootProps: () => ({}),
            getInputProps: () => ({}),
            isDragActive: false,
          };
        },
      },
      "next-intl": { useTranslations: () => (key) => key },
      "@/components/admin/common/ComponentCard": "Card",
      "@/components/admin/common/ProductConfirmDialog": "Confirm",
      "@/components/common/ImagePreview": "Image",
      "@/components/common/Tooltip": "Tooltip",
      "@/icons": new Proxy({}, { get: (_, name) => name }),
    },
    {
      URL: { createObjectURL: () => "blob:draft", revokeObjectURL() {} },
      crypto: { randomUUID: () => "draft" },
    },
  ).default;
  const render = () => {
    cursor = 0;
    return Component({
      value,
      onChange: (next) => {
        value = next;
      },
      onError: (message) => errors.push(message),
    });
  };
  render();
  drop.onDrop([new File([], "empty.png", { type: "image/png" })], []);
  assert.equal(value.length, 1);
  assert.equal(errors.at(-1), "feedback.invalidImage");
  drop.onDrop([new File(["png"], "new.png", { type: "image/png" })], []);
  assert.equal(value.length, 2);
  assert.equal(value[1].preview, "blob:draft");
  let tree = render();
  nodes(tree)
    .find(
      (node) =>
        node.type === "button" &&
        node.props["aria-label"] === "media.earlier" &&
        !node.props.disabled,
    )
    .props.onClick();
  assert.equal(value[0].token, "new:draft");
  tree = render();
  const buttons = nodes(tree).filter(
    (node) =>
      node.type === "button" && node.props["aria-label"] === "media.remove",
  );
  buttons[1].props.onClick();
  assert.equal(value.length, 2);
  tree = render();
  nodes(tree)
    .find((node) => node.type === "Confirm")
    .props.onConfirm();
  assert.equal(value.length, 1);
  assert.equal(value[0].token, "new:draft");
});
