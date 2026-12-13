const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const utilsPath =
  "src/app/[locale]/(admin)/admin/(pages)/soil-problem-rules/_components/soilProblemRuleUtils.ts";

/** Loads the pure utils module; it has type-only imports, so nothing is required at run time. */
function load(path) {
  const mod = { exports: {} };
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(path, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    {
      module: mod,
      exports: mod.exports,
      require: (name) => {
        throw Error("Unexpected dependency " + name);
      },
    },
  );
  return mod.exports;
}
// Values made inside the vm have their own prototypes; compare plain copies.
const plain = (value) => JSON.parse(JSON.stringify(value));

const utils = load(utilsPath);

// Hard Soil AND (Surface Runoff OR Subsoil Hardpan)
const HARD = 1,
  RUNOFF = 2,
  HARDPAN = 3;
const option = (id, name, name_hi) => ({
  id,
  key: name.toLowerCase().replaceAll(" ", "_"),
  category_key: "problems",
  category_label: "Soil Problems",
  name,
  name_hi,
  image_url: null,
  is_special: false,
  is_active: true,
});
const optionsById = new Map([
  [HARD, option(HARD, "Hard Soil", "कठोर मिट्टी")],
  [RUNOFF, option(RUNOFF, "Surface Runoff", "पानी सतह पर बह जाता है")],
  [HARDPAN, option(HARDPAN, "Subsoil Hardpan", "मिट्टी के नीचे कठोर परत")],
]);
const problem = {
  id: 9,
  name: "Soil Compaction",
  name_hi: "मिट्टी का संघनन",
  type: "physical",
  type_label: "Physical",
  image_url: null,
  verification_status: "verified",
  is_active: true,
};
const compaction = () => ({
  ...utils.createDraft([], problem),
  groups: [
    { match: "all", optionIds: [HARD] },
    { match: "any", optionIds: [RUNOFF, HARDPAN] },
  ],
  rootMatch: "all",
});

test("hasAnd sees AND inside a group and between groups", () => {
  const shape = (rootMatch, ...groups) => ({ rootMatch, groups });
  assert.equal(
    utils.hasAnd(shape("all", { match: "all", optionIds: [HARD] })),
    false,
  );
  assert.equal(
    utils.hasAnd(shape("all", { match: "any", optionIds: [HARD, RUNOFF] })),
    false,
  );
  assert.equal(
    utils.hasAnd(shape("any", { match: "all", optionIds: [HARD, RUNOFF] })),
    true,
  );
  assert.equal(
    utils.hasAnd(
      shape(
        "all",
        { match: "any", optionIds: [HARD] },
        { match: "any", optionIds: [RUNOFF] },
      ),
    ),
    true,
  );
  assert.equal(
    utils.hasAnd(
      shape(
        "any",
        { match: "any", optionIds: [HARD] },
        { match: "any", optionIds: [RUNOFF] },
      ),
    ),
    false,
  );
  // An empty group is not saved, so it does not make the root an AND.
  assert.equal(
    utils.hasAnd(
      shape(
        "all",
        { match: "any", optionIds: [HARD] },
        { match: "any", optionIds: [] },
      ),
    ),
    false,
  );
});

test("allowedEvidence blocks Reported for AND and Lab Supported always", () => {
  assert.deepEqual(plain(utils.allowedEvidence(compaction())), {
    reported: "usesAnd",
    suspected: null,
    lab_supported: "needsSoilTest",
  });
  const single = utils.createDraft([HARD]);
  assert.deepEqual(plain(utils.allowedEvidence(single)), {
    reported: null,
    suspected: null,
    lab_supported: "needsSoilTest",
  });
});

test("preview adds brackets only around multi-card groups when there are several groups", () => {
  const text = (draft, lang = "en") =>
    utils.previewText(utils.expressionTokens(draft, optionsById), lang);

  assert.equal(text(utils.createDraft([HARD])), "Hard Soil");
  assert.equal(
    text({
      rootMatch: "all",
      groups: [{ match: "any", optionIds: [HARD, RUNOFF] }],
    }),
    "Hard Soil OR Surface Runoff",
  );
  assert.equal(
    text(compaction()),
    "Hard Soil AND (Surface Runoff OR Subsoil Hardpan)",
  );
  assert.equal(
    text(compaction(), "hi"),
    "कठोर मिट्टी और (पानी सतह पर बह जाता है या मिट्टी के नीचे कठोर परत)",
  );
  // One-card groups never get brackets.
  assert.equal(
    text({
      rootMatch: "any",
      groups: [
        { match: "all", optionIds: [HARD] },
        { match: "all", optionIds: [RUNOFF] },
      ],
    }),
    "Hard Soil OR Surface Runoff",
  );
});

