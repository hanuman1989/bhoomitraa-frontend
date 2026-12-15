const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const { renderToStaticMarkup } = require("react-dom/server");

/** Headless UI parts become plain divs, so the markup can be compared as text. */
const part =
  (name) =>
  ({ children }) =>
    jsx.jsx("div", { "data-part": name, children });

function loadDialog() {
  const loadedModule = { exports: {} };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync(
        "src/components/admin/common/ProductConfirmDialog.tsx",
        "utf8",
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      },
    ).outputText,
    {
      module: loadedModule,
      exports: loadedModule.exports,
      require(name) {
        if (name === "react/jsx-runtime") return jsx;
        if (name === "@headlessui/react")
          return {
            Dialog: part("dialog"),
            DialogBackdrop: part("backdrop"),
            DialogPanel: part("panel"),
            DialogTitle: part("title"),
            Description: part("description"),
          };
        if (name === "next-intl")
          return { useTranslations: () => (key) => key };
        throw Error(`Unexpected dependency ${name}`);
      },
    },
  );
  return loadedModule.exports.default;
}

const Dialog = loadDialog();
const base = {
  title: "Title",
  description: "Description",
  confirmLabel: "Confirm",
  onConfirm() {},
  onClose() {},
};
const render = (props) =>
  renderToStaticMarkup(jsx.jsx(Dialog, { ...base, ...props }));

/** The markup the dialog rendered before `children` and `confirmDisabled` existed. */
const BEFORE = {
  idle: '<div data-part="dialog"><div data-part="backdrop"></div><div class="fixed inset-0 overflow-y-auto p-4"><div class="flex min-h-full items-center justify-center"><div data-part="panel"><div data-part="title">Title</div><div data-part="description">Description</div><div class="flex justify-end gap-3"><button type="button" data-autofocus="true" class="h-9 rounded-lg border border-gray-300 px-4 text-sm text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200">cancel</button><button type="button" class="h-9 rounded-lg px-4 text-sm font-medium text-white disabled:opacity-50 bg-brand-500 hover:bg-brand-600">Confirm</button></div></div></div></div></div>',
  busy: '<div data-part="dialog"><div data-part="backdrop"></div><div class="fixed inset-0 overflow-y-auto p-4"><div class="flex min-h-full items-center justify-center"><div data-part="panel"><div data-part="title">Title</div><div data-part="description">Description</div><div class="flex justify-end gap-3"><button type="button" data-autofocus="true" disabled="" class="h-9 rounded-lg border border-gray-300 px-4 text-sm text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200">cancel</button><button type="button" disabled="" class="h-9 rounded-lg px-4 text-sm font-medium text-white disabled:opacity-50 bg-error-600 hover:bg-error-700">saving</button></div></div></div></div></div>',
};

test("the confirm dialog's defaults render exactly as before", () => {
  assert.equal(render({}), BEFORE.idle);
  assert.equal(render({ busy: true, destructive: true }), BEFORE.busy);
});

test("children render under the description, and confirmDisabled disables only Confirm", () => {
  const html = render({
    confirmDisabled: true,
    children: jsx.jsx("p", { children: "Impact" }),
  });
  assert.match(
    html,
    /<div data-part="description">Description<\/div><p>Impact<\/p><div class="flex justify-end gap-3">/,
  );
  const buttons = [...html.matchAll(/<button[^>]*>/g)].map(([tag]) => tag);
  assert.equal(buttons.length, 2);
  assert.doesNotMatch(buttons[0], /disabled=""/, "Cancel stays enabled");
  assert.match(buttons[1], /disabled=""/);
});
