const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");
const feature =
  "src/app/[locale]/(account)/account/(protected)/crop-timeline/_components/activity-configuration/";
const tick = () => new Promise((resolve) => setImmediate(resolve));
const clone = (value) => JSON.parse(JSON.stringify(value));
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
function load(file, deps) {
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
      require: (name) =>
        name === "react/jsx-runtime"
          ? jsx
          : Object.hasOwn(deps, name)
            ? deps[name]
            : (() => {
                throw Error(`Unexpected dependency: ${name}`);
              })(),
      setTimeout: (fn) => {
        queueMicrotask(fn);
        return 1;
      },
      clearTimeout() {},
    },
  );
  return mod.exports;
}
function get(object, path) {
  return path.split(".").reduce((value, key) => value?.[key], object);
}
function set(object, path, value) {
  const keys = path.split(".");
  const key = keys.pop();
  let parent = object;
  for (const part of keys) parent = parent[part] ??= {};
  if (value === undefined) delete parent[key];
  else parent[key] = value;
}
function nodes(tree) {
  if (!tree || typeof tree !== "object") return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.footer)];
}
const find = (tree, predicate) => nodes(tree).find(predicate);
const byId = (tree, id) => find(tree, (node) => node.props?.id === id);
const controller = (tree, name) =>
  find(tree, (node) => node.type === "Controller" && node.props.name === name);
const modeRadio = (tree, mode) =>
  find(
    tree,
    (node) =>
      node.type === "input" &&
      node.props.name === "labour-contact-mode" &&
      node.props.value === mode,
  );
const checkbox = (tree, label) =>
  find(
    tree,
    (node) =>
      node.type === "label" &&
      nodes(node).some(
        (child) => child.type === "input" && child.props.type === "checkbox",
      ) &&
      node.props.children.includes(label),
  ).props.children.find((node) => node.type === "input");
const page = (data, current = 1, last = 1) => ({
  success: true,
  message: "",
  data: {
    status: true,
    message: "",
    data,
    pagination: {
      current_page: current,
      last_page: last,
      total: data.length,
      per_page: 15,
      from: null,
      to: null,
      next_page_url: null,
      prev_page_url: null,
    },
  },
});
const worker = { id: 1, name: "Worker one", mobile_number: null };
const expense = (id, overrides = {}) => ({
  id,
  farm_crop_cycle_id: 5,
  activity_id: 57,
  expense_category: "labour",
  amount: "500.00",
  expense_date: "2026-12-10",
  ...overrides,
});