test("evaluateTryIt follows three-valued AND / OR", () => {
  const draft = compaction();
  const run = (hard, runoff, hardpan) =>
    utils.evaluateTryIt(draft, {
      [HARD]: hard,
      [RUNOFF]: runoff,
      [HARDPAN]: hardpan,
    });

  assert.equal(run("yes", "yes", "no"), "match");
  assert.equal(run("yes", "no", "yes"), "match");
  assert.equal(run("no", "yes", "yes"), "no_match");
  assert.equal(run("yes", "no", "no"), "no_match");
  assert.equal(run("yes", "unknown", "no"), "unknown");
  assert.equal(run("no", "unknown", "unknown"), "no_match");
  assert.equal(run("yes", "unknown", "yes"), "match");
  // Unanswered cards count as Yes.
  assert.equal(utils.evaluateTryIt(draft, {}), "match");
  assert.deepEqual(
    ["yes", "no", "unknown"].map((value) => utils.nextTryItValue(value)),
    ["no", "unknown", "yes"],
  );
});

test("draftToConditions leaves out not-used options and empty groups", () => {
  const draft = {
    ...compaction(),
    groups: [
      { match: "all", optionIds: [HARD] },
      { match: "any", optionIds: [] },
      { match: "any", optionIds: [RUNOFF] },
    ],
    rootMatch: "any",
    unusedOptionIds: [HARDPAN],
  };
  assert.deepEqual(plain(utils.draftToConditions(draft)), {
    match: "any",
    groups: [
      {
        match: "all",
        conditions: [{ source: "assessment", soil_assessment_type_id: HARD }],
      },
      {
        match: "any",
        conditions: [{ source: "assessment", soil_assessment_type_id: RUNOFF }],
      },
    ],
  });
});

test("toRuleInput does not send an updated_at value for creates or edits", () => {
  const created = utils.toRuleInput(
    { ...compaction(), sourceReference: "  " },
    problem.id,
  );
  assert.equal("updated_at" in created, false);
  assert.equal(created.source_reference, null);
  const edited = utils.toRuleInput(
    {
      ...compaction(),
      updatedAt: "2026-12-01T10:00:00Z",
      sourceReference: " p. 21 ",
    },
    problem.id,
  );
  assert.equal("updated_at" in edited, false);
  assert.equal(edited.source_reference, "p. 21");
});

test("an edit that adds AND moves Reported evidence back to Suspected", () => {
  const reported = {
    ...utils.createDraft([HARD, RUNOFF], problem),
    evidence: "reported",
  };
  reported.groups[0].match = "any";

  const sameShape = utils.draftReducer(reported, {
    type: "setRootMatch",
    match: "all",
  });
  assert.equal(sameShape.evidence, "reported");
  assert.equal(sameShape.evidenceChanged, false);

  const withAnd = utils.draftReducer(reported, {
    type: "setGroupMatch",
    group: 0,
    match: "all",
  });
  assert.equal(withAnd.evidence, "suspected");
  assert.equal(withAnd.evidenceChanged, true);
  assert.equal(withAnd.dirty, true);

  const chosen = utils.draftReducer(withAnd, {
    type: "setEvidence",
    evidence: "suspected",
  });
  assert.equal(chosen.evidenceChanged, false);
});

test("reducer moves cards between groups and the Not used tray", () => {
  let draft = utils.createDraft([HARD, RUNOFF, HARDPAN], problem);
  draft = utils.draftReducer(draft, { type: "addGroup" });
  draft = utils.draftReducer(draft, {
    type: "moveOption",
    optionId: RUNOFF,
    group: 1,
  });
  draft = utils.draftReducer(draft, { type: "unuseOption", optionId: HARDPAN });
  assert.deepEqual(plain(draft.groups), [
    { match: "all", optionIds: [HARD] },
    { match: "any", optionIds: [RUNOFF] },
  ]);
  assert.deepEqual(plain(draft.unusedOptionIds), [HARDPAN]);

  draft = utils.draftReducer(draft, { type: "addOption", optionId: HARDPAN });
  assert.deepEqual(plain(draft.groups[0].optionIds), [HARD, HARDPAN]);
  assert.deepEqual(plain(draft.unusedOptionIds), []);

  draft = utils.draftReducer(draft, { type: "removeGroup", group: 1 });
  assert.equal(draft.groups.length, 1);
  assert.deepEqual(plain(draft.unusedOptionIds), [RUNOFF]);
  // The last group cannot be removed.
  assert.equal(
    utils.draftReducer(draft, { type: "removeGroup", group: 0 }).groups.length,
    1,
  );
});

