const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const feature =
  "src/app/[locale]/(account)/account/(protected)/crop-timeline/_components/activity-configuration/";
const tick = () => new Promise((resolve) => setImmediate(resolve));
function load(file, deps, globals = {}) {
  const mod = { exports: {} };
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
      module: mod,
      exports: mod.exports,
      File,
      FormData,
      require: (name) =>
        name === "react/jsx-runtime"
          ? jsx
          : Object.hasOwn(deps, name)
            ? deps[name]
            : (() => {
                throw Error(`Unexpected dependency ${name}`);
              })(),
      ...globals,
    },
  );
  return mod.exports;
}
function nodes(tree) {
  return !tree || typeof tree !== "object"
    ? []
    : Array.isArray(tree)
      ? tree.flatMap(nodes)
      : [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.footer)];
}
const byId = (tree, id) => nodes(tree).find((node) => node.props?.id === id);
const button = (tree, text) =>
  nodes(tree).find(
    (node) => node.type === "button" && node.props.children === text,
  );
function get(object, path) {
  return path.split(".").reduce((value, key) => value?.[key], object);
}
function set(object, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  let parent = object;
  for (const key of keys) parent = parent[key] ??= {};
  parent[last] = value;
}
function harness(options = {}) {
  let cursor = 0,
    effects = [],
    values,
    tree,
    id = 0;
  const slots = [],
    ids = [],
    rules = {},
    errors = {},
    created = [],
    revoked = [],
    saves = [];
  let closed = 0;
  const owned = new Map();
  const getValues = (path) => (path ? get(values, path) : values);
  const form = {
    control: {},
    getValues,
    register: (name, rule = {}) => {
      rules[name] = rule;
      return { name };
    },
    setValue: (name, value) => set(values, name, value),
    setError: (name, error) => set(errors, name, error),
    clearErrors: (name) => {
      delete errors[name];
    },
    reset: (next) => {
      values = next;
      ids.length = 0;
    },
    handleSubmit: (submit) => () => submit(values),
    formState: { errors, isSubmitting: false, isValid: true },
  };
  const translators = new Map();
  const component = load(
    feature + "AddPhotoDialog.tsx",
    {
      react: {
        useState: (initial) => {
          const index = cursor++;
          if (!(index in slots)) slots[index] = initial;
          return [
            slots[index],
            (value) => {
              slots[index] =
                typeof value === "function" ? value(slots[index]) : value;
            },
          ];
        },
        useRef: (initial) => (slots[cursor++] ??= { current: initial }),
        useEffect: (effect) => {
          const index = cursor++;
          if (!(index in slots))
            effects.push(() => {
              slots[index] = { cleanup: effect() };
            });
        },
      },
      "next-intl": {
        useLocale: () => "en",
        useTranslations: (namespace) => {
          if (!translators.has(namespace))
            translators.set(namespace, (key, params) =>
              params ? `${key}:${JSON.stringify(params)}` : key,
            );
          return translators.get(namespace);
        },
      },
      "react-hook-form": {
        useForm: ({ defaultValues }) => {
          values ??= defaultValues;
          return form;
        },
        useWatch: ({ name }) => name.map(getValues),
        useFieldArray: ({ rules: arrayRules }) => {
          rules.photos = arrayRules;
          return {
            fields: values.photos.map((photo, index) => ({
              ...photo,
              id: ids[index],
            })),
            append: (photos) => {
              values.photos.push(...photos);
              ids.push(...photos.map(() => `photo-${++id}`));
            },
            remove: (index) => {
              values.photos.splice(index, 1);
              ids.splice(index, 1);
            },
          };
        },
      },
      "next/image": "Image",
      "@/icons": new Proxy({}, { get: (_, key) => key }),
      "../../../crops/_components/CropDateInput": "CropDateInput",
      "../../../crops/_components/CropUi": {
        CropField: "CropField",
        CropNotice: "CropNotice",
        cropButton: "button",
        cropControl: "control",
        cropPrimary: "primary",
        formatCropDate: (date) => date,
      },
      "../TimelineDialogShell": "TimelineDialogShell",
      "./AddExpenseDialog": { localToday: () => "2026-12-12" },
    },
    {
      URL: {
        createObjectURL: (file) => {
          const url = `blob:photo-${created.length}`;
          created.push(url);
          owned.set(url, file);
          return url;
        },
        revokeObjectURL: (url) => {
          revoked.push(url);
          owned.delete(url);
        },
      },
      window: {
        Image: class {
          async decode() {
            if (owned.get(this.src)?.name.startsWith("bad"))
              throw Error("Invalid image");
          }
        },
      },
    },
  ).default;
  const props = {
    activity: { id: 57, title: "Germination" },
    onClose: () => {
      closed++;
    },
    onSave: async (data) => {
      saves.push(data);
      return options.save
        ? options.save(data)
        : { success: false, message: "Retry" };
    },
  };
  function render() {
    cursor = 0;
    tree = component(props);
    const queue = effects;
    effects = [];
    queue.forEach((fn) => fn());
    return tree;
  }
  return {
    render,
    form,
    rules,
    errors,
    saves,
    created,
    revoked,
    get values() {
      return values;
    },
    get closed() {
      return closed;
    },
    async pick(files, camera = false) {
      const input = nodes(tree).find(
        (node) =>
          node.type === "input" &&
          node.props.type === "file" &&
          Boolean(node.props.capture) === camera,
      );
      input.props.onChange({ currentTarget: { files, value: "x" } });
      await tick();
      return render();
    },
    async drop(files) {
      nodes(tree)
        .find((node) => node.props?.onDrop)
        .props.onDrop({ preventDefault() {}, dataTransfer: { files } });
      await tick();
      return render();
    },
    async submit() {
      byId(tree, "timeline-photo-form").props.onSubmit({});
      await tick();
      return render();
    },
    cleanup() {
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
}
const image = (name = "crop.jpg", type = "image/jpeg", size = 4) =>
  new File([new Uint8Array(size)], name, { type });

test("photo create action authenticates, adds context and sends only nested multipart photo fields once", async () => {
  const requests = [];
  const api = load("src/lib/apis/account/farm-crop-timeline.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (path, options) => {
        requests.push([path, options]);
        return { status: true, data: [{ id: 1 }], message: "Saved" };
      },
    },
  }).accountCropTimelineAPI;
  let authenticated = 0;
  const actions = load("src/actions/account/farm-crop-timeline.ts", {
    "next-intl/server": { getTranslations: async () => (key) => key },
    "@/lib/api/ApiError": { ApiError: Error },
    "@/lib/soilAssessment": {},
    "next/cache": {},
    "@/lib/userAuth/dal": {
      requireUser: async () => {
        authenticated++;
      },
    },
    "@/lib/api/handleActionError": {
      handleActionError: async () => ({ success: false, message: "Failed" }),
    },
    "@/lib/apis/account/farm-crop-timeline": { accountCropTimelineAPI: api },
  });
  const input = new FormData();
  input.set("photos[0][image]", image());
  input.set("photos[0][photo_date]", "2026-12-12");
  input.set("photos[0][notes]", "");
  input.set("photos[1][image]", image("two.jpg"));
  input.set("photos[1][photo_date]", "2026-12-10");
  input.set("photos[1][notes]", "Custom");
  input.set("common_notes", "drop");
  input.set("photos[0][preview_url]", "drop");
  input.set("farm_crop_cycle_id", "999");
  const result = await actions.addFarmCropPhotos(5, 57, input);
  assert.equal(authenticated, 1);
  assert.equal(requests.length, 1);
  assert.equal(result.data[0].id, 1);
  const [path, options] = requests[0];
  assert.equal(path, "/account/farm-crop-photos");
  assert.equal(options.method, "POST");
  assert.equal(options.audience, "web");
  assert.equal(options.data.get("farm_crop_cycle_id"), "5");
  assert.equal(options.data.get("activity_id"), "57");
  assert.equal(options.data.has("common_notes"), false);
  assert.equal(options.data.has("photos[0][preview_url]"), false);
  assert.equal(options.data.get("photos[0][notes]"), "");
  assert.equal(options.data.get("photos[1][notes]"), "Custom");
});

