const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

const base = "src/app/[locale]/(account)/account/(protected)/";
const shared = base + "_components/smart-actions/sowing-planting-method/";
const adapterDir =
  base + "crop-timeline/_components/smart-actions/sowing-planting-method/";
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => {
  for (let i = 0; i < 8; i++) await tick();
};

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
    Promise,
    require: (name) =>
      name === "react/jsx-runtime"
        ? jsx
        : Object.hasOwn(deps, name)
          ? deps[name]
          : (() => {
              throw Error(`Unexpected dependency ${name} in ${file}`);
            })(),
  });
  return mod.exports;
}

/** A tiny hook runtime: state, refs and effects; each render is called by the test. */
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
      slots[i] ??= { value: initial };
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
  };
  return {
    react,
    render(fn, props) {
      cursor = 0;
      const tree = fn(props);
      const current = queue;
      queue = [];
      current.forEach((effect) => effect());
      return tree;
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
function text(tree) {
  if (tree == null || typeof tree === "boolean") return "";
  if (typeof tree !== "object") return String(tree);
  if (Array.isArray(tree)) return tree.map(text).join("");
  return text(tree.props?.children);
}
const find = (tree, type) => nodes(tree).filter((node) => node.type === type);
/** Codes as a plain array: arrays made inside the sandbox have another prototype. */
const codesOf = (methods) => [...methods].map((method) => method.code);
const translator = (key, params) =>
  params ? `${key}:${JSON.stringify(params)}` : key;
const translate = () => translator;
const icons = new Proxy({}, { get: (_, name) => name });
const helpers = () => load(shared + "sowingMethods.ts");

function method(code, overrides = {}) {
  return {
    code,
    title: `Title ${code}`,
    other_title: `शीर्षक ${code}`,
    short_description: `About ${code}`,
    image_url: `https://media.test/${code}.jpg`,
    available: true,
    unavailable_label: null,
    details: {
      description: `All about ${code}`,
      advantages: null,
      disadvantages: null,
      suitable_conditions: null,
      resource_requirements: null,
      economic_considerations: null,
      important_considerations: null,
      images: [`https://media.test/${code}.jpg`],
    },
    ...overrides,
  };
}
const codes = [
  "broadcasting",
  "line_sowing",
  "seed_drilling",
  "zero_till",
  "dibbling",
  "precision",
  "behind_plough",
];
function payload(overrides = {}) {
  return {
    revision: "rev-1",
    permissions: { can_edit: true, read_only_message: null },
    selected: null,
    methods: codes.map((code) => method(code)),
    dependent_plans: [],
    ...overrides,
  };
}

test("the grid shows the first five choosable methods in API order and keeps the chosen one in view", () => {
  const { gridMethods, methodByCode, hasDetails } = helpers();
  const list = codes.map((code) =>
    method(code, code === "seed_drilling" ? { available: false } : {}),
  );
  const shown = (chosen) => codesOf(gridMethods(list, chosen));

  assert.deepEqual(shown(null), [
    "broadcasting",
    "line_sowing",
    "zero_till",
    "dibbling",
    "precision",
  ]);
  // A chosen method beyond the first five takes the fifth place.
  assert.deepEqual(shown(list[6]), [
    "broadcasting",
    "line_sowing",
    "zero_till",
    "dibbling",
    "behind_plough",
  ]);
  assert.deepEqual(shown(list[1]), shown(null));
  // Five or fewer methods: all of them, nothing moved.
  assert.deepEqual(codesOf(gridMethods(list.slice(0, 3), null)), [
    "broadcasting",
    "line_sowing",
  ]);

  // The saved method comes from `selected`, which says whether it can still be chosen.
  const retired = method("old_method", {
    available: false,
    unavailable_label: "No longer available",
  });
  const data = payload({ selected: retired });
  assert.equal(methodByCode(data, "old_method"), retired);
  assert.equal(methodByCode(data, "line_sowing").code, "line_sowing");
  assert.equal(methodByCode(data, null), null);
  assert.equal(methodByCode(data, "unknown"), null);
  assert.equal(
    gridMethods(list.slice(0, 2), retired).at(-1).code,
    "old_method",
  );

  const empty = method("plain", {
    details: { ...method("plain").details, description: "  ", images: [] },
  });
  assert.equal(hasDetails(empty), false);
  assert.equal(hasDetails(method("with_text")), true);
  assert.equal(
    hasDetails(
      method("photo_only", {
        details: { ...empty.details, images: ["https://media.test/a.jpg"] },
      }),
    ),
    true,
  );
});

function contentHarness(props = {}) {
  const runtime = hooks();
  const Content = load(shared + "SowingMethodContent.tsx", {
    react: runtime.react,
    "next-intl": { useTranslations: translate },
    "../../../crops/_components/CropUi": { CropNotice: "CropNotice" },
    "./SowingMethodDetails": "SowingMethodDetails",
    "./SowingMethodGrid": "SowingMethodGrid",
    "./SowingMethodInfo": "SowingMethodInfo",
    "./sowingMethods": helpers(),
  }).default;
  return (extra = {}) =>
    runtime.render(Content, {
      data: payload(),
      choice: null,
      readOnly: false,
      busy: false,
      onChoose: () => {},
      onMore: () => {},
      ...props,
      ...extra,
    });
}

test("the picker asks in both languages, offers More only when methods are hidden, and opens details inside the dialog", () => {
  const render = contentHarness({ choice: "behind_plough" });
  let tree = render();
  assert.match(text(tree), /question.*questionOther/);
  const grid = find(tree, "SowingMethodGrid")[0];
  assert.deepEqual(codesOf(grid.props.cards), [
    "broadcasting",
    "line_sowing",
    "seed_drilling",
    "zero_till",
    "behind_plough",
  ]);
  assert.equal(typeof grid.props.onMore, "function");
  assert.equal(grid.props.disabled, false);
  const info = find(tree, "SowingMethodInfo")[0];
  assert.equal(info.props.method.code, "behind_plough");
  assert.equal(info.props.focusDetails, false);

  info.props.onDetails();
  tree = render();
  assert.equal(tree.type, "SowingMethodDetails");
  assert.equal(tree.props.method.code, "behind_plough");
  tree.props.onBack();
  tree = render();
  // Back returns to the picker with the same choice; the details link takes focus.
  assert.equal(find(tree, "SowingMethodInfo")[0].props.focusDetails, true);
  assert.equal(
    find(tree, "SowingMethodInfo")[0].props.method.code,
    "behind_plough",
  );

  // Five methods or fewer fit the grid: no More tile.
  const few = contentHarness({
    data: payload({ methods: codes.slice(0, 5).map((code) => method(code)) }),
  })();
  assert.equal(find(few, "SowingMethodGrid")[0].props.onMore, undefined);
  // No method chosen: no info box and no default selection.
  assert.equal(find(few, "SowingMethodInfo").length, 0);
});

test("read-only crops show the saved method or that none was saved, and an empty catalogue says so", () => {
  const readOnly = contentHarness({ readOnly: true })();
  const grid = find(readOnly, "SowingMethodGrid")[0];
  assert.equal(grid.props.disabled, true);
  assert.equal(grid.props.onMore, undefined);
  assert.match(text(readOnly), /noneSaved/);

  const saved = contentHarness({
    readOnly: true,
    choice: "line_sowing",
    data: payload({ selected: method("line_sowing") }),
  })();
  assert.equal(
    find(saved, "SowingMethodInfo")[0].props.method.code,
    "line_sowing",
  );
  assert.doesNotMatch(text(saved), /noneSaved/);

  const empty = contentHarness({ data: payload({ methods: [] }) })();
  assert.equal(empty.type, "CropNotice");
  assert.equal(text(empty), "empty");
});

function gridHarness(props) {
  const runtime = hooks();
  const Grid = load(shared + "SowingMethodGrid.tsx", {
    react: runtime.react,
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "./SowingMethodCard": "SowingMethodCard",
  }).default;
  return runtime.render(Grid, {
    choice: null,
    labelledBy: "question",
    disabled: false,
    onChoose: () => {},
    ...props,
  });
}

test("the cards are one radio group with arrow keys; More Methods is a plain button", () => {
  const chosen = [];
  const cards = ["a", "b", "c", "d"].map((code) =>
    method(code, code === "c" ? { available: false } : {}),
  );
  const tree = gridHarness({
    cards,
    choice: "b",
    onChoose: (code) => chosen.push(code),
    onMore: () => chosen.push("more"),
  });
  assert.equal(tree.props.role, "radiogroup");
  assert.equal(tree.props["aria-labelledby"], "question");
  assert.match(
    tree.props.className,
    /grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6/,
  );
  const rendered = find(tree, "SowingMethodCard");
  assert.deepEqual(
    rendered.map((card) => [card.props.selected, card.props.tabIndex]),
    [
      [false, -1],
      [true, 0],
      [false, -1],
      [false, -1],
    ],
  );
  // Arrow keys skip a method that cannot be chosen.
  rendered[1].props.onKeyDown({ key: "ArrowRight", preventDefault() {} });
  rendered[0].props.onKeyDown({ key: "ArrowLeft", preventDefault() {} });
  rendered[0].props.onKeyDown({ key: "Enter", preventDefault() {} });
  assert.deepEqual(chosen, ["d", "d"]);

  const more = find(tree, "button");
  assert.equal(more.length, 1);
  assert.equal(more[0].props.role, undefined);
  assert.equal(more[0].props["aria-checked"], undefined);
  assert.match(text(more[0]), /moreMethods.*moreOther/);
  more[0].props.onClick();
  assert.deepEqual(chosen, ["d", "d", "more"]);

  const withoutMore = gridHarness({ cards });
  assert.equal(find(withoutMore, "button").length, 0);
  // Nothing chosen: the first choosable card is the tab stop.
  assert.equal(find(withoutMore, "SowingMethodCard")[0].props.tabIndex, 0);
});

test("a card is a radio with both titles; a card that cannot be chosen says why and ignores clicks", () => {
  const Card = load(shared + "SowingMethodCard.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "../../../crops/_components/CropUi": { CropImage: "CropImage" },
  }).default;
  const chosen = [];
  const props = {
    selected: true,
    disabled: false,
    tabIndex: 0,
    buttonRef: null,
    onChoose: () => chosen.push("chosen"),
    onKeyDown: () => {},
  };
  const card = Card({ ...props, method: method("line_sowing") });
  assert.equal(card.props.role, "radio");
  assert.equal(card.props["aria-checked"], true);
  assert.equal(card.props["aria-disabled"], undefined);
  assert.equal(
    find(card, "CropImage")[0].props.src,
    "https://media.test/line_sowing.jpg",
  );
  assert.match(text(card), /Title line_sowing.*शीर्षक line_sowing/);
  assert.match(card.props.className, /border-success-600 bg-success-50/);
  card.props.onClick();

  const retired = Card({
    ...props,
    method: method("old", {
      available: false,
      unavailable_label: "No longer available",
    }),
  });
  assert.equal(retired.props["aria-disabled"], true);
  assert.match(text(retired), /No longer available/);
  retired.props.onClick();
  assert.deepEqual(chosen, ["chosen"]);
});

test("More Methods lists every method with its Hindi title, never its code, and greys out those that cannot be chosen", () => {
  const List = load(shared + "SowingMethodMoreList.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "../../../crops/_components/CropUi": { CropImage: "CropImage" },
  }).default;
  const chosen = [];
  const tree = List({
    methods: [
      method("line_sowing", {
        title: "Line Sowing",
        other_title: "कतार बुवाई",
      }),
      method("plug_transplanting", {
        title: "Plug Seedling Transplanting",
        other_title: "प्लग पौध रोपाई",
        available: false,
        unavailable_label: "Not for this crop",
      }),
    ],
    choice: "line_sowing",
    onChoose: (code) => chosen.push(code),
  });
  const rows = find(tree, "button");
  assert.equal(rows.length, 2);
  assert.match(text(rows[0]), /Line Sowing.*कतार बुवाई/);
  assert.equal(rows[0].props["aria-current"], true);
  assert.equal(rows[1].props.disabled, true);
  assert.match(text(rows[1]), /Not for this crop/);
  assert.doesNotMatch(text(tree), /line_sowing|plug_transplanting/);
  rows[0].props.onClick();
  assert.deepEqual(chosen, ["line_sowing"]);
});

