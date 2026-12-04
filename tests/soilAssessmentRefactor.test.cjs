const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const base =
  "src/app/[locale]/(account)/account/(protected)/_components/smart-actions/soil-assessment/";
function load(path, deps = {}) {
  const mod = { exports: {} };
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(path, "utf8"), {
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
      FormData,
      File,
      URLSearchParams,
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
  return mod.exports;
}
const plain = (value) => JSON.parse(JSON.stringify(value));
const helpers = () => load("src/lib/soilAssessment.ts");
const categories = [
  "soil_texture",
  "soil_color",
  "water_behavior",
  "crop_performance",
  "soil_moisture",
  "soil_problems",
];
const option = (id, assessment_type, extra = {}) => ({
  id,
  assessment_type,
  slug: "option_" + id,
  title: "Option " + id,
  short_description: null,
  description: null,
  image: null,
  image_url: null,
  sort_order: 0,
  status: true,
  translations: {
    en: {
      title: "English " + id,
      short_description: "English guidance",
      description: "English details",
    },
    hi: {
      title: "हिन्दी " + id,
      short_description: "हिन्दी मार्गदर्शन",
      description: "हिन्दी विवरण",
    },
  },
  ...extra,
});
const payload = () => ({
  questions: categories.map((field, index) => ({
    field,
    step: index + 1,
    options: [],
  })),
  draft: null,
});
test("one catalog groups all categories, filters inactive options and sorts by order then ID without changing steps", () => {
  const catalog = categories.flatMap((field, i) => [
    option(100 + i, field, { sort_order: 2 }),
    option(20 + i, field, { sort_order: 1 }),
    option(10 + i, field, { sort_order: 1 }),
    option(200 + i, field, { status: false }),
  ]);
  const result = helpers().withSoilCatalog(payload(), catalog, "hi");
  assert.deepEqual(
    plain(result.questions.map((question) => question.field)),
    categories,
  );
  for (let i = 0; i < 6; i++) {
    const items = result.questions[i].options;
    assert.deepEqual(plain(items.map((item) => item.id)), [
      10 + i,
      20 + i,
      100 + i,
    ]);
    assert.equal(items[0].label, "हिन्दी " + (10 + i));
    assert.equal(items[0].other_label, "English " + (10 + i));
    assert.equal(items[0].short_description, "हिन्दी मार्गदर्शन");
    assert.equal(items[0].description, "हिन्दी विवरण");
  }
  assert.equal(catalog[0].id, 100, "catalog input is never reordered");
});
test("missing requested translations use English, empty categories stay empty, and selections resolve real IDs", () => {
  const item = option(42, "soil_texture", {
    translations: {
      en: { title: "Fallback", short_description: null, description: null },
    },
    image_url: "/images/test.png",
  });
  const data = helpers().withSoilCatalog(payload(), [item], "hi");
  assert.equal(data.questions[0].options[0].label, "Fallback");
  assert.equal(data.questions[0].options[0].short_description, null);
  assert.equal(data.questions[1].options.length, 0);
  assert.deepEqual(
    plain(helpers().soilSelectionIds(data.questions[0], "option_42")),
    [42],
  );
  assert.equal(
    helpers().soilSelectionIds(data.questions[0], "inactive_option"),
    null,
  );
  assert.equal(helpers().soilSelectionIds(data.questions[0], null), null);
});
class ApiError extends Error {
  constructor(message, status = 500, errors = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}
function farmerHarness(responseFor) {
  const calls = [];
  const api = load("src/lib/apis/account/farm-crop-timeline.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (path, options) => {
        calls.push([path, options]);
        return responseFor(path, options);
      },
    },
  }).accountCropTimelineAPI;
  const actions = load("src/actions/account/farm-crop-timeline.ts", {
    "next-intl/server": {
      getTranslations: async () => (key) => key,
      getLocale: async () => "hi",
    },
    "next/cache": { revalidatePath() {} },
    "@/lib/userAuth/dal": { requireUser: async () => ({ id: 4 }) },
    "@/lib/api/ApiError": { ApiError },
    "@/lib/soilAssessment": helpers(),
    "@/lib/api/handleActionError": {
      handleActionError: async (error) => ({
        success: false,
        message: error.message,
        errors: error.errors ?? {},
      }),
    },
    "@/lib/apis/account/farm-crop-timeline": { accountCropTimelineAPI: api },
  });
  return { calls, actions };
}
test("dialog initialization loads catalog and context together, does not create a draft, and later refresh skips the catalog", async () => {
  const h = farmerHarness((path) => ({
    status: true,
    data:
      path === "/account/soil-assessment-types"
        ? [option(5, "soil_texture")]
        : payload(),
    message: "Loaded",
  }));
  const target = { type: "activity", id: 8 };
  const result = await h.actions.getSoilAssessmentSmartAction(target);
  assert.equal(result.success, true);
  assert.equal(result.data.questions[0].options[0].id, 5);
  assert.equal(h.calls.length, 2);
  assert.ok(
    h.calls.every(
      ([path, options]) =>
        options.audience === "web" && !path.includes("drafts"),
    ),
  );
  await h.actions.getSoilAssessmentSmartAction(target, false);
  assert.equal(
    h.calls.filter(([path]) => path === "/account/soil-assessment-types")
      .length,
    1,
  );
});
test("step actions send the exact timestamp and normalized IDs, strip owner/context fields and keep skip distinct", async () => {
  const h = farmerHarness(() => ({
    status: true,
    data: { id: 45 },
    message: "Saved",
  }));
  const token = "2026-12-03T12:00:00.123456Z",
    target = { type: "farm", id: 6 };
  await h.actions.saveSoilAssessmentStep(target, 45, 1, {
    expected_updated_at: token,
    selected_option_ids: [42],
    user_id: 999,
    crop_id: 888,
  });
  assert.deepEqual(plain(h.calls[0]), [
    "/account/farms/6/soil-assessment/drafts/45/steps/1",
    {
      audience: "web",
      method: "PUT",
      data: { expected_updated_at: token, selected_option_ids: [42] },
    },
  ]);
  await h.actions.saveSoilAssessmentStep(target, 45, 2, {
    expected_updated_at: token,
    skip: true,
  });
  assert.deepEqual(plain(h.calls[1][1].data), {
    expected_updated_at: token,
    skip: true,
  });
  await h.actions.finalizeSoilAssessment(target, 45, {
    expected_updated_at: token,
  });
  assert.deepEqual(plain(h.calls[2][1].data), { expected_updated_at: token });
});
test("Soil Assessment HTTP 409 requests a reload even when there is no legacy errors.reload field", async () => {
  const h = farmerHarness(() => {
    throw new ApiError("Changed elsewhere", 409);
  });
  const result = await h.actions.saveSoilAssessmentStep(
    { type: "activity", id: 8 },
    45,
    1,
    { revision: 10, selected_option_ids: [42] },
  );
  assert.equal(result.success, false);
  assert.deepEqual(plain(result.errors.reload), ["conflict"]);
});
test("catalog failures fail initialization without falling back to hardcoded choices", async () => {
  const h = farmerHarness((path) =>
    path === "/account/soil-assessment-types"
      ? { status: false, data: null }
      : { status: true, data: payload() },
  );
  const result = await h.actions.getSoilAssessmentSmartAction({
    type: "farm",
    id: 6,
  });
  assert.equal(result.success, false);
  assert.equal(result.data, undefined);
});
function nodes(tree) {
  return !tree || typeof tree !== "object"
    ? []
    : Array.isArray(tree)
      ? tree.flatMap(nodes)
      : [tree, ...nodes(tree.props?.children)];
}
test("short descriptions and full information render as plain text outside the selection button", () => {
  const Card = load(base + "SoilAssessmentOptionCard.tsx", {
    "next-intl": { useTranslations: () => (key) => key },
    "@/icons": { CheckLineIcon: "Check" },
    "./SoilAssessmentImage": "Image",
  }).default;
  let selected = 0;
  const tree = Card({
    option: {
      image: "soil_texture_test",
      image_url: null,
      label: "Title",
      other_label: "शीर्षक",
      short_description: "Short guidance",
      description: "<script>plain text</script>",
    },
    onToggle: () => selected++,
    selected: false,
    disabled: false,
    multiple: false,
  });
  const button = nodes(tree).find((node) => node.type === "button"),
    details = nodes(tree).find((node) => node.type === "details");
  assert.ok(details);
  assert.equal(
    nodes(button).some((node) => node.type === "details"),
    false,
  );
  assert.equal(
    nodes(details).some((node) => node.props?.dangerouslySetInnerHTML),
    false,
  );
  button.props.onClick();
  assert.equal(selected, 1);
  const empty = Card({
    option: {
      label: "Title",
      other_label: "",
      image: "test",
      image_url: null,
      short_description: null,
      description: null,
    },
    onToggle() {},
    selected: false,
    disabled: false,
    multiple: false,
  });
  assert.equal(
    nodes(empty).some((node) => node.type === "details"),
    false,
  );
  assert.equal(
    nodes(empty).some((node) =>
      node.props?.className?.includes("line-clamp-2"),
    ),
    false,
  );
});
test("failed catalog images fall back inside the same frame", () => {
  let failed = null;
  const images = load(base + "soilAssessmentImages.ts", {
    "@/icons": {
      AlertIcon: "Alert",
      CircleHelpIcon: "Question",
      MapLayersIcon: "Layers",
      CheckCircleIcon: "Check",
    },
  });
  const Image = load(base + "SoilAssessmentImage.tsx", {
    react: { useState: () => [failed, (value) => (failed = value)] },
    "next/image": "Photo",
    "./soilAssessmentImages": images,
  }).default;
  let tree = Image({
    imageKey: "soil_texture_unknown",
    imageUrl: "/missing.png",
  });
  nodes(tree)
    .find((node) => node.type === "Photo")
    .props.onError();
  tree = Image({ imageKey: "soil_texture_unknown", imageUrl: "/missing.png" });
  assert.equal(
    nodes(tree).some((node) => node.type === "Photo"),
    false,
  );
  assert.equal(
    nodes(tree).some((node) => node.type === "Question"),
    true,
  );
});
function adminHarness(handlers = {}, authenticated = true) {
  const calls = [],
    invalidations = [];
  const api = load("src/lib/apis/admin/soilAssessmentTypes.ts", {
    "server-only": {},
    "@/lib/api/request": {
      apiRequest: async (path, options) => {
        calls.push([path, options]);
        return (
          handlers.request?.(path, options) ?? {
            status: true,
            data: option(21, "soil_texture"),
            message: "Saved",
          }
        );
      },
    },
  }).soilAssessmentTypesAPI;
  const actions = load("src/actions/admin/soilAssessmentTypes.ts", {
    "next/cache": { revalidatePath: (...args) => invalidations.push(args) },
    "next-intl/server": { getTranslations: async () => (key) => key },
    "@/lib/auth/dal": {
      requireAdmin: async () => {
        if (!authenticated) throw Error("unauthenticated");
        return { id: 1 };
      },
    },
    "@/lib/api/handleActionError": {
      handleActionError: async (error) => ({
        success: false,
        message: error.message,
        errors: error.errors ?? {},
      }),
    },
    "@/lib/apis/admin/soilAssessmentTypes": { soilAssessmentTypesAPI: api },
  });
  return { api, actions, calls, invalidations };
}
const input = {
  assessment_type: "soil_texture",
  slug: "example-option",
  sort_order: 25,
  status: true,
  translations: {
    en: { title: "Example", short_description: "Short", description: null },
    hi: { title: "उदाहरण", short_description: null, description: "विवरण" },
  },
};
test("admin CRUD uses only verified paths, preserves inactive filters and normalizes every supplied translation", async () => {
  const h = adminHarness();
  await h.api.list({
    keyword: "sand",
    assessment_type: "soil_texture",
    status: 0,
    page: 2,
  });
  assert.equal(h.calls[0][1].params.status, 0);
  const saved = await h.actions.saveSoilAssessmentType(
    null,
    { ...input, user_id: 999 },
    new FormData(),
  );
  assert.equal(saved.success, true);
  assert.equal(h.calls[1][0], "/admin/soil-assessment-types");
  assert.deepEqual(plain(h.calls[1][1].data), input);
  await h.actions.setSoilAssessmentTypeStatus(21, false);
  assert.deepEqual(plain(h.calls[2]), [
    "/admin/soil-assessment-types/21",
    { method: "PATCH", data: { status: false } },
  ]);
});
test("a failed image upload returns the saved ID and a retry updates that option without another create", async () => {
  let failImage = true;
  const h = adminHarness({
    request(path) {
      if (path.endsWith("/image") && failImage)
        throw new ApiError("Upload failed", 422, { image: ["Retry upload"] });
      return {
        status: true,
        data: option(21, "soil_texture"),
        message: "Saved",
      };
    },
  });
  const uploads = new FormData();
  uploads.set(
    "image",
    new File(["image"], "option.png", { type: "image/png" }),
  );
  const first = await h.actions.saveSoilAssessmentType(null, input, uploads);
  assert.equal(first.success, false);
  assert.equal(first.data.id, 21);
  assert.equal(first.errors.image[0], "Retry upload");
  failImage = false;
  const second = await h.actions.saveSoilAssessmentType(
    first.data.id,
    input,
    uploads,
  );
  assert.equal(second.success, true);
  assert.equal(
    h.calls.filter(
      ([path, request]) =>
        path === "/admin/soil-assessment-types" && request.method === "POST",
    ).length,
    1,
  );
  assert.equal(h.calls[2][0], "/admin/soil-assessment-types/21");
});
test("admin authentication, invalid images and rejected deletion never fake success", async () => {
  const guest = adminHarness({}, false);
  assert.equal(
    (await guest.actions.saveSoilAssessmentType(null, input, new FormData()))
      .success,
    false,
  );
  assert.equal(guest.calls.length, 0);
  const h = adminHarness();
  const uploads = new FormData();
  uploads.set(
    "image",
    new File(["bad"], "option.svg", { type: "image/svg+xml" }),
  );
  assert.equal(
    (await h.actions.saveSoilAssessmentType(null, input, uploads)).success,
    false,
  );
  assert.equal(h.calls.length, 0);
  const restricted = adminHarness({
    request() {
      throw new ApiError("Referenced options cannot be deleted", 409);
    },
  });
  assert.equal(
    (await restricted.actions.deleteSoilAssessmentType(21)).success,
    false,
  );
  assert.equal(restricted.invalidations.length, 0);
});

