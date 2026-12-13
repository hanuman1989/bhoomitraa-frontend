// Pure rule-dialog logic: no React, no fetch. The backend validates every save;
// these helpers only give the admin fast feedback.
import type { ApiValidationErrors } from "@/types/api";
import type { SoilProblemListItem } from "@/types/admin/soilProblem";
import type {
  AssessmentCondition,
  EvidenceStatus,
  ExpressionToken,
  RuleConditions,
  RuleDraft,
  RuleDraftGroup,
  RuleLimits,
  RuleMatch,
  RuleOption,
  RuleProblem,
  RuleSource,
  SoilProblemRule,
  SoilProblemRuleInput,
  TryItResult,
  TryItValue,
  VerificationStatus,
} from "@/types/admin/soilProblemRule";

type DraftShape = Pick<RuleDraft, "groups" | "rootMatch">;

// ---- Creating and loading drafts ----

export function createDraft(
  optionIds: number[],
  problem: RuleProblem | null = null,
): RuleDraft {
  return {
    ruleId: null,
    mode: "create",
    problem,
    groups: [{ match: "all", optionIds: [...optionIds] }],
    rootMatch: "all",
    unusedOptionIds: [],
    evidence: "suspected",
    evidenceChanged: false,
    source: null,
    sourceReference: "",
    tryIt: {},
    dirty: false,
  };
}

/** Loads a saved rule exactly as stored; a duplicate becomes a new draft. */
export function draftFromRule(
  rule: SoilProblemRule,
  mode: "edit" | "duplicate",
): RuleDraft {
  const edit = mode === "edit";
  return {
    ...createDraft([], rule.soil_problem),
    ruleId: edit ? rule.id : null,
    mode,
    groups: conditionsToDraftGroups(rule.conditions),
    rootMatch: rule.conditions.match,
    evidence: rule.evidence_status,
    source: rule.source,
    sourceReference: rule.source_reference ?? "",
  };
}

/** The builder edits assessment conditions only; rules with soil-test conditions open read-only. */
export function hasSoilTestConditions(rule: SoilProblemRule): boolean {
  return (
    rule.input_type === "soil_test" ||
    rule.input_type === "combined" ||
    rule.conditions.groups.some((group) =>
      group.conditions.some((leaf) => leaf.source === "soil_test"),
    )
  );
}

export function conditionsToDraftGroups(
  conditions: RuleConditions,
): RuleDraftGroup[] {
  return conditions.groups.map((group) => ({
    match: group.match,
    // Rule builder handles assessment conditions only in this phase; a saved
    // soil-test condition yields no option id here.
    optionIds: group.conditions.map(
      (leaf) => (leaf as AssessmentCondition).soil_assessment_type_id,
    ),
  }));
}

/** API JSON from the non-empty groups, in order. Not-used options are left out. */
export function draftToConditions(draft: DraftShape): RuleConditions {
  return {
    match: draft.rootMatch,
    groups: usedGroups(draft).map((group) => ({
      match: group.match,
      conditions: group.optionIds.map((id) => ({
        source: "assessment",
        soil_assessment_type_id: id,
      })),
    })),
  };
}

export function toRuleInput(
  draft: RuleDraft,
  problemId: number,
): SoilProblemRuleInput {
  return {
    soil_problem_id: problemId,
    conditions: draftToConditions(draft),
    evidence_status: draft.evidence,
    source_id: draft.source?.id ?? null,
    source_reference: draft.sourceReference.trim() || null,
  };
}

/** A Soil Problems list item in the shape the rules API uses. */
export function toRuleProblem(
  problem: Pick<
    SoilProblemListItem,
    | "id"
    | "name_en"
    | "name_hi"
    | "problem_type"
    | "problem_type_label"
    | "image_url"
    | "verification_status"
    | "is_active"
  >,
): RuleProblem {
  return {
    id: problem.id,
    name: problem.name_en,
    name_hi: problem.name_hi,
    type: problem.problem_type,
    type_label: problem.problem_type_label,
    image_url: problem.image_url,
    verification_status: problem.verification_status,
    is_active: problem.is_active,
  };
}

// ---- Shape of the expression ----

export function usedGroups(draft: DraftShape): RuleDraftGroup[] {
  return draft.groups.filter((group) => group.optionIds.length > 0);
}

export function conditionCount(draft: DraftShape): number {
  return draft.groups.reduce((sum, group) => sum + group.optionIds.length, 0);
}

/** True when the rule joins two or more observations with AND. */
export function hasAnd(draft: DraftShape): boolean {
  return (
    draft.groups.some(
      (group) => group.match === "all" && group.optionIds.length >= 2,
    ) ||
    (draft.rootMatch === "all" && usedGroups(draft).length >= 2)
  );
}

export type EvidenceBlock = "usesAnd" | "needsSoilTest";

/** Why each evidence level is not allowed for this shape; null means allowed. */
export function allowedEvidence(
  draft: DraftShape,
): Record<EvidenceStatus, EvidenceBlock | null> {
  return {
    reported: hasAnd(draft) ? "usesAnd" : null,
    suspected: null,
    // Soil test conditions are not available yet, so no rule can be Lab Supported.
    lab_supported: "needsSoilTest",
  };
}

