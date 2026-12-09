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