test("private photo image route authenticates, validates identifiers and returns safe private image responses", async () => {
  let authenticated = 0;
  const calls = [];
  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }
  let blob = new Blob(["image"], { type: "image/jpeg" });
  const route = load(
    "src/app/[locale]/(account)/account/(protected)/farm-crop-photos/[photo]/image/route.ts",
    {
      "@/lib/userAuth/dal": {
        requireUser: async () => {
          authenticated++;
        },
      },
      "@/lib/apis/account/farm-crop-timeline": {
        accountCropTimelineAPI: {
          photoImage: async (id) => {
            calls.push(id);
            return blob;
          },
        },
      },
      "@/lib/api/ApiError": { ApiError },
      "@/lib/api/handleActionError": {
        handleActionError: async () => ({ message: "Safe failure" }),
      },
    },
    { Response, Blob },
  );
  let response = await route.GET(
    {},
    { params: Promise.resolve({ photo: "3" }) },
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("content-type"), "image/jpeg");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  response = await route.GET({}, { params: Promise.resolve({ photo: "-1" }) });
  assert.equal(response.status, 404);
  assert.deepEqual(calls, [3]);
  blob = new Blob(["unsafe"], { type: "text/html" });
  response = await route.GET({}, { params: Promise.resolve({ photo: "3" }) });
  assert.equal(response.status, 502);
  assert.equal(authenticated, 3);
});

