import type { PaginatedResponse } from "@/types/api";
import type { KnowledgeSource } from "@/types/admin/knowledgeSource";
import type {
  SoilProblemType,
  SoilProblemVerification,
} from "@/types/admin/soilProblem";

// Contract: bhoomitraa-backend docs/soil-problems-and-treatments/SOIL_PROBLEM_RULES_IMPLEMENTATION.md

export type RuleMatch = "all" | "any";
export type EvidenceStatus = "reported" | "suspected" | "lab_supported";
export type VerificationStatus =
  "pending" | "verified" | "rejected" | "outdated";
export type RuleInputType = "assessment" | "soil_test" | "combined";
export type RuleTab = "rules" | "build" | "coverage";

export interface AssessmentCondition {
  source: "assessment";
  soil_assessment_type_id: number;
}
export interface RuleGroup {
  match: RuleMatch;
  conditions: AssessmentCondition[];
}
export interface RuleConditions {
  match: RuleMatch;
  groups: RuleGroup[];
}

/** A Soil Assessment option as the rules API summarises it. */
export interface RuleOption {
  id: number;
  key: string;
  category_key: string;
  category_label: string;
  name: string | null;
  name_hi: string | null;
  image_url: string | null;
  is_special: boolean;
  is_active: boolean;
}
export interface BuilderOption extends RuleOption {
  sort_order: number;
  rule_count: number;
}
export interface BuilderCategory {
  key: string;
  label: string;
  label_hi: string;
  selection_mode: "single" | "multiple";
  options: BuilderOption[];
}
export interface RuleLimits {
  max_groups: number;
  max_conditions_per_group: number;
  max_conditions: number;
}
export interface BilingualOption<T extends string> {
  value: T;
  label: string;
  label_hi: string;
}
export interface RuleBuilderOptions {
  categories: BuilderCategory[];
  limits: RuleLimits;
  matches: { value: RuleMatch; label: string; operator: "AND" | "OR" }[];
  condition_sources: {
    value: "assessment" | "soil_test";
    label: string;
    available: boolean;
    message: string | null;
  }[];
  evidence_statuses: (BilingualOption<EvidenceStatus> & { help: string })[];
  input_types: BilingualOption<RuleInputType>[];
  verification_statuses: BilingualOption<VerificationStatus>[];
  lookups: { soil_problems: string; knowledge_sources: string };
  can_verify: boolean;
}

export interface RuleProblem {
  id: number;
  name: string | null;
  name_hi: string | null;
  type: SoilProblemType;
  type_label: string;
  image_url: string | null;
  verification_status: SoilProblemVerification;
  is_active: boolean;
}
export type RuleSource = Pick<
  KnowledgeSource,
  "id" | "title" | "verification_status" | "is_active"
>;

/** A saved condition resolved for display; a deleted option has `is_missing`. */
export interface ResolvedCondition {
  source: "assessment";
  soil_assessment_type_id: number;
  key: string | null;
  category_key: string | null;
  category_label: string | null;
  name: string | null;
  name_hi: string | null;
  image_url: string | null;
  is_special: boolean;
  is_active: boolean;
  is_missing: boolean;
}

export type ExpressionToken =
  | { type: "option"; id: number; label: string; label_hi: string }
  | { type: "soil_test"; label: string; label_hi: string }
  | { type: "operator"; value: "AND" | "OR" }
  | { type: "bracket"; value: "(" | ")" };

export interface RulePermissions {
  can_edit: boolean;
  can_delete: boolean;
  can_verify: boolean;
  can_activate: boolean;
  can_deactivate: boolean;
  can_mark_outdated: boolean;
}
export interface RuleRevision {
  id: number;
  version: number;
  verification_status: VerificationStatus;
  verification_label: string;
  is_active: boolean;
  is_current: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface SoilProblemRule {
  id: number;
  version: number;
  previous_rule_id: number | null;
  next_revision_id: number | null;
  soil_problem: RuleProblem;
  input_type: RuleInputType;
  input_type_label: string;
  conditions: RuleConditions;
  groups: { match: RuleMatch; conditions: ResolvedCondition[] }[];
  expression: { en: string; hi: string; tokens: ExpressionToken[] };
  evidence_status: EvidenceStatus;
  evidence_label: string;
  evidence_label_hi: string;
  source: RuleSource | null;
  source_reference: string | null;
  verification_status: VerificationStatus;
  verification_label: string;
  is_active: boolean;
  warnings: string[];
  permissions: RulePermissions;
  /** Only in the detail response. */
  revisions?: RuleRevision[];
  created_at: string | null;
  updated_at: string | null;
}
export type SoilProblemRulesResponse = PaginatedResponse<SoilProblemRule>;

export interface SoilProblemRuleInput {
  soil_problem_id: number;
  conditions: RuleConditions;
  evidence_status: EvidenceStatus;
  source_id: number | null;
  source_reference: string | null;
  /** Required on update: the updated_at the client loaded. */
  updated_at?: string;
}
export interface SoilProblemRuleUpdate {
  mode: "updated" | "revision_created";
  rule: SoilProblemRule;
}

export type VerificationAction = Exclude<VerificationStatus, "pending">;
export type BulkAction = "verify" | "activate" | "deactivate" | "outdated";
export interface BulkResult {
  action: BulkAction;
  results: { id: number; ok: boolean; message: string }[];
  totals: { requested: number; succeeded: number; failed: number };
}

export interface CoverageReport {
  problems_without_active_rule: (RuleProblem & {
    pending_rule_count: number;
  })[];
  findings_without_action: { available: boolean; items: RuleProblem[] };
  waiting_verification: SoilProblemRule[];
  broken_references: SoilProblemRule[];
  unused_options: RuleOption[];
  counts: {
    problems_without_active_rule: number;
    findings_without_action: number;
    waiting_verification: number;
    broken_references: number;
    unused_options: number;
  };
  total_gaps: number;
}

export interface SoilProblemRuleListFilters {
  search: string;
  problem_type: string;
  evidence_status: string;
  verification_status: string;
  is_active: "" | "0" | "1";
  uses_option_id: string;
  needs_attention: "" | "1";
}

// ---- Rule dialog draft (frontend only) ----

export type TryItValue = "yes" | "no" | "unknown";
export type TryItResult = "match" | "no_match" | "unknown";

export interface RuleDraftGroup {
  match: RuleMatch;
  optionIds: number[];
}
export interface RuleDraft {
  /** null = create. */
  ruleId: number | null;
  mode: "create" | "edit" | "duplicate";
  problem: RuleProblem | null;
  groups: RuleDraftGroup[];
  rootMatch: RuleMatch;
  /** Options taken out of every group; excluded from the saved rule. */
  unusedOptionIds: number[];
  evidence: EvidenceStatus;
  /** Set when an edit made the chosen evidence invalid and it fell back to Suspected. */
  evidenceChanged: boolean;
  source: RuleSource | null;
  sourceReference: string;
  /** Stale-write check on update. */
  updatedAt: string | null;
  tryIt: Record<number, TryItValue>;
  dirty: boolean;
}