test("the details view shows only the sections the API filled, the photos and Back", () => {
  const Details = load(shared + "SowingMethodDetails.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "../../../crops/_components/CropUi": {
      CropImage: "CropImage",
      cropButton: "button",
    },
  }).default;
  let back = 0;
  const base = method("line_sowing");
  const tree = Details({
    method: {
      ...base,
      details: {
        ...base.details,
        advantages: "Even spacing.",
        disadvantages: "   ",
        images: ["https://media.test/1.jpg", "https://media.test/2.jpg"],
      },
    },
    onBack: () => back++,
  });
  assert.deepEqual(
    find(tree, "h4").map((heading) => text(heading)),
    ["sections.description", "sections.advantages"],
  );
  assert.equal(find(tree, "CropImage").length, 2);
  find(tree, "button")[0].props.onClick();
  assert.equal(back, 1);
});

test("the info box shows both titles and the short description, and links to details only when there are any", () => {
  const Info = load(shared + "SowingMethodInfo.tsx", {
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "./sowingMethods": helpers(),
  }).default;
  let opened = 0;
  const tree = Info({
    method: method("line_sowing"),
    focusDetails: true,
    onDetails: () => opened++,
  });
  assert.match(
    text(tree),
    /methodPair:\{"title":"Title line_sowing","other":"शीर्षक line_sowing"\}About line_sowing/,
  );
  const link = find(tree, "button")[0];
  assert.match(text(link), /fullDetails/);
  assert.equal(link.props.autoFocus, true);
  link.props.onClick();
  assert.equal(opened, 1);

  const plain = method("plain", { other_title: null });
  plain.details = { ...plain.details, description: null, images: [] };
  const withoutDetails = Info({
    method: plain,
    focusDetails: false,
    onDetails: () => {},
  });
  assert.equal(find(withoutDetails, "button").length, 0);
  assert.match(text(withoutDetails), /^Title plain/);
});