test("photo image and delete clients use the shared authenticated request utility", async () => {
  const calls = [];
  const api = load("src/lib/apis/account/farm-crop-timeline.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (...args) => {
        calls.push(args);
      },
    },
  }).accountCropTimelineAPI;
  await api.photoImage(3);
  await api.deletePhoto(3);
  assert.equal(calls[0][0], "/account/farm-crop-photos/3/image");
  assert.equal(calls[0][1].responseType, "binary");
  assert.equal(calls[1][0], "/account/farm-crop-photos/3");
  assert.equal(calls[1][1].method, "DELETE");
  assert.equal(calls[0][1].audience, "web");
  assert.equal(calls[1][1].audience, "web");
});

test("camera, picker and drop append to one collection, enforce the combined limit, and clean previews", async () => {
  const h = harness();
  let tree = h.render();
  assert.equal(h.values.common_photo_date, "2026-12-12");
  assert.equal(tree.props.footer.props.disabled, true);
  assert.ok(
    nodes(tree).some(
      (node) => node.type === "input" && node.props.capture === "environment",
    ),
  );
  await h.pick([image()], true);
  await h.pick([image("two.png", "image/png")]);
  tree = await h.drop([
    image("three.webp", "image/webp"),
    image("four.jpg"),
    image("five.jpg"),
    image("six.jpg"),
  ]);
  assert.equal(h.values.photos.length, 5);
  assert.equal(h.created.length, 5);
  assert.equal(h.saves.length, 0);
  assert.ok(nodes(tree).some((node) => node.type === "CropNotice"));
  h.cleanup();
  assert.equal(h.revoked.length, 5);
});

test("unsupported, oversized and undecodable photos are rejected before joining the form", async () => {
  const h = harness();
  h.render();
  await h.pick([
    image("file.pdf", "application/pdf"),
    image("huge.jpg", "image/jpeg", 5 * 1024 * 1024 + 1),
    image("bad.jpg"),
  ]);
  assert.equal(h.values.photos.length, 0);
  assert.equal(h.revoked.length, 1);
  await h.pick([image("okay.jpg", "image/jpeg", 5 * 1024 * 1024)]);
  assert.equal(h.values.photos.length, 1);
  h.cleanup();
});

test("valid image selection permits missing browser MIME metadata and independent supported extensions", async () => {
  const h = harness();
  h.render();
  await h.pick([image("camera.jpeg", ""), image("renamed.jpg", "image/png")]);
  assert.equal(h.values.photos.length, 2);
  h.cleanup();
});