test("quickChecks reports missing parts and limits", () => {
  const limits = {
    max_groups: 2,
    max_conditions_per_group: 2,
    max_conditions: 3,
  };
  assert.deepEqual(plain(utils.quickChecks(utils.createDraft([]), limits)), [
    "noProblem",
    "noConditions",
  ]);
  const tooBig = {
    ...utils.createDraft([HARD, RUNOFF, HARDPAN], problem),
    groups: [
      { match: "all", optionIds: [HARD, RUNOFF, HARDPAN] },
      { match: "any", optionIds: [4] },
      { match: "any", optionIds: [] },
    ],
  };
  assert.deepEqual(plain(utils.quickChecks(tooBig, limits)), [
    "emptyGroup",
    "tooManyGroups",
    "tooManyInGroup",
    "tooManyConditions",
  ]);
  assert.deepEqual(plain(utils.quickChecks(compaction(), limits)), []);
});

test("placeRuleErrors maps saved indices back to draft groups and cards", () => {
  const draft = {
    ...compaction(),
    groups: [
      { match: "all", optionIds: [HARD] },
      { match: "any", optionIds: [] },
      { match: "any", optionIds: [RUNOFF, HARDPAN] },
    ],
  };
  const placed = utils.placeRuleErrors(
    {
      "conditions.groups.1.conditions.1": [
        "Option “Subsoil Hardpan” is inactive.",
      ],
      "conditions.groups.1": ["This group can never be true."],
      conditions: ["A rule like this already exists."],
      soil_problem_id: ["Choose a verified problem."],
      evidence_status: ["Reported cannot use AND."],
      source_reference: ["Too long."],
    },
    draft,
  );
  assert.deepEqual(plain(placed), {
    problem: ["Choose a verified problem."],
    evidence: ["Reported cannot use AND."],
    source: ["Too long."],
    groups: { 2: ["This group can never be true."] },
    options: { [HARDPAN]: ["Option “Subsoil Hardpan” is inactive."] },
    general: ["A rule like this already exists."],
  });
});

test("draftFromRule creates edit and duplicate drafts without stale-write state", () => {
  const rule = {
    id: 4,
    soil_problem: problem,
    conditions: {
      match: "all",
      groups: [
        {
          match: "all",
          conditions: [{ source: "assessment", soil_assessment_type_id: HARD }],
        },
      ],
    },
    evidence_status: "reported",
    source: {
      id: 2,
      title: "RBSE",
      verification_status: "verified",
      is_active: true,
    },
    source_reference: null,
    updated_at: "2026-12-01T10:00:00Z",
  };
  const edit = utils.draftFromRule(rule, "edit");
  assert.equal(edit.ruleId, 4);
  assert.equal("updatedAt" in edit, false);
  assert.deepEqual(plain(edit.groups), [{ match: "all", optionIds: [HARD] }]);
  const copy = utils.draftFromRule(rule, "duplicate");
  assert.equal(copy.ruleId, null);
  assert.equal("updatedAt" in copy, false);
  assert.equal(copy.mode, "duplicate");
});

// ---- Rules with soil-test conditions (the builder edits assessment conditions only) ----

const componentsDir =
  "src/app/[locale]/(admin)/admin/(pages)/soil-problem-rules/_components/";

/** Loads a component with JSX and the given stand-ins for its imports. */
function loadComponent(file, deps) {
  const mod = { exports: {} };
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(componentsDir + file, "utf8"), {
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
      Promise,
      require: (name) => {
        if (name === "react/jsx-runtime") return require("react/jsx-runtime");
        // Marked as ES modules, so default imports get the stand-in itself.
        if (Object.hasOwn(deps, name))
          return { __esModule: true, ...deps[name] };
        throw Error(`Unexpected dependency ${name} in ${file}`);
      },
    },
  );
  return mod.exports.default;
}
// Renders once: state keeps its first value, nothing re-renders.
const onceReact = {
  useState: (initial) => [
    typeof initial === "function" ? initial() : initial,
    () => {},
  ],
  useRef: (current) => ({ current }),
  useMemo: (fn) => fn(),
  useReducer: (_reducer, initial) => [initial, () => {}],
};
const stub = (name) => ({ [name]: () => null })[name];
const stubs = (...names) =>
  Object.fromEntries(names.map((name) => [name, stub(name)]));