function dialogHarness(loads, saves = []) {
  const runtime = hooks();
  const calls = { loads: [], saves: [], saved: [], toasts: [], closed: 0 };
  const hook = load(adapterDir + "useSowingMethod.ts", {
    react: runtime.react,
    "next-intl": { useTranslations: translate },
    "react-hot-toast": { success: (message) => calls.toasts.push(message) },
    "@/actions/account/farm-crop-timeline": {
      getSowingMethodSmartAction: async (id) => {
        calls.loads.push(id);
        return loads.shift();
      },
      saveSowingMethod: async (...args) => {
        calls.saves.push(args);
        return saves.shift();
      },
    },
    "../../../../_components/smart-actions/sowing-planting-method/sowingMethods":
      helpers(),
  });
  const Dialog = load(adapterDir + "SowingMethodSmartActionDialog.tsx", {
    react: runtime.react,
    "next-intl": { useTranslations: translate },
    "@/icons": icons,
    "../../../../crops/_components/CropConfirmDialog": "CropConfirmDialog",
    "../../../../crops/_components/CropUi": {
      CropNotice: "CropNotice",
      cropButton: "button",
      cropPrimary: "primary",
    },
    "../../../../_components/smart-actions/sowing-planting-method/SowingMethodContent":
      "SowingMethodContent",
    "../../../../_components/smart-actions/sowing-planting-method/SowingMethodMoreList":
      "SowingMethodMoreList",
    "../../../../_components/smart-actions/sowing-planting-method/SowingMethodSkeleton":
      "SowingMethodSkeleton",
    "../../TimelineDialogShell": "TimelineDialogShell",
    "../SmartActionShell": "SmartActionShell",
    "./useSowingMethod": hook,
  }).default;
  const props = {
    action: {
      key: "sowing_planting_method",
      label: "Sowing / Planting Method",
    },
    activity: { id: 8, title: "Crop and Sowing Plan" },
    timeline: { crop: { name: "Wheat", farm: "Mall 9 Bigha" } },
    onClose: () => calls.closed++,
    onEditCrop: () => {},
    onSaved: (result) => calls.saved.push(result),
  };
  return { calls, render: () => runtime.render(Dialog, props) };
}
const footer = (tree) => nodes(tree.props.footer);
const saveButton = (tree) =>
  footer(tree).find(
    (node) => node.type === "button" && /^primary/.test(node.props.className),
  );