// ---- Preview ----

const operator = (match: RuleMatch): ExpressionToken => ({
  type: "operator",
  value: match === "all" ? "AND" : "OR",
});

/** Brackets only around groups with more than one option, and only when there are several groups. */
export function expressionTokens(
  draft: DraftShape,
  optionsById: ReadonlyMap<number, RuleOption>,
): ExpressionToken[] {
  const groups = usedGroups(draft);
  const tokens: ExpressionToken[] = [];
  groups.forEach((group, index) => {
    if (index > 0) tokens.push(operator(draft.rootMatch));
    const brackets = groups.length > 1 && group.optionIds.length > 1;
    if (brackets) tokens.push({ type: "bracket", value: "(" });
    group.optionIds.forEach((id, position) => {
      if (position > 0) tokens.push(operator(group.match));
      const option = optionsById.get(id);
      tokens.push({
        type: "option",
        id,
        label: option?.name ?? `#${id}`,
        label_hi: option?.name_hi ?? option?.name ?? `#${id}`,
      });
    });
    if (brackets) tokens.push({ type: "bracket", value: ")" });
  });
  return tokens;
}

const hindiJoins = { AND: "और", OR: "या" } as const;

export function previewText(
  tokens: ExpressionToken[],
  lang: "en" | "hi",
): string {
  return tokens
    .map((token) => {
      if (token.type === "operator")
        return lang === "hi" ? hindiJoins[token.value] : token.value;
      if (token.type === "bracket") return token.value;
      return lang === "hi" ? token.label_hi : token.label;
    })
    .join(" ")
    .replaceAll("( ", "(")
    .replaceAll(" )", ")");
}

// ---- Try it ----

type Truth = boolean | null;

/** Three-valued AND / OR: unknown wins only when no answer settles the result. */
function combine(match: RuleMatch, values: Truth[]): Truth {
  if (match === "all") {
    if (values.includes(false)) return false;
    return values.every((value) => value === true) ? true : null;
  }
  if (values.includes(true)) return true;
  return values.every((value) => value === false) ? false : null;
}

export function evaluateTryIt(
  draft: DraftShape,
  values: Record<number, TryItValue>,
): TryItResult {
  const truth = (id: number): Truth => {
    const value = values[id] ?? "yes";
    return value === "unknown" ? null : value === "yes";
  };
  const result = combine(
    draft.rootMatch,
    usedGroups(draft).map((group) =>
      combine(group.match, group.optionIds.map(truth)),
    ),
  );
  return result === null ? "unknown" : result ? "match" : "no_match";
}

export function nextTryItValue(value: TryItValue = "yes"): TryItValue {
  return value === "yes" ? "no" : value === "no" ? "unknown" : "yes";
}

// ---- Quick client checks ----

export type QuickIssue =
  | "noProblem"
  | "noConditions"
  | "emptyGroup"
  | "tooManyGroups"
  | "tooManyInGroup"
  | "tooManyConditions";

/** Fast feedback only; satisfiability and duplicates are checked by the backend. */
export function quickChecks(
  draft: RuleDraft,
  limits: RuleLimits,
): QuickIssue[] {
  const count = conditionCount(draft);
  const issues: QuickIssue[] = [];
  if (!draft.problem) issues.push("noProblem");
  if (count === 0) issues.push("noConditions");
  else if (draft.groups.some((group) => !group.optionIds.length))
    issues.push("emptyGroup");
  if (draft.groups.length > limits.max_groups) issues.push("tooManyGroups");
  if (
    draft.groups.some(
      (group) => group.optionIds.length > limits.max_conditions_per_group,
    )
  )
    issues.push("tooManyInGroup");
  if (count > limits.max_conditions) issues.push("tooManyConditions");
  return issues;
}

// ---- Backend errors ----

export interface RuleErrors {
  problem: string[];
  evidence: string[];
  source: string[];
  /** Keyed by the draft group index. */
  groups: Record<number, string[]>;
  /** Keyed by option id, so an error stays on its card. */
  options: Record<number, string[]>;
  general: string[];
}

export function emptyRuleErrors(): RuleErrors {
  return {
    problem: [],
    evidence: [],
    source: [],
    groups: {},
    options: {},
    general: [],
  };
}

/**
 * Places 422 errors next to the part of the dialog they describe. Condition keys
 * use the saved group order, which skips empty groups.
 */
export function placeRuleErrors(
  errors: ApiValidationErrors,
  draft: DraftShape,
): RuleErrors {
  const placed = emptyRuleErrors();
  const saved = usedGroups(draft);
  for (const [key, messages] of Object.entries(errors)) {
    const card = /^conditions\.groups\.(\d+)\.conditions\.(\d+)/.exec(key);
    const group = /^conditions\.groups\.(\d+)/.exec(key);
    const optionId = card
      ? saved[Number(card[1])]?.optionIds[Number(card[2])]
      : undefined;
    const savedGroup = group ? saved[Number(group[1])] : undefined;
    if (optionId !== undefined) {
      placed.options[optionId] = [
        ...(placed.options[optionId] ?? []),
        ...messages,
      ];
    } else if (savedGroup) {
      const index = draft.groups.indexOf(savedGroup);
      placed.groups[index] = [...(placed.groups[index] ?? []), ...messages];
    } else if (key === "soil_problem_id") placed.problem.push(...messages);
    else if (key === "evidence_status") placed.evidence.push(...messages);
    else if (key === "source_id" || key === "source_reference")
      placed.source.push(...messages);
    else placed.general.push(...messages);
  }
  return placed;
}