const intl = { useTranslations: () => (key) => key };
const treeNodes = (tree) =>
  !tree || typeof tree !== "object"
    ? []
    : Array.isArray(tree)
      ? tree.flatMap(treeNodes)
      : [tree, ...treeNodes(tree.props?.children)];
const treeText = (tree) =>
  tree === null || tree === undefined || typeof tree === "boolean"
    ? ""
    : typeof tree !== "object"
      ? String(tree)
      : Array.isArray(tree)
        ? tree.map(treeText).join("")
        : treeText(tree.props?.children);

const assessmentRule = () => ({
  id: 4,
  soil_problem: problem,
  input_type: "assessment",
  input_type_label: "Assessment",
  conditions: {
    match: "all",
    groups: [
      {
        match: "all",
        conditions: [{ source: "assessment", soil_assessment_type_id: HARD }],
      },
    ],
  },
  expression: {
    en: "Hard Soil",
    hi: "कठोर मिट्टी",
    tokens: [{ type: "option", id: HARD, label: "Hard Soil", label_hi: "" }],
  },
  evidence_status: "suspected",
  source: null,
  source_reference: null,
  verification_status: "pending",
  verification_label: "Pending",
  is_active: false,
  permissions: {
    can_edit: true,
    can_delete: true,
    can_verify: true,
    can_activate: true,
    can_deactivate: true,
    can_mark_outdated: true,
  },
});
const soilTestRule = () => ({
  ...assessmentRule(),
  id: 5,
  input_type: "combined",
  input_type_label: "Combined",
  conditions: {
    match: "all",
    groups: [
      {
        match: "all",
        conditions: [
          { source: "assessment", soil_assessment_type_id: HARD },
          {
            source: "soil_test",
            parameter_code: "ph",
            operator: "equals",
            value: "high",
          },
        ],
      },
    ],
  },
  expression: {
    en: "Hard Soil AND pH is High",
    hi: "",
    tokens: [
      { type: "option", id: HARD, label: "Hard Soil", label_hi: "" },
      { type: "operator", value: "AND" },
      { type: "soil_test", label: "pH is High", label_hi: "" },
    ],
  },
});

test("a rule with a soil_test condition opens read-only and cannot be saved", async () => {
  const calls = [];
  const fields = stubs(
    "RuleConditionBuilder",
    "RuleConditionPreview",
    "RuleEvidenceField",
    "RuleProblemField",
    "RuleSourceFields",
    "RuleTryItPanel",
  );
  const SoilProblemRuleExpression = stub("SoilProblemRuleExpression");
  const headless = stubs(
    "Description",
    "Dialog",
    "DialogBackdrop",
    "DialogPanel",
    "DialogTitle",
  );
  const Dialog = loadComponent("SoilProblemRuleDialog.tsx", {
    react: onceReact,
    "@headlessui/react": headless,
    "next-intl": intl,
    "react-hot-toast": { default: { error: () => {} } },
    "@/components/admin/ui/badge/Badge": { default: stub("Badge") },
    "@/components/admin/common/ProductConfirmDialog": {
      default: stub("ProductConfirmDialog"),
    },
    "@/icons": stubs("CloseLineIcon", "MapLayersIcon"),
    "@/actions/admin/soilProblemRules": {
      createSoilProblemRule: async (input) => {
        calls.push(["create", input]);
        return { success: true };
      },
      updateSoilProblemRule: async (id, input) => {
        calls.push(["update", id, input]);
        return { success: true, data: {} };
      },
    },
    "./RuleConditionBuilder": { default: fields.RuleConditionBuilder },
    "./RuleConditionPreview": { default: fields.RuleConditionPreview },
    "./RuleEvidenceField": { default: fields.RuleEvidenceField },
    "./RuleProblemField": { default: fields.RuleProblemField },
    "./RuleSourceFields": { default: fields.RuleSourceFields },
    "./RuleTryItPanel": { default: fields.RuleTryItPanel },
    "./SoilProblemRuleExpression": { default: SoilProblemRuleExpression },
    "./soilProblemRuleUtils": utils,
  });
  const builder = {
    categories: [],
    limits: { max_groups: 5, max_conditions_per_group: 5, max_conditions: 10 },
    evidence_statuses: [],
    input_types: [],
    verification_statuses: [],
  };
  let closed = 0;
  const open = (rule) =>
    treeNodes(
      Dialog({
        rule,
        initialDraft: utils.draftFromRule(rule, "edit"),
        builder,
        onClose: () => closed++,
        onSaved: () => calls.push(["saved"]),
      }),
    );
  const saveButton = (tree) =>
    tree.find((node) => node.type === "button" && treeText(node) === "save");
  const has = (tree, type) => tree.some((node) => node.type === type);

  const locked = open(soilTestRule());
  const note = locked.find((node) => node.type === headless.Description);
  assert.equal(treeText(note), "readOnly.note");
  const expression = locked.find(
    (node) => node.type === SoilProblemRuleExpression,
  );
  assert.deepEqual(
    plain(expression.props.tokens),
    plain(soilTestRule().expression.tokens),
  );
  for (const field of Object.values(fields))
    assert.equal(has(locked, field), false, field.name);
  assert.equal(saveButton(locked).props.disabled, true);
  saveButton(locked).props.onClick();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, []);
  // Cancel closes at once: nothing can change, so there is nothing to discard.
  locked
    .find((node) => node.type === "button" && treeText(node) === "cancel")
    .props.onClick();
  assert.equal(closed, 1);

  // An assessment-only rule still opens the full builder with Save enabled.
  const editable = open(assessmentRule());
  assert.equal(has(editable, fields.RuleConditionBuilder), true);
  assert.equal(has(editable, fields.RuleTryItPanel), true);
  assert.equal(has(editable, SoilProblemRuleExpression), false);
  assert.equal(saveButton(editable).props.disabled, false);
  assert.equal(
    treeText(editable.find((node) => node.type === headless.Description)),
    "description",
  );
});