const content = (tree) => find(tree, "SowingMethodContent")[0];
const loaded = (data = payload()) => ({ success: true, data, message: "" });
const savedResult = (code, removed = []) => ({
  success: true,
  message: "Sowing method saved.",
  data: {
    activity: { id: 8, status: "in_progress" },
    stats: {},
    current_stage_id: null,
    section: { key: "before_sowing", done_count: 0, total_count: 2 },
    sowing_method: payload({ revision: "rev-2", selected: method(code) }),
    removed_plans: removed,
  },
});

test("changing the method of a crop with a saved field layout asks first, then says the layout was removed", async () => {
  const dialog = dialogHarness(
    [
      loaded(
        payload({
          selected: method("line_sowing"),
          dependent_plans: ["Field Layout & Spacing"],
        }),
      ),
    ],
    [savedResult("dibbling", ["Field Layout & Spacing"])],
  );
  dialog.render();
  await settle();
  let tree = dialog.render();
  content(tree).props.onChoose("dibbling");
  tree = dialog.render();

  // Save asks first; nothing is saved yet.
  saveButton(tree).props.onClick();
  tree = dialog.render();
  const confirm = find(tree, "CropConfirmDialog")[0];
  assert.equal(confirm.props.title, "changeTitle");
  assert.equal(confirm.props.danger, true);
  assert.match(confirm.props.description, /Field Layout & Spacing/);
  assert.deepEqual(dialog.calls.saves, []);

  // The close confirmation says the same before Save & close.
  tree.props.onClose();
  tree = dialog.render();
  const closing = find(tree, "CropConfirmDialog").find(
    (node) => node.props.title === "closeTitle",
  );
  assert.match(
    closing.props.description,
    /^closeDescriptionRemoves:.*Field Layout & Spacing/,
  );

  await confirm.props.onConfirm();
  tree = dialog.render();
  assert.deepEqual(dialog.calls.saves, [[8, "dibbling", "rev-1"]]);
  assert.match(
    text(find(tree, "CropNotice")[0]),
    /^removedNotice:.*Field Layout & Spacing/,
  );
  assert.deepEqual(dialog.calls.toasts, ["Sowing method saved."]);
});