// Match the project's existing component harness; exercise real event handlers,
// request construction and field rules without introducing a DOM dependency.
function harness(options = {}) {
  const slots = [];
  let cursor = 0,
    effects = [],
    values,
    tree;
  const rules = {},
    errors = {},
    calls = [],
    saves = [],
    timers = [];
  const getValues = (name) => (name ? get(values, name) : values);
  const api = {
    getLabourContacts: async (...args) => {
      calls.push(["contacts", ...args]);
      return options.contacts ? options.contacts(...args) : page([worker]);
    },
    getActivityLabours: async (...args) => {
      calls.push(["labours", ...args]);
      return options.labours ? options.labours(...args) : page([]);
    },
  };
  const check = async (name) => {
    const rule = rules[name];
    const value = getValues(name);
    const message =
      rule?.required && !value
        ? rule.required
        : rule?.validate
          ? rule.validate(value)
          : true;
    if (message !== true) set(errors, name, { message });
    else set(errors, name, undefined);
    return message === true;
  };
  const form = {
    control: {},
    getValues,
    register: (name, rule = {}) => {
      rules[name] = rule;
      return {
        name,
        onChange: (event) => {
          set(values, name, event.target.value);
          rule.onChange?.(event);
        },
      };
    },
    setValue: (name, value) => set(values, name, value),
    unregister: (name) => {
      set(values, name, undefined);
      set(errors, name, undefined);
      for (const key of Object.keys(rules))
        if (key === name || key.startsWith(name + ".")) delete rules[key];
    },
    setError: (name, error) => set(errors, name, error),
    clearErrors: (name) => set(errors, name, undefined),
    reset: (defaults) => {
      values = clone(defaults);
      for (const key of Object.keys(errors)) delete errors[key];
    },
    trigger: check,
    handleSubmit: (submit) => async () => {
      await submit(clone(values));
    },
    formState: { errors, isSubmitting: false, isValid: true },
  };
  const translators = new Map();
  const component = load(feature + "AddLabourDialog.tsx", {
    react: {
      useState: (initial) => {
        const index = cursor++;
        if (!(index in slots))
          slots[index] = typeof initial === "function" ? initial() : initial;
        return [
          slots[index],
          (value) => {
            slots[index] =
              typeof value === "function" ? value(slots[index]) : value;
          },
        ];
      },
      useRef: (value) => {
        const index = cursor++;
        return (slots[index] ??= { current: value });
      },
      useEffect: (effect, deps) => {
        const index = cursor++;
        if (
          !slots[index] ||
          deps.some((dep, i) => slots[index].deps[i] !== dep)
        )
          effects.push(() => {
            slots[index]?.cleanup?.();
            slots[index] = { deps, cleanup: effect() };
          });
      },
    },
    "react-hook-form": {
      useForm: ({ defaultValues }) => {
        values ??= clone(defaultValues);
        return form;
      },
      useWatch: ({ name }) => name.map(getValues),
      Controller: "Controller",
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
    "@/actions/account/farm-crop-timeline": api,
    "@/components/common/AccountInput": "AccountInput",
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
    "./AddExpenseDialog": {
      localToday: () => "2026-12-12",
      formatCurrency: (amount) => `INR ${Number(amount).toFixed(2)}`,
    },
  }).default;
  const props = {
    activity: { id: 57, title: "Harvest", expenses: options.expenses ?? [] },
    cycleId: 5,
    onClose: () => calls.push(["close"]),
    onSave: async (input) => {
      saves.push(clone(input));
      return options.save
        ? options.save(input)
        : { success: false, message: "try again" };
    },
  };
  function render() {
    cursor = 0;
    tree = component(props);
    for (const node of nodes(tree).filter((node) => node.type === "Controller"))
      rules[node.props.name] = node.props.rules;
    const queue = effects;
    effects = [];
    queue.forEach((effect) => effect());
    return tree;
  }
  return {
    calls,
    saves,
    rules,
    errors,
    form,
    render,
    get values() {
      return values;
    },
    async settle() {
      await tick();
      return render();
    },
    select(name, value) {
      const node = controller(tree, name);
      node.props.render({
        field: {
          name,
          value: getValues(name),
          onChange: (value) => set(values, name, value),
        },
      });
      set(values, name, value);
    },
    async submit() {
      byId(tree, "timeline-labour-form").props.onSubmit({
        preventDefault() {},
      });
      await tick();
      return render();
    },
    cleanup() {
      slots.forEach((slot) => slot?.cleanup?.());
      timers.forEach(clearTimeout);
    },
  };
}

test("labour API uses verified JSON create, keyword search and scoped pagination", async () => {
  const calls = [];
  const { accountCropTimelineAPI: api } = load(
    "src/lib/apis/account/farm-crop-timeline.ts",
    {
      "server-only": {},
      "@/lib/api/request": {
        apiRequest: async (...args) => {
          calls.push(clone(args));
        },
      },
    },
  );
  await api.labourContacts("9876", 2);
  await api.activityLabours(5, 57, 3);
  await api.createLabour({
    farm_crop_cycle_id: 5,
    activity_id: 57,
    work_date: "2026-12-12",
    amount: "500",
    payment_date: "2026-12-12",
    notes: null,
  });
  assert.equal(calls[0][0], "/account/labour-contacts");
  assert.deepEqual(calls[0][1], {
    audience: "web",
    params: { keyword: "9876", page: 2, per_page: 15 },
  });
  assert.deepEqual(calls[1][1].params, {
    farm_crop_cycle_id: 5,
    activity_id: 57,
    page: 3,
    per_page: 100,
  });
  assert.equal(calls[2][0], "/account/farm-crop-labours");
  assert.equal(calls[2][1].method, "POST");
  await api.deleteLabour(15);
  assert.deepEqual(calls[3], [
    "/account/farm-crop-labours/15",
    { audience: "web", method: "DELETE" },
  ]);
});

test("authenticated action allowlists contact/payment modes and preserves pagination", async () => {
  let authenticated = 0;
  let denyAccess = false;
  const writes = [];
  const actions = load("src/actions/account/farm-crop-timeline.ts", {
    "next-intl/server": { getTranslations: async () => (key) => key },
    "@/lib/api/ApiError": { ApiError: Error },
    "@/lib/soilAssessment": {},
    "next/cache": {},
    "@/lib/userAuth/dal": {
      requireUser: async () => {
        if (denyAccess) throw new Error("Authentication failed");
        authenticated++;
      },
    },
    "@/lib/api/handleActionError": {
      handleActionError: async () => ({
        success: false,
        message: "safe failure",
      }),
    },
    "@/lib/apis/account/farm-crop-timeline": {
      accountCropTimelineAPI: {
        createLabour: async (input) => {
          writes.push(clone(input));
          return { status: true, data: { id: 1 }, message: "saved" };
        },
        labourContacts: async () => page([worker]).data,
        activityLabours: async () => page([]).data,
        deleteLabour: async (id) => {
          writes.push({ deleted: id });
          return { status: true, data: null, message: "deleted" };
        },
      },
    },
  });
  const base = { work_date: "2026-12-10", notes: null };
  await actions.addFarmCropLabour(5, 57, {
    ...base,
    labour_contact_id: 1,
    labour_contact: { name: "drop" },
    farm_crop_expense_id: 15,
    amount: "drop",
    payment_date: "drop",
    ui: true,
  });
  assert.deepEqual(writes[0], {
    farm_crop_cycle_id: 5,
    activity_id: 57,
    ...base,
    labour_contact_id: 1,
    farm_crop_expense_id: 15,
  });
  await actions.addFarmCropLabour(5, 57, {
    ...base,
    labour_contact: { name: "Worker", mobile_number: null, user_id: 9 },
    amount: "500",
    payment_date: "2026-12-12",
  });
  assert.deepEqual(writes[1].labour_contact, {
    name: "Worker",
    mobile_number: null,
  });
  assert.equal(
    (await actions.getLabourContacts("", 1)).data.pagination.last_page,
    1,
  );
  assert.equal((await actions.getActivityLabours(5, 57, 1)).success, true);
  assert.equal(authenticated, 4);
  assert.equal((await actions.addFarmCropLabour(5, -1, base)).success, false);
  assert.equal(writes.length, 2);
  assert.equal((await actions.deleteFarmCropLabour(15)).success, true);
  assert.deepEqual(writes[2], { deleted: 15 });
  assert.equal(authenticated, 5);
  assert.equal((await actions.deleteFarmCropLabour(0)).success, false);
  assert.equal(writes.length, 3);
  denyAccess = true;
  assert.equal(
    (await actions.deleteFarmCropLabour(15)).message,
    "safe failure",
  );
  assert.equal(writes.length, 3);
});

test("opening loads immediately, leaves selection empty and permits independent contact modes", async () => {
  const request = deferred();
  const h = harness({ contacts: () => request.promise });
  let tree = h.render();
  assert.equal(h.calls[0][0], "contacts");
  assert.equal(h.values.labour_contact_id, "");
  assert.equal(h.values.amount, "");
  assert.equal(h.values.work_date, "2026-12-12");
  assert.equal(h.values.payment_date, "2026-12-12");
  assert.equal(tree.props.footer.props.disabled, true);
  modeRadio(tree, "new").props.onChange();
  tree = h.render();
  assert.ok(byId(tree, "labour-name"));
  checkbox(tree, "continueWithoutContact").props.onChange({
    target: { checked: true },
  });
  tree = h.render();
  assert.equal(byId(tree, "labour-name"), undefined);
  assert.equal(tree.props.footer.props.disabled, false);
  request.resolve(page([worker]));
  await h.settle();
  h.cleanup();
});

test("empty contacts open New Labour; failure offers retry without blocking no-contact mode", async () => {
  const h = harness({ contacts: async () => page([]) });
  h.render();
  assert.ok(byId(await h.settle(), "labour-name"));
  h.cleanup();
  let attempt = 0;
  const retry = harness({
    contacts: async () =>
      ++attempt === 1
        ? { success: false, message: "unavailable" }
        : page([worker]),
  });
  retry.render();
  let tree = await retry.settle();
  assert.equal(tree.props.footer.props.disabled, true);
  find(
    tree,
    (node) =>
      node.type === "button" && node.props.children === "retryCategories",
  ).props.onClick();
  retry.render();
  tree = await retry.settle();
  assert.ok(controller(tree, "labour_contact_id"));
  assert.equal(retry.values.labour_contact_id, "");
  retry.cleanup();
});

test("contact search and load-more retain the selected contact and expose empty-search creation", async () => {
  const h = harness({
    contacts: async (keyword, current) =>
      keyword
        ? page([])
        : page(
            current === 1
              ? [worker]
              : [{ ...worker, id: 2, name: "Worker two" }],
            current,
            2,
          ),
  });
  h.render();
  let tree = await h.settle();
  h.select("labour_contact_id", "1");
  tree = h.render();
  find(
    tree,
    (node) => node.type === "button" && node.props.children === "loadMore",
  ).props.onClick();
  h.render();
  tree = await h.settle();
  assert.equal(h.values.labour_contact_id, "1");
  assert.equal(h.calls.at(-1)[2], 2);
  find(
    tree,
    (node) => node.type === "input" && node.props.type === "search",
  ).props.onChange({ target: { value: "missing" } });
  h.render();
  tree = await h.settle();
  assert.equal(h.values.labour_contact_id, "1");
  assert.ok(find(tree, (node) => node.props?.children === "Worker one"));
  assert.ok(
    find(
      tree,
      (node) =>
        node.type === "button" && node.props.children === "addNewContact",
    ),
  );
  h.cleanup();
});

test("eligible payments require every linked-record page; scope/category/linked records are excluded", async () => {
  const second = deferred();
  const h = harness({
    expenses: [
      expense(15),
      expense(16),
      expense(17),
      expense(18, { activity_id: 58 }),
      expense(19, { farm_crop_cycle_id: 6 }),
      expense(20, { expense_category: "seeds" }),
    ],
    labours: async (_cycle, _activity, current) =>
      current === 1
        ? page([{ farm_crop_expense_id: 15 }], 1, 2)
        : second.promise,
  });
  h.render();
  let tree = await h.settle();
  assert.equal(
    find(
      tree,
      (node) =>
        node.type === "label" && node.props.children?.includes?.("linkExpense"),
    ),
    undefined,
  );
  second.resolve(page([{ farm_crop_expense_id: 16 }], 2, 2));
  tree = await h.settle();
  checkbox(tree, "linkExpense").props.onChange({ target: { checked: true } });
  tree = h.render();
  const choices = controller(tree, "farm_crop_expense_id").props.render({
    field: { value: "", onChange() {} },
  });
  const ids = nodes(choices)
    .filter((node) => node.type === "input")
    .map((node) => node.props.value);
  assert.deepEqual(ids, [17]);
  assert.equal(byId(tree, "labour-amount"), undefined);
  h.cleanup();
});

test("linked save omits manual payment fields and mode switches clear irrelevant contact/payment fields", async () => {
  const h = harness({ expenses: [expense(15)] });
  h.render();
  let tree = await h.settle();
  h.select("labour_contact_id", "1");
  h.form.setValue("amount", "999");
  checkbox(tree, "linkExpense").props.onChange({ target: { checked: true } });
  tree = h.render();
  h.select("farm_crop_expense_id", "15");
  h.form.setValue("work_date", "2026-12-09");
  tree = h.render();
  assert.ok(tree.props.footer.props.children[1].includes("500.00"));
  assert.equal(byId(tree, "labour-payment-date"), undefined);
  await h.submit();
  assert.deepEqual(h.saves[0], {
    labour_contact_id: 1,
    farm_crop_expense_id: 15,
    work_date: "2026-12-09",
    notes: null,
  });
  tree = h.render();
  checkbox(tree, "linkExpense").props.onChange({ target: { checked: false } });
  tree = h.render();
  assert.equal(h.values.farm_crop_expense_id, undefined);
  assert.equal(h.values.amount, "");
  assert.equal(h.values.payment_date, "2026-12-12");
  modeRadio(tree, "new").props.onChange();
  h.render();
  h.form.setValue("labour_contact.name", "New worker");
  h.form.setValue("amount", "1500");
  await h.submit();
  assert.deepEqual(h.saves[1].labour_contact, {
    name: "New worker",
    mobile_number: null,
  });
  assert.equal(h.saves[1].labour_contact_id, undefined);
  tree = h.render();
  checkbox(tree, "continueWithoutContact").props.onChange({
    target: { checked: true },
  });
  h.render();
  await h.submit();
  assert.equal(h.saves[2].labour_contact, undefined);
  assert.equal(h.saves[2].labour_contact_id, undefined);
  h.cleanup();
});

test("amount/mobile/date rules reject invalid entries, quick amounts replace and notes stay collapsed initially", async () => {
  const h = harness();
  let tree = h.render();
  assert.equal(byId(tree, "labour-notes-details").props.hidden, true);
  assert.equal(h.rules.amount.validate("0"), "amountPositive");
  assert.equal(h.rules.amount.validate("1.001"), "amountInvalid");
  assert.equal(h.rules.amount.validate("10000000000"), "amountMaximum");
  assert.equal(h.rules.amount.validate("500.25"), true);
  assert.equal(h.rules.work_date.validate("2026-12-13"), "futureDate");
  h.form.setValue("payment_date", "2026-12-10");
  assert.equal(h.rules.work_date.validate("2026-12-11"), "workAfterPayment");
  h.form.setValue("amount", "50");
  find(
    tree,
    (node) => node.type === "button" && node.props.children?.[1] === "5,000",
  ).props.onClick();
  assert.equal(h.values.amount, "5000");
  modeRadio(tree, "new").props.onChange();
  h.render();
  assert.equal(h.rules["labour_contact.name"].validate("  "), "nameRequired");
  assert.equal(
    h.rules["labour_contact.mobile_number"].validate("1234567890"),
    "validation.mobile",
  );
  assert.equal(
    h.rules["labour_contact.mobile_number"].validate("9876543210"),
    true,
  );
  assert.equal(h.rules["labour_contact.mobile_number"].validate(""), true);
  await h.settle();
  h.cleanup();
});

test("duplicate submits save once; recoverable nested errors preserve values and open hidden details", async () => {
  const save = deferred();
  const h = harness({ save: () => save.promise });
  h.render();
  let tree = await h.settle();
  modeRadio(tree, "new").props.onChange();
  h.render();
  h.form.setValue("labour_contact.name", "Keep worker");
  h.form.setValue("amount", "500");
  tree = h.render();
  const first = h.submit();
  const second = h.submit();
  assert.equal(h.saves.length, 1);
  save.resolve({
    success: false,
    message: "Fix fields",
    errors: {
      "labour_contact.name": ["Name rejected"],
      notes: ["Notes rejected"],
      work_date: ["Date rejected"],
    },
  });
  await Promise.all([first, second]);
  tree = h.render();
  assert.equal(h.values.labour_contact.name, "Keep worker");
  assert.equal(h.errors.labour_contact.name.message, "Name rejected");
  assert.equal(byId(tree, "labour-notes-details").props.hidden, false);
  assert.equal(byId(tree, "labour-work-date-details").props.hidden, false);
  assert.equal(
    h.calls.some((call) => call[0] === "close"),
    false,
  );
  h.cleanup();
});

test("successful save closes and resets; root-only failures permit retry without editing", async () => {
  let attempt = 0;
  const h = harness({
    save: async () =>
      ++attempt === 1
        ? { success: false, message: "Retry" }
        : { success: true, message: "Saved" },
  });
  h.render();
  let tree = await h.settle();
  checkbox(tree, "continueWithoutContact").props.onChange({
    target: { checked: true },
  });
  h.render();
  h.form.setValue("amount", "500");
  h.render();
  await h.submit();
  h.form.formState.isValid = false;
  tree = h.render();
  assert.equal(tree.props.footer.props.disabled, false);
  await h.submit();
  assert.equal(h.saves.length, 2);
  assert.equal(h.values.amount, "");
  assert.equal(h.values.labour_contact_id, "");
  assert.equal(h.calls.filter((call) => call[0] === "close").length, 1);
  h.cleanup();
});