test("Duplicate is disabled for a soil-test rule and enabled for an assessment rule", () => {
  const headless = stubs(
    "Description",
    "Dialog",
    "DialogBackdrop",
    "DialogPanel",
    "DialogTitle",
    "Menu",
    "MenuButton",
    "MenuItem",
    "MenuItems",
  );
  const Actions = loadComponent("SoilProblemRuleActions.tsx", {
    react: onceReact,
    "@headlessui/react": headless,
    "next-intl": intl,
    "react-hot-toast": { default: { error: () => {}, success: () => {} } },
    "@/components/common/Tooltip": { default: stub("Tooltip") },
    "@/components/admin/common/ProductConfirmDialog": {
      default: stub("ProductConfirmDialog"),
    },
    "@/components/admin/form/input/TextArea": { default: stub("TextArea") },
    "@/components/admin/form/Label": { default: stub("Label") },
    "@/icons": stubs(
      "CheckCircleIcon",
      "CloseLineIcon",
      "CopyIcon",
      "MoreDotIcon",
      "PencilIcon",
      "TimeIcon",
      "TrashBinIcon",
    ),
    "@/actions/admin/soilProblemRules": {
      deleteSoilProblemRule: async () => ({ success: true }),
      setSoilProblemRuleVerification: async () => ({ success: true }),
    },
    "./soilProblemRuleUtils": utils,
  });
  const duplicateItem = (rule, onDuplicate) =>
    treeNodes(Actions({ rule, onEdit: () => {}, onDuplicate })).find(
      (node) =>
        node.type === headless.MenuItem &&
        treeText(node).startsWith("duplicate"),
    );

  const copied = [];
  const blocked = duplicateItem(soilTestRule(), (rule) => copied.push(rule));
  assert.equal(blocked.props.disabled, true);
  const blockedButton = blocked.props.children;
  assert.equal(treeText(blocked), "duplicateduplicateUnavailable");
  const reason = treeNodes(blockedButton).find(
    (node) => node.props?.id === blockedButton.props["aria-describedby"],
  );
  assert.equal(treeText(reason), "duplicateUnavailable");
  blockedButton.props.onClick();
  assert.deepEqual(copied, []);

  const open = duplicateItem(assessmentRule(), (rule) => copied.push(rule.id));
  assert.equal(open.props.disabled, false);
  assert.equal(open.props.children.props["aria-describedby"], undefined);
  assert.equal(treeText(open), "duplicate");
  open.props.children.props.onClick();
  assert.deepEqual(copied, [4]);
});