test("the first method, or a crop without a saved layout, saves without asking", async () => {
  const dialog = dialogHarness([loaded()], [savedResult("line_sowing")]);
  dialog.render();
  await settle();
  let tree = dialog.render();
  content(tree).props.onChoose("line_sowing");
  tree = dialog.render();
  saveButton(tree).props.onClick();
  await settle();
  tree = dialog.render();
  assert.equal(find(tree, "CropConfirmDialog").length, 0);
  assert.deepEqual(dialog.calls.saves, [[8, "line_sowing", "rev-1"]]);
  assert.equal(find(tree, "CropNotice").length, 0);
});

test("the dialog loads behind a skeleton, saves only a changed choice once and stays open with the saved method", async () => {
  const dialog = dialogHarness([loaded()], [savedResult("line_sowing")]);
  let tree = dialog.render();
  assert.equal(tree.type, "SmartActionShell");
  assert.equal(tree.props.size, "xl");
  assert.equal(find(tree, "SowingMethodSkeleton").length, 1);
  assert.equal(tree.props.footer, null);
  await settle();

  tree = dialog.render();
  assert.equal(content(tree).props.choice, null);
  assert.equal(saveButton(tree).props.disabled, true);
  assert.match(
    saveButton(tree).props.className,
    /min-h-11 flex-1 sm:flex-none/,
  );
  content(tree).props.onChoose("line_sowing");
  tree = dialog.render();
  assert.equal(saveButton(tree).props.disabled, false);
  saveButton(tree).props.onClick();
  await settle();

  tree = dialog.render();
  assert.deepEqual(dialog.calls.saves, [[8, "line_sowing", "rev-1"]]);
  assert.equal(dialog.calls.saved.length, 1);
  assert.equal(dialog.calls.saved[0].activity.id, 8);
  assert.deepEqual(dialog.calls.toasts, ["Sowing method saved."]);
  assert.equal(dialog.calls.closed, 0);
  assert.equal(content(tree).props.choice, "line_sowing");
  assert.equal(saveButton(tree).props.disabled, true);
  assert.deepEqual(dialog.calls.loads, [8]);
});

test("a failed load shows the error with Retry, and a read-only crop has no Save", async () => {
  const dialog = dialogHarness([
    { success: false, message: "Could not load." },
    loaded(
      payload({
        permissions: { can_edit: false, read_only_message: "View only." },
        selected: method("line_sowing"),
      }),
    ),
  ]);
  dialog.render();
  await settle();
  let tree = dialog.render();
  const notice = find(tree, "CropNotice")[0];
  assert.equal(notice.props.error, true);
  assert.match(text(notice), /Could not load\./);
  find(notice, "button")[0].props.onClick();
  dialog.render();
  await settle();

  tree = dialog.render();
  assert.deepEqual(dialog.calls.loads, [8, 8]);
  assert.match(text(find(tree, "CropNotice")[0]), /View only\./);
  assert.equal(content(tree).props.readOnly, true);
  assert.equal(content(tree).props.choice, "line_sowing");
  assert.equal(saveButton(tree), undefined);
  // Nothing can change, so Close closes straight away.
  tree.props.onClose();
  assert.equal(dialog.calls.closed, 1);
});