// ---- Badge colours ----

export function verificationColor(status: VerificationStatus) {
  return status === "verified"
    ? "success"
    : status === "pending"
      ? "warning"
      : status === "rejected"
        ? "error"
        : "light";
}

export function evidenceColor(evidence: EvidenceStatus) {
  return evidence === "reported"
    ? "primary"
    : evidence === "suspected"
      ? "info"
      : "success";
}

// ---- Dialog state ----

export type DraftAction =
  | { type: "reset"; draft: RuleDraft }
  | { type: "setProblem"; problem: RuleProblem | null }
  | { type: "setEvidence"; evidence: EvidenceStatus }
  | { type: "setSource"; source: RuleSource | null }
  | { type: "setSourceReference"; value: string }
  | { type: "cycleTryIt"; optionId: number }
  | { type: "setRootMatch"; match: RuleMatch }
  | { type: "setGroupMatch"; group: number; match: RuleMatch }
  | { type: "addGroup" }
  | { type: "removeGroup"; group: number }
  | { type: "moveOption"; optionId: number; group: number }
  | { type: "unuseOption"; optionId: number }
  | { type: "addOption"; optionId: number };

type ConditionAction = Extract<
  DraftAction,
  {
    type:
      | "setRootMatch"
      | "setGroupMatch"
      | "addGroup"
      | "removeGroup"
      | "moveOption"
      | "unuseOption"
      | "addOption";
  }
>;

export function draftReducer(draft: RuleDraft, action: DraftAction): RuleDraft {
  switch (action.type) {
    case "reset":
      return action.draft;
    case "cycleTryIt":
      return {
        ...draft,
        tryIt: {
          ...draft.tryIt,
          [action.optionId]: nextTryItValue(draft.tryIt[action.optionId]),
        },
      };
    case "setProblem":
      return { ...draft, problem: action.problem, dirty: true };
    case "setEvidence":
      return {
        ...draft,
        evidence: action.evidence,
        evidenceChanged: false,
        dirty: true,
      };
    case "setSource":
      return { ...draft, source: action.source, dirty: true };
    case "setSourceReference":
      return { ...draft, sourceReference: action.value, dirty: true };
    default:
      return keepEvidenceAllowed({
        ...changeConditions(draft, action),
        dirty: true,
      });
  }
}

function changeConditions(
  draft: RuleDraft,
  action: ConditionAction,
): RuleDraft {
  switch (action.type) {
    case "setRootMatch":
      return { ...draft, rootMatch: action.match };
    case "setGroupMatch":
      return {
        ...draft,
        groups: draft.groups.map((group, index) =>
          index === action.group ? { ...group, match: action.match } : group,
        ),
      };
    case "addGroup":
      return {
        ...draft,
        groups: [...draft.groups, { match: "any", optionIds: [] }],
      };
    case "removeGroup": {
      const removed = draft.groups[action.group];
      if (!removed || draft.groups.length < 2) return draft;
      return {
        ...draft,
        groups: draft.groups.filter((_, index) => index !== action.group),
        unusedOptionIds: [...draft.unusedOptionIds, ...removed.optionIds],
      };
    }
    case "moveOption":
      return placeOption(draft, action.optionId, action.group);
    case "addOption":
      return placeOption(draft, action.optionId, 0);
    case "unuseOption": {
      const cleared = withoutOption(draft, action.optionId);
      return {
        ...cleared,
        unusedOptionIds: [...cleared.unusedOptionIds, action.optionId],
      };
    }
  }
}

function withoutOption(draft: RuleDraft, optionId: number): RuleDraft {
  return {
    ...draft,
    groups: draft.groups.map((group) => ({
      ...group,
      optionIds: group.optionIds.filter((id) => id !== optionId),
    })),
    unusedOptionIds: draft.unusedOptionIds.filter((id) => id !== optionId),
  };
}

function placeOption(
  draft: RuleDraft,
  optionId: number,
  target: number,
): RuleDraft {
  if (!draft.groups[target]) return draft;
  const cleared = withoutOption(draft, optionId);
  return {
    ...cleared,
    groups: cleared.groups.map((group, index) =>
      index === target
        ? { ...group, optionIds: [...group.optionIds, optionId] }
        : group,
    ),
  };
}

/** After an edit makes the chosen evidence invalid, fall back to Suspected and say so. */
function keepEvidenceAllowed(draft: RuleDraft): RuleDraft {
  if (allowedEvidence(draft)[draft.evidence] === null) return draft;
  return { ...draft, evidence: "suspected", evidenceChanged: true };
}