test("common details resolve at submit while custom dates and intentionally empty notes survive common changes", async () => {
  const h = harness();
  h.render();
  let tree = await h.pick([
    image("one.jpg"),
    image("two.jpg"),
    image("three.jpg"),
  ]);
  h.form.setValue("common_notes", "Common before");
  nodes(tree)
    .filter(
      (node) => node.type === "button" && node.props.children === "editDetails",
    )[1]
    .props.onClick();
  tree = h.render();
  assert.equal(h.values.photos[1].notes, "Common before");
  h.form.setValue("photos.1.photo_date", "2026-12-10");
  h.form.setValue("photos.1.notes", "");
  h.form.setValue("common_notes", "Common after");
  h.form.setValue("common_photo_date", "2026-12-11");
  await h.submit();
  const data = h.saves[0];
  assert.equal(data.get("photos[0][notes]"), "Common after");
  assert.equal(data.get("photos[1][notes]"), "");
  assert.equal(data.get("photos[2][notes]"), "Common after");
  assert.equal(data.get("photos[0][photo_date]"), "2026-12-11");
  assert.equal(data.get("photos[1][photo_date]"), "2026-12-10");
  assert.equal(data.has("common_photo_date"), false);
  assert.equal(data.has("photos[0][preview_url]"), false);
  h.cleanup();
});

test("removing a photo keeps other overrides attached to their stable rows and reset-to-common removes overrides", async () => {
  const h = harness();
  h.render();
  let tree = await h.pick([image("one.jpg"), image("two.jpg")]);
  nodes(tree)
    .filter(
      (node) => node.type === "button" && node.props.children === "editDetails",
    )[1]
    .props.onClick();
  h.form.setValue("photos.1.notes", "Second override");
  tree = h.render();
  nodes(tree)
    .find(
      (node) =>
        node.type === "button" &&
        node.props["aria-label"]?.startsWith('remove:{"number":1}'),
    )
    .props.onClick();
  tree = h.render();
  assert.equal(h.values.photos[0].notes, "Second override");
  assert.equal(h.values.photos[0].image.name, "two.jpg");
  assert.equal(h.revoked.length, 1);
  const visibleEditor = nodes(tree).find(
    (node) => node.type === "section" && node.props.hidden === false,
  );
  button(visibleEditor, "useCommon").props.onClick();
  h.render();
  assert.equal(h.values.photos[0].custom_details, false);
  assert.equal(h.values.photos[0].notes, "");
  h.cleanup();
});

test("nested server errors retain files and reveal the matching editor; date rules reject future dates", async () => {
  const h = harness({
    save: async () => ({
      success: false,
      message: "Fix dates",
      errors: {
        "photos.1.photo_date": ["Invalid date"],
        "photos.0.image": ["Invalid file"],
      },
    }),
  });
  h.render();
  await h.pick([image("one.jpg"), image("two.jpg")]);
  const tree = await h.submit();
  assert.equal(h.values.photos.length, 2);
  assert.equal(h.closed, 0);
  assert.equal(h.revoked.length, 0);
  assert.equal(h.errors.photos[1].photo_date.message, "Invalid date");
  assert.equal(h.values.photos[1].custom_details, true);
  assert.equal(
    nodes(tree).filter(
      (node) => node.type === "section" && node.props.hidden === false,
    ).length,
    1,
  );
  assert.equal(h.rules.common_photo_date.validate("2026-12-13"), "futureDate");
  assert.equal(h.rules.common_photo_date.validate(""), "dateRequired");
  h.cleanup();
});

test("duplicate submits upload once; success resets and releases every preview exactly once", async () => {
  let finish;
  const result = new Promise((resolve) => {
    finish = resolve;
  });
  const h = harness({ save: () => result });
  h.render();
  await h.pick([image()]);
  const first = h.submit();
  const second = h.submit();
  assert.equal(h.saves.length, 1);
  finish({ success: true, data: [{ id: 1 }], message: "Saved" });
  await Promise.all([first, second]);
  assert.equal(h.values.photos.length, 0);
  assert.equal(h.closed, 1);
  assert.equal(h.revoked.length, 1);
  h.cleanup();
  assert.equal(h.revoked.length, 1);
});