test("a failed save keeps the choice and explains it beside the buttons; conflicts and unavailable methods offer Reload", async () => {
  const dialog = dialogHarness(
    [loaded(), loaded()],
    [
      { success: false, message: "Could not save." },
      {
        success: false,
        message: "Validation failed.",
        errors: { sowing_method: ["Not for this crop."] },
      },
      {
        success: false,
        message: "Changed elsewhere.",
        errors: { reload: ["stale_revision"] },
      },
    ],
  );
  dialog.render();
  await settle();
  const attempt = async () => {
    let tree = dialog.render();
    content(tree).props.onChoose("line_sowing");
    tree = dialog.render();
    saveButton(tree).props.onClick();
    await settle();
    tree = dialog.render();
    return {
      tree,
      notice: footer(tree).find((node) => node.type === "CropNotice"),
    };
  };

  let { tree, notice } = await attempt();
  assert.match(text(notice), /Could not save\. tryAgain/);
  assert.equal(find(notice, "button").length, 0);
  assert.equal(content(tree).props.choice, "line_sowing");

  ({ notice } = await attempt());
  assert.match(text(notice), /^Not for this crop\. reload$/);

  ({ tree, notice } = await attempt());
  assert.match(text(notice), /^conflict Changed elsewhere\. reload$/);
  assert.equal(dialog.calls.saved.length, 0);
  assert.equal(dialog.calls.toasts.length, 0);
  find(notice, "button")[0].props.onClick();
  dialog.render();
  await settle();
  tree = dialog.render();
  assert.deepEqual(dialog.calls.loads, [8, 8]);
  assert.equal(
    footer(tree).some((node) => node.type === "CropNotice"),
    false,
  );
});

test("More Methods opens as a list dialog and choosing a row returns to the picker without saving", async () => {
  const dialog = dialogHarness([loaded()]);
  dialog.render();
  await settle();
  let tree = dialog.render();
  content(tree).props.onMore();
  tree = dialog.render();
  const more = find(tree, "TimelineDialogShell")[0];
  assert.equal(more.props.size, "list");
  assert.equal(more.props.title, "moreTitle");
  const list = find(more, "SowingMethodMoreList")[0];
  assert.equal(list.props.methods.length, 7);
  list.props.onChoose("behind_plough");
  tree = dialog.render();
  assert.equal(find(tree, "TimelineDialogShell").length, 0);
  assert.equal(content(tree).props.choice, "behind_plough");
  assert.deepEqual(dialog.calls.saves, []);
});

test("closing with an unsaved choice asks first: Close without saving keeps the saved method, Save & close saves", async () => {
  const dialog = dialogHarness([loaded()], [savedResult("dibbling")]);
  dialog.render();
  await settle();
  let tree = dialog.render();
  content(tree).props.onChoose("dibbling");
  tree = dialog.render();
  tree.props.onClose();
  tree = dialog.render();
  let confirm = find(tree, "CropConfirmDialog")[0];
  assert.equal(confirm.props.confirmLabel, "saveAndClose");
  assert.equal(confirm.props.alternativeLabel, "closeWithoutSaving");
  assert.match(confirm.props.description, /Title dibbling/);
  confirm.props.onAlternative();
  assert.equal(dialog.calls.closed, 1);
  assert.deepEqual(dialog.calls.saves, []);

  await confirm.props.onConfirm();
  assert.deepEqual(dialog.calls.saves, [[8, "dibbling", "rev-1"]]);
  assert.equal(dialog.calls.saved.length, 1);
  assert.equal(dialog.calls.closed, 2);
});

test("the new files fetch nothing themselves, use theme tokens and logical properties, and the shared content knows no timeline", () => {
  const files = [shared, adapterDir].flatMap((dir) =>
    fs.readdirSync(dir).map((name) => path.join(dir, name)),
  );
  assert.equal(files.length, 10);
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, file);
    assert.doesNotMatch(
      source,
      /\b(ml|mr|pl|pr|left|right)-\d|text-(left|right)\b|border-[lr]-|rounded-[lr]-/,
      file,
    );
    assert.doesNotMatch(source, /\bfetch\(|axios/, file);
  }
  for (const name of fs.readdirSync(shared))
    assert.doesNotMatch(
      fs.readFileSync(shared + name, "utf8"),
      /@\/actions|TimelineActivity|CropTimelineData|@headlessui/,
      name,
    );
  const adapter = fs.readFileSync(
    adapterDir + "SowingMethodSmartActionDialog.tsx",
    "utf8",
  );
  // Usage is recorded by the backend's save; the frontend never calls a "use" endpoint.
  assert.doesNotMatch(
    fs.readFileSync(adapterDir + "useSowingMethod.ts", "utf8") + adapter,
    /recordUse|markUsed|\/use\b|complete/,
  );
});