test("inactive previous answers remain visible but cannot be selected again", () => {
  const Question = load(base + "SoilAssessmentQuestion.tsx", {
    react: { useRef: () => ({ current: [] }) },
    "next-intl": { useTranslations: () => (key) => key },
    "@/icons": { SproutIcon: "Sprout", TimeIcon: "Time", UndoIcon: "Undo" },
    "../../../crops/_components/CropUi": { cropButton: "button" },
    "./SoilAssessmentConditionConfirm": "Confirm",
    "./SoilAssessmentOptionCard": "Card",
  }).default;
  const tree = Question({
    question: {
      field: "soil_texture",
      step: 1,
      title: "Soil Type",
      other_title: "मिट्टी",
      mode: "single",
      options: [],
      question: "Question",
      other_question: "प्रश्न",
      confirmation: null,
    },
    previous: {
      value: "retired",
      label: "Historical label",
      other_label: "पुराना उत्तर",
    },
    previousUnavailable: true,
    selection: null,
    previousSource: "Original date",
    confirming: false,
    disabled: false,
    historyAvailable: true,
    onSelect() {},
    onUsePrevious() {},
    onConfirmSame() {},
    onConfirmChanged() {},
    onHistory() {},
  });
  const buttons = nodes(tree).filter((node) => node.type === "button");
  assert.equal(buttons[0].props.disabled, true);
  assert.equal(buttons[1].props.disabled, false);
  assert.equal(
    nodes(tree).some((node) => node.props?.children === "previousUnavailable"),
    true,
  );
});
