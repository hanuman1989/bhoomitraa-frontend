import type {
  SoilField,
  SoilAssessmentType,
  SoilConcurrency,
} from "@/types/soilAssessment";
/**
 * Farmer Crop Timeline contracts. Laravel returns every label display-ready in
 * the request locale; the frontend renders them without reformatting.
 */
export type TimelineTone = "green" | "amber" | "blue" | "red" | "violet";
export type TimelineSectionType =
  "before_sowing" | "growth_stage" | "after_harvest";
export type TimelineStageState = "past" | "current" | "future";
export type ActivityTimeState = "upcoming" | "due" | "late" | "done" | "passed";
export type ActivityStatus = "pending" | "in_progress" | "completed";
export type ActivityRecordType = "notes" | "expenses" | "labour" | "photos";
export type ActivityLastTileKey =
  "completed_on" | "time_left" | "window_ended" | "starts_in" | "window";

export interface TimelineCrop {
  name: string | null;
  other_name: string | null;
  image: string | null;
  variety: string | null;
  season: string | null;
  farm: string | null;
  area_label: string | null;
  location: string | null;
  sowing_date: string | null;
  sowing_date_label: string | null;
  expected_harvest_label: string | null;
  days: { label: string; value: string } | null;
}

/** Smart action identifiers, matching Laravel's config/crop_activity_templates.php. */
export type SmartActionKey =
  | "crop_details"
  | "crop_planning"
  | "field_layout_spacing"
  | "sowing_planting_method"
  | "soil_assessment"
  | "soil_test"
  | "seed_calculator"
  | "seed_record"
  | "sowing_record"
  | "choose_seed"
  | "fertilizer_recommendation"
  | "fertilizer_record"
  | "irrigation_recommendation"
  | "irrigation_record"
  | "water_management"
  | "weather_forecast"
  | "weather_alerts"
  | "crop_observation"
  | "growth_stage_tracking"
  | "ai_crop_doctor"
  | "ask_agricultural_expert"
  | "pest_monitoring"
  | "disease_monitoring"
  | "yield_estimation"
  | "actual_yield_record"
  | "harvest_record"
  | "produce_quality"
  | "storage_record"
  | "transport_record"
  | "market_prices"
  | "produce_sale"
  | "income_estimation"
  | "financial_summary"
  | "expense_summary"
  | "crop_profitability"
  | "machinery_usage"
  | "labour_assignment"
  | "crop_completion"
  | "knowledge_reference";

export interface TimelineStats {
  growth_stages: number;
  activities: number;
  due_now: number;
  late: number;
  completed: number;
  total_tasks: number;
}

export interface TimelineCategory {
  id: number;
  name: string | null;
  icon: string;
  tone: TimelineTone;
}

export interface TimelineSmartAction {
  key: string;
  label: string;
  description: string;
  icon: string;
  tone: TimelineTone;
  used_at_label: string | null;
  /**
   * Soil Assessment only: the latest assessment's soil report (with
   * `changes`), or null before the first saved assessment.
   */
  soil_report_summary?: SoilReportSummary | null;
}

export interface TimelineNote {
  id: number;
  date: string;
  date_label: string;
  text: string;
}

export interface ActivityFlags {
  allow_status_update: boolean;
  allow_notes: boolean;
  allow_expenses: boolean;
  allow_labour: boolean;
  allow_attachments: boolean;
  allow_rescheduling: boolean;
}

export interface TimelineActivity {
  id: number;
  section_key: string;
  title: string | null;
  other_title: string | null;
  description: string | null;
  instructions: string | null;
  category: TimelineCategory | null;
  type: "information" | "observation" | "task";
  type_label: string;
  priority: "low" | "medium" | "high";
  priority_label: string;
  schedule_type: "before_sowing" | "after_sowing" | "after_harvesting";
  schedule_label: string;
  when_label: string;
  when_tone: "due" | "late" | null;
  time_state: ActivityTimeState;
  start_date: string;
  start_date_label: string;
  end_date: string;
  end_date_label: string;
  /** Calendar-list month group (YYYY-MM) and its display heading. */
  month_key: string;
  month_label: string;
  planned_start_date: string;
  planned_end_date: string;
  planned_range_label: string;
  is_rescheduled: boolean;
  last_tile: { key: ActivityLastTileKey; label: string; value: string };
  /** Null for information activities, which have no status. */
  status: ActivityStatus | null;
  status_label: string | null;
  status_line: string | null;
  started_at_label: string | null;
  completed_at_label: string | null;
  flags: ActivityFlags;
  records: Record<ActivityRecordType, number>;
  records_total: number;
  record_types_remaining: number;
  notes: TimelineNote[];
  smart_actions: TimelineSmartAction[];
  tools_remaining: number;
}

export interface TimelineStage {
  id: number;
  sequence: number | null;
  sequence_label: string | null;
  range_label: string | null;
  state: TimelineStageState;
}

export interface TimelineSection {
  key: string;
  type: TimelineSectionType;
  title: string | null;
  other_title: string | null;
  stage: TimelineStage | null;
  marker: { icon: string; icons: string[]; more: number };
  activity_count: number;
  done_count: number;
  total_count: number;
  activities: TimelineActivity[];
}

export interface CropTimelineData {
  id: number;
  status: "draft" | "active" | "completed" | "cancelled";
  generated: boolean;
  can_generate: boolean;
  editable: boolean;
  crop: TimelineCrop;
  alert: { show: boolean };
  stats: TimelineStats;
  current_stage_id: number | null;
  sections: TimelineSection[];
  /** Only on the generate response. */
  skipped?: number;
}

/** Every activity change returns the activity, refreshed totals and its section progress. */
export interface ActivityMutationData {
  activity: TimelineActivity;
  stats: TimelineStats;
  current_stage_id: number | null;
  section: { key: string; done_count: number; total_count: number };
}

/**
 * The Crop Details smart action for one activity. Every label is display-ready;
 * `null` means the master data has no value (never estimated).
 */
export interface CropDetailsSmartAction {
  seed: import("@/types/account/farmCrop").CropSeed;
  activity: { id: number; title: string | null };
  crop: {
    name: string | null;
    other_name: string | null;
    image: string | null;
  };
  cycle: {
    id: number;
    status: CropTimelineData["status"];
    status_label: string;
    can_edit: boolean;
  };
  variety: {
    name: string | null;
    description: string | null;
    description_source_label: string | null;
  } | null;
  season: { name: string | null; month_range_label: string | null } | null;
  farm: {
    name: string | null;
    area_label: string | null;
    location_label: string | null;
  };
  dates: {
    sowing: { date: string; label: string; day_label: string } | null;
    expected_harvest: {
      start: string;
      end: string;
      label: string;
      in_label: string;
    } | null;
    duration_label: string | null;
  };
  stage: {
    id: number;
    name: string | null;
    other_name: string | null;
    sequence_label: string | null;
    day_range_label: string | null;
  } | null;
  /** Before sowing, after harvest, or between stage windows; set only when `stage` is null. */
  phase_label: string | null;
  progress: {
    done: number;
    total: number;
    percent: number;
    label: string;
    due_now: number;
    late: number;
    due_late_label: string | null;
  };
}

export type { SoilField } from "@/types/soilAssessment";

/**
 * One answer as the UI sends and shows it: an option code, a list of Soil
 * Problems codes (`["no_problem"]` means none), or `null` when not answered.
 */
export type SoilAnswerValue = string | string[] | null;

/** An answer with its label in the request language and the other language. */
export interface SoilAnswer {
  value: SoilAnswerValue;
  label: string;
  other_label: string;
  selected_option_ids?: number[];
  other_type?: "other" | "unknown" | null;
  options?: SoilAssessmentType[];
  source?: {
    assessment_id: number;
    assessed_at: string;
    source: string;
    area_scope: "farm" | "crop_area";
    farm_id: number;
    crop_id: number | null;
    farm_crop_cycle_id: number | null;
  };
}

export interface SoilOption {
  id: number;
  assessment_type: SoilField;
  slug: string;
  sort_order: number;
  image_url: string | null;
  short_description: string | null;
  description: string | null;
  translations: SoilAssessmentType["translations"];
  code: string;
  label: string;
  other_label: string;
  /** Compatibility key for special-option fallback icons. */
  image: string;
}

export interface SoilQuestion {
  step: number;
  field: SoilField;
  mode: "single" | "multiple";
  title: string;
  other_title: string;
  question: string;
  other_question: string;
  /** Steps 5–6: asked before a previous answer is reused. */
  confirmation: string | null;
  other_confirmation: string | null;
  /** Codes that cannot be combined with others (Soil Problems only). */
  exclusive_codes: string[];
  options: SoilOption[];
}

export type SoilStepState = "not_visited" | "answered" | "skipped";

export interface SoilDraftStep {
  step: number;
  field: SoilField;
  title: string;
  state: SoilStepState;
  state_label: string;
  answer: SoilAnswer | null;
  reused_previous: boolean;
  condition_confirmed: boolean | null;
}

export interface SoilPhoto {
  id: string;
  mime_type: string;
  size: number;
}

/** The unified draft header; version tokens derive from its updated timestamp. */
export interface SoilAssessmentDraft {
  id: number;
  state: "in_progress" | "finalized" | "discarded";
  revision: number;
  expected_updated_at: string;
  setup_status: "draft" | "completed";
  completed_step: number;
  farm_id: number;
  crop_id: number | null;
  farm_crop_cycle_id: number | null;
  area_scope: "farm" | "crop_area";
  area_snapshot: Record<string, unknown>;
  results: {
    id: number;
    assessment_type: SoilField;
    soil_assessment_type_id: number | null;
    other_type: "other" | "unknown" | null;
  }[];
  current_step: number;
  step_label: string;
  started_on_label: string;
  context_changed: boolean;
  context_changed_message: string | null;
  steps: SoilDraftStep[];
  /** Compatibility echo only; unsaved choices remain local until a step save. */
  selection: { step: number; answer: SoilAnswerValue } | null;
  notes: string | null;
  photos: SoilPhoto[];
  can_review: boolean;
  can_finalize: boolean;
}

/** Date, origin and area of a saved assessment, relative to the current crop. */
interface SoilRecordSource {
  assessed_at: string;
  assessed_on_label: string;
  origin: "current_crop" | "farm" | "previous_crop";
  source_label: string;
  area_scope: "farm" | "crop_area";
  area_label: string;
}

interface SoilRecordSummary extends SoilRecordSource {
  id: number;
  applicability: "applicable" | "different_area" | "uncertain_area";
  applicability_label: string;
  is_applicable: boolean;
  photo_count: number;
}

/** One completed assessment: display answers derived from normalized results. */
export interface SoilAssessmentRecord extends SoilRecordSummary {
  answers: Record<SoilField, SoilAnswer>;
  notes: string | null;
  photos: SoilPhoto[];
  /** On history rows: this assessment's soil report (without `changes`). */
  report?: SoilReportSummary;
}

/** A history row for one question. */
export interface SoilQuestionHistoryRow extends SoilRecordSummary {
  question: SoilField;
  question_title: string;
  answer: SoilAnswer;
}

/** The fixed previous assessment offered for reuse. */
export interface SoilPreviousReference extends SoilRecordSource {
  assessment_id: number;
  answers: Record<SoilField, SoilAnswer>;
}

/**
 * Where Soil Assessment is opened: a Crop Timeline activity, or a farm in the
 * Farm Manager (the whole farm, without a crop).
 */
export interface SoilAssessmentTarget {
  type: "activity" | "farm";
  id: number;
}

/** The Soil Assessment dialog payload. */
export interface SoilAssessmentSmartAction {
  state: "draft" | "saved" | "new";
  /** `null` when opened from the Farm Manager. */
  activity: { id: number; title: string | null } | null;
  subtitle: string;
  context: {
    farm: { id: number; name: string };
    /** `null` when opened from the Farm Manager. */
    crop: {
      cycle_id: number;
      name: string | null;
      variety: string | null;
      status: CropTimelineData["status"];
      status_label: string;
    } | null;
    area: {
      scope: "farm" | "crop_area";
      label: string;
      size_label: string | null;
    };
  };
  permissions: { can_edit: boolean; read_only_message: string | null };
  steps_total: number;
  review_title: string;
  questions: SoilQuestion[];
  draft: SoilAssessmentDraft | null;
  saved: SoilAssessmentRecord | null;
  /** The soil report of the latest applicable saved assessment; null before the first. */
  latest_report: SoilReportSummary | null;
  previous: SoilPreviousReference | null;
  history: { available: boolean; count: number };
  photo_rules: { max_files: number; max_size_kb: number; extensions: string[] };
  notes_max_length: number;
}

export type SoilAssessmentStepInput = SoilConcurrency & {
  status?: "answered" | "skipped";
  selected_option_ids?: number[];
  other_type?: "other" | "unknown" | null;
  skip?: boolean;
  /** The backend still accepts code-based clients during rollout. New UI sends IDs. */
  answer?: SoilAnswerValue;
  reused_previous?: boolean;
  condition_confirmed?: boolean | null;
  next_step?: number;
};
export type SoilAssessmentProgressInput = SoilConcurrency & {
  current_step: number;
  notes?: string | null;
};

/** Finalize from the Farm Manager: the saved assessment and its soil report. */
export interface SoilAssessmentSaved {
  soil_assessment: SoilAssessmentRecord;
  report: SoilReportFinalize;
}

/**
 * Where the Soil Assessment dialog opens instead of its usual screen: every
 * assessment, or one assessment's soil report (`create` builds a missing one).
 */
export type SoilAssessmentStartView =
  | { screen: "history" }
  | { screen: "report"; assessmentId: number; create: boolean };

/** Farmer-visible Soil Report text, always in both languages. */
export interface SoilReportText {
  en: string;
  hi: string;
}

/** Soil Report content that an admin may not have written yet. */
export interface SoilReportContentText {
  en: string | null;
  hi: string | null;
}

export type SoilReportEvidence = "reported" | "suspected" | "lab_supported";

export interface SoilReportProblemName {
  soil_problem_id: number;
  name: SoilReportText;
}

/** `image_missing`: the file is gone; a null URL without it means no image. */
export interface SoilReportTopFinding extends SoilReportProblemName {
  evidence: SoilReportEvidence;
  evidence_label: SoilReportText;
  image_url: string | null;
  image_missing: boolean;
}

/** Problems that appeared or went away since the earlier comparable report. */
export interface SoilReportChanges {
  since: string;
  since_label: SoilReportText;
  added: SoilReportProblemName[];
  removed: SoilReportProblemName[];
}

/** One assessment's report at a glance; counts are null while it is missing. */
export interface SoilReportSummary {
  assessment_id: number;
  report_id: number | null;
  status: "ready" | "missing";
  assessed_at: string;
  assessed_at_label: SoilReportText;
  area_scope: "farm" | "crop_area";
  area_label: SoilReportText;
  generated_at: string | null;
  generated_at_label: SoilReportText | null;
  findings_count: number | null;
  treatments_count: number | null;
  locked_count: number | null;
  summary_label: SoilReportText;
  /** The first three findings in report order. */
  top_findings: SoilReportTopFinding[];
  more_count: number;
  can_create: boolean;
  /** Only on the Crop Timeline's summary; null without an earlier report. */
  changes?: SoilReportChanges | null;
}

/** Finalize's report: built after the assessment was saved, or failed. */
export interface SoilReportFinalize {
  status: "ready" | "failed";
  id: number | null;
  message: SoilReportText | null;
  summary: SoilReportSummary;
}

/** One saved answer as the report used it. */
export interface SoilReportAnswer {
  category: string;
  label: SoilReportText;
  value: SoilReportText;
  option_ids: number[];
  image_key: string | null;
  image_url: string | null;
  image_missing: boolean;
}

/** A product that can be used for a treatment; quantities are never given. */
export interface SoilReportProduct {
  id: number;
  name: SoilReportText;
  image_url: string | null;
  image_missing: boolean;
}

type SoilReportTreatmentContentKey =
  | "description"
  | "benefits"
  | "application_guidance"
  | "precautions"
  | "expected_improvement";

/**
 * `recommended`: part of the plan. `information_only`: needs a soil test
 * first; shown with a warning, never in the plan.
 */
export type SoilReportAdvisory = "recommended" | "information_only";

/** A treatment described in full, under the first finding that uses it. */
export interface SoilReportTreatment {
  reference: false;
  treatment_id: number;
  slug: string;
  name: SoilReportText;
  type: string;
  type_label: SoilReportText;
  timing: { application_timing: string; application_days: number | null };
  plan_key: string;
  timing_label: SoilReportText;
  timing_date_label: SoilReportText | null;
  requires_soil_test: boolean;
  requires_expert_review: boolean;
  expert_review_label: SoilReportText | null;
  advisory: SoilReportAdvisory;
  advisory_label: SoilReportText;
  /** "Do not use this without a soil test…"; null for recommended ones. */
  warning: SoilReportText | null;
  /** The details toggle of an information-only treatment with full content. */
  details_title: SoilReportText | null;
  /**
   * An information-only treatment from a report built before v2: only the
   * short description was kept. Update report rebuilds it in full.
   */
  details_unavailable: boolean;
  /** The products heading of an information-only treatment with products. */
  fertilizer_title: SoilReportText | null;
  /** @deprecated Use `advisory === "information_only"`. */
  locked?: boolean;
  /** @deprecated Use `warning`. */
  locked_notice?: SoilReportText | null;
  content: { short_description: SoilReportContentText } & Partial<
    Record<SoilReportTreatmentContentKey, SoilReportContentText>
  >;
  image_urls: string[];
  missing_images_count: number;
  fertilizer_options: SoilReportProduct[];
  products_note: SoilReportText | null;
  owner_finding_index: number;
  helps_problem_ids: number[];
  for_problems_label: SoilReportText;
}

/** A treatment already described under another finding (its owner). */
export interface SoilReportTreatmentReference {
  reference: true;
  treatment_id: number;
  name: SoilReportText;
  timing_label: SoilReportText;
  owner_index: number;
  owner_name: SoilReportText;
}

export type SoilReportTreatmentEntry =
  SoilReportTreatment | SoilReportTreatmentReference;

export interface SoilReportTreatmentGroup {
  recommendation_type: string;
  label: SoilReportText;
  help: SoilReportText;
  items: SoilReportTreatmentEntry[];
}

/** The answer options that made the report show a finding. */
export interface SoilReportSupportingOption {
  id: number;
  category: string;
  category_label: SoilReportText;
  name: SoilReportText;
  image_url: string | null;
  image_missing: boolean;
}

export interface SoilReportFinding {
  index: number;
  soil_problem_id: number;
  slug: string;
  name: SoilReportText;
  type: string;
  type_label: SoilReportText;
  priority: "low" | "medium" | "high" | "critical";
  priority_label: SoilReportText;
  evidence: SoilReportEvidence;
  evidence_label: SoilReportText;
  evidence_all: SoilReportEvidence[];
  matched_rules: {
    id: number;
    version: number;
    evidence: SoilReportEvidence;
  }[];
  supporting_options: SoilReportSupportingOption[];
  content: Record<
    | "short_description"
    | "possible_causes"
    | "crop_impact"
    | "identification_signs"
    | "confirmation_guidance",
    SoilReportContentText
  >;
  image_url: string | null;
  image_missing: boolean;
  treatments_count: number;
  treatment_groups: SoilReportTreatmentGroup[];
  no_treatments_notice: SoilReportText | null;
}

export interface SoilReportPlanItem {
  treatment_id: number;
  name: SoilReportText;
  timing_label: SoilReportText;
  timing_date_label: SoilReportText | null;
  for_problems_label: SoilReportText;
}

/** One "plan by time" column, e.g. Before sowing; information-only treatments are left out. */
export interface SoilReportPlanColumn {
  key: string;
  label: SoilReportText;
  items: SoilReportPlanItem[];
}

/** Compared with the earlier report of the same area. */
export interface SoilReportComparison {
  report_id: number;
  assessment_id: number;
  since: string;
  since_label: SoilReportText;
  title: SoilReportText;
  labels: Record<"added" | "removed" | "still", SoilReportText>;
  added: SoilReportProblemName[];
  removed: SoilReportProblemName[];
  still: SoilReportProblemName[];
}

/**
 * The current version of one saved assessment's soil report. Update report
 * rebuilds it from the same answers as a new version (new `id`, `revision`).
 */
export interface SoilReport {
  id: number;
  assessment_id: number;
  basis: string;
  engine_version: string;
  title: SoilReportText;
  generated_at: string;
  generated_at_label: SoilReportText;
  revision: number;
  /** "Updated on … · version 2"; null for the first version. */
  updated_label: SoilReportText | null;
  can_regenerate: boolean;
  regenerate_texts: Record<
    "button" | "confirm_title" | "confirm_text" | "hint",
    SoilReportText
  >;
  assessed_at: string;
  assessed_at_label: SoilReportText;
  assessed_at_time_label: SoilReportText;
  area_scope: "farm" | "crop_area";
  area_label: SoilReportText;
  is_latest: boolean;
  /** For an older report: the newest assessment of the same area. */
  latest_report: { assessment_id: number; report_id: number | null } | null;
  older_notice: SoilReportText | null;
  /** `locked` counts the information-only treatments. */
  counts: { findings: number; treatments: number; locked: number };
  /** The label of `counts.locked`: "Need a soil test first". */
  locked_label: SoilReportText;
  summary_label: SoilReportText;
  basis_note: SoilReportText;
  answers: SoilReportAnswer[];
  comparison: SoilReportComparison | null;
  missing_categories: string[];
  missing_notice: SoilReportText | null;
  no_findings: { title: SoilReportText; text: SoilReportText } | null;
  findings: SoilReportFinding[];
  /** Keyed by treatment id; the same cards as the owner items. */
  treatments: Record<string, SoilReportTreatment>;
  plan: SoilReportPlanColumn[];
  plan_note: SoilReportText;
  treatments_available: boolean;
  not_checked: { title: SoilReportText; text: SoilReportText };
  /** Shown with Upload soil test report. */
  soil_test_cta: { text: SoilReportText };
  disclaimer: SoilReportText;
}

/** Finalize from the Crop Timeline: also the timeline's activity change. */
export interface SoilAssessmentFinalizeData
  extends ActivityMutationData, SoilAssessmentSaved {}

/** The texts and photos of one sowing method; empty texts are null. */
export interface SowingMethodDetails {
  description: string | null;
  advantages: string | null;
  disadvantages: string | null;
  suitable_conditions: string | null;
  resource_requirements: string | null;
  economic_considerations: string | null;
  important_considerations: string | null;
  /** Every photo, the cover first. */
  images: string[];
}

/** One method in the Sowing / Planting Method picker, in the request locale. */
export interface SowingMethodOption {
  code: string;
  title: string | null;
  /** The title in the other language; null when it is missing or the same. */
  other_title: string | null;
  short_description: string | null;
  /** The cover photo; null when the method has none. */
  image_url: string | null;
  /** False: listed but not selectable, with the reason in `unavailable_label`. */
  available: boolean;
  unavailable_label: string | null;
  details: SowingMethodDetails;
}

/** The Sowing / Planting Method smart action for one activity. */
export interface SowingMethodSmartAction {
  /** Sent back with Save; it changes whenever the saved method changes. */
  revision: string;
  permissions: { can_edit: boolean; read_only_message: string | null };
  /** The crop's saved method; null when none is saved. */
  selected: SowingMethodOption | null;
  /** Every published method, in the master order. */
  methods: SowingMethodOption[];
  /**
   * Saved plans made for this method, as action labels (e.g. "Field Layout &
   * Spacing"). A different method removes them, so the dialog asks first.
   */
  dependent_plans: string[];
}

/** Save from the Crop Timeline: the activity change plus the refreshed payload. */
export interface SowingMethodSaveData extends ActivityMutationData {
  sowing_method: SowingMethodSmartAction;
  /** Plans the method change removed, as action labels; the farmer saves them again. */
  removed_plans: string[];
}

/** Layout values in canonical units: metres and counts, or a choice. */
export type FieldLayoutConfiguration = Record<string, number | string>;

/**
 * One editable value of a layout, from the layout registry. `min` and `max`
 * are canonical (metres or a count); the form converts them for display.
 */
export interface FieldLayoutField {
  key: string;
  label: string;
  /** The label in the other language. */
  label_alt: string;
  type: "number" | "integer" | "select";
  canonical_unit: "m" | "count" | "%" | "count/m" | "count/m2" | null;
  display_unit: "cm" | "m" | "count" | "%" | "count/m" | "count/m2" | null;
  unit_label: string | null;
  required: boolean;
  /** Required, and shown, only while these other values match. */
  required_when: Record<string, string> | null;
  default: string | number | null;
  scope: "master" | "farmer";
  farmer_editable: boolean;
  editable: boolean;
  storage_unit: "m" | "count" | "%" | "count/m" | "count/m2" | null;
  step: number | null;
  help_text: string | null;
  label_variants: Record<string, Record<string, string>>;
  min: number | null;
  max: number | null;
  choices: { value: string; label: string }[];
}

/** One master layout the farmer can pick, with its recommended values. */
export interface FieldLayoutOption {
  id: number;
  layout_type: string;
  title: string | null;
  title_alt: string | null;
  description: string | null;
  important_considerations: string | null;
  reference_note: string | null;
  /** Where it is meant for, e.g. "Polyhouse · Hydroponics"; null for an ordinary field. */
  environment_label: string | null;
  is_method_specific: boolean;
  /** False only for a saved plan's layout that no longer fits the crop. */
  is_available: boolean;
  unavailable_label: string | null;
  configuration: FieldLayoutConfiguration;
  fields: FieldLayoutField[];
  preview_group:
    "rows" | "grid" | "beds" | "supports" | "units" | "random" | "manual";
  summary_label: string;
}

export interface FieldLayoutCalculation {
  status: "estimated" | "manual_required" | "insufficient_data";
  result_type: string;
  values: Record<string, number | null>;
  area_sqm: string | null;
  calculation_version: number;
  effective_area_sqm?: string | null;
  assumptions?: string[];
  warnings?: string[];
}

/** The server's estimate: a preview, or the saved plan's. */
export interface FieldLayoutEstimate {
  calculation_result: FieldLayoutCalculation;
  summary_label: string;
  estimate_label: string;
  estimate_note: string | null;
  warning_labels?: string[];
}

/** The crop's saved plan, and whether the crop changed since (`is_stale`). */
export interface FieldLayoutPlan extends FieldLayoutEstimate {
  id: number;
  crop_field_layout_id: number | null;
  layout_type: string;
  layout_title: string | null;
  configuration: FieldLayoutConfiguration;
  notes: string | null;
  revision: number;
  is_customized: boolean;
  is_stale: boolean;
  stale_reasons: string[];
  /** The admin changed or retired the layout since; the plan is unchanged. */
  template_changed: boolean;
  saved_at_label: string;
}

/** The Field Layout & Spacing smart action for one activity. */
export interface FieldLayoutSmartAction {
  permissions: { can_edit: boolean; read_only_message: string | null };
  requires_sowing_method: boolean;
  sowing_method: {
    code: string;
    title: string | null;
    title_alt: string | null;
    is_available: boolean;
  } | null;
  /** The activity that opens Sowing / Planting Method; null when none does. */
  sowing_method_activity_id: number | null;
  /** In API order; method-specific layouts first. */
  layouts: FieldLayoutOption[];
  plan: FieldLayoutPlan | null;
  /** Why there are no layouts, when a method is saved but none fits. */
  empty_reason: string | null;
  notes_max_length: number;
}

/** What Preview and Save send; `revision` is 0 before the first save. */
export interface FieldLayoutInput {
  crop_field_layout_id: number;
  configuration: FieldLayoutConfiguration;
}

export interface FieldLayoutSaveInput extends FieldLayoutInput {
  notes: string | null;
  revision: number;
}

/** Save from the Crop Timeline: the activity change plus the refreshed payload. */
export interface FieldLayoutSaveData extends ActivityMutationData {
  field_layout: FieldLayoutSmartAction;
}

/** One page of history rows (one question, full assessments, or soil test reports). */
export interface SoilHistoryPage<Row> {
  items: Row[];
  current_page: number;
  last_page: number;
  total: number;
}

/** A code with its display label, e.g. a unit ("kg_ha", "kg/ha") or a reporting basis. */
export interface SoilTestOption {
  code: string;
  label: string;
}

/**
 * One lab parameter from the backend registry. `units` lists the allowed units
 * (the default first); a `unitless` parameter (pH) has none and no unit choice.
 * `icon` is an icon key, `symbol` a letter badge such as "N".
 */
export interface SoilTestParameter {
  code: string;
  label: string;
  other_label: string;
  short_label: string;
  other_short_label: string;
  group: "primary" | "more";
  icon: string | null;
  symbol: string | null;
  unitless: boolean;
  units: SoilTestOption[];
  default_unit: string | null;
  basis_options: SoilTestOption[];
  max: number;
  max_decimals: number;
}

/**
 * One saved result, exactly as the report states it. `display_value` is the
 * reported text ("7.4", "< 0.1", "Trace"); there is no rating.
 */
export interface SoilTestResult {
  code: string;
  label: string;
  other_label: string;
  short_label: string;
  other_short_label: string;
  group: "primary" | "more";
  reported_value: string;
  display_value: string;
  numeric_value: string | null;
  qualifier: "eq" | "lt" | "lte" | "gt" | "gte" | "approx" | null;
  unit_code: string | null;
  unit_label: string | null;
  reporting_basis: string | null;
  basis_label: string | null;
  test_method: string | null;
}

/** A report page or file, read through the signed-in file route. */
export interface SoilTestFile {
  id: string;
  name: string;
  mime_type: string | null;
  size: number | null;
  kind: "image" | "pdf" | "other";
}

/** Automatic reading of uploaded reports. The provider is never named. */
export interface SoilTestOcrSettings {
  enabled: boolean;
  max_pages: number;
  max_images: number;
  max_file_size_mb: number;
  supported_mime_types: string[];
  /** The upload screen notice while reading is on; null when it is off. */
  notice: string | null;
}

export type SoilTestExtractionStatus =
  | "not_requested"
  | "pending"
  | "processing"
  | "review_required"
  | "completed"
  | "failed";

/** The reading of a report, as every report summary carries it. */
export interface SoilTestExtractionSummary {
  status: SoilTestExtractionStatus;
  status_label: string;
  attempt_id: string | null;
  /** Why the report is not read (`not_requested` only), e.g. "too_many_pages". */
  reason: string | null;
  reason_label: string | null;
  /** "Read values from report" is allowed for this report. */
  can_start: boolean;
}

/** A code with the API's message, e.g. a warning or a candidate issue. */
export interface SoilTestExtractionMessage {
  code: string;
  message: string;
}

/** One value read from the report, waiting for the farmer's check. */
export interface SoilTestExtractionCandidate {
  parameter_code: string;
  /** Null when it could not be read: the field stays blank. */
  reported_value: string | null;
  qualifier: SoilTestResult["qualifier"];
  /** "unitless" for pH; null when no allowed unit was printed ("Unit not known"). */
  unit_code: string | null;
  reporting_basis: string | null;
  test_method: string | null;
  reading_status: "clear" | "ambiguous" | "unreadable";
  issues: SoilTestExtractionMessage[];
  source: { file_id: string; page: number | null; text: string | null };
}

/** Report details read from the report; any of them may be missing. */
export interface SoilTestExtractionMetadata {
  test_date: string | null;
  sample_collected_at: string | null;
  laboratory_name: string | null;
  report_number: string | null;
  sample_reference: string | null;
  sample_depth_from_cm: number | null;
  sample_depth_to_cm: number | null;
}

/** The reading state the dialog polls. Values are listed only while they wait for review. */
export interface SoilTestExtractionState {
  soil_test_id: number;
  status: SoilTestExtractionStatus;
  status_label: string;
  attempt_id: string | null;
  /** Sent back with Verify & Save; a newer change of the report is a 409. */
  report_revision: string;
  attempts: number;
  candidate_count: number;
  metadata: SoilTestExtractionMetadata | null;
  candidates: SoilTestExtractionCandidate[];
  /** Parameter codes the report does not have. */
  not_reported: string[];
  warnings: SoilTestExtractionMessage[];
  error: SoilTestExtractionMessage | null;
  can_retry: boolean;
  can_review: boolean;
  can_enter_manually: boolean;
}

/** A reading started on request (202): the report waits in the queue. */
export interface SoilTestExtractionStart {
  soil_test_id: number;
  attempt_id: string | null;
  status: SoilTestExtractionStatus;
}

/** Verify & Save: only filled values, keyed by parameter code. Blank details are null. */
export interface SoilTestExtractionConfirmRequest {
  attempt_id: string;
  report_revision: string;
  confirmed: true;
  confirm_shared_correction: boolean;
  metadata: {
    test_date: string | null;
    sample_collected_at: string | null;
    laboratory_name: string | null;
    report_number: string | null;
  };
  results: Record<string, SoilTestResultInput>;
}

/** A soil test report as a summary: the report shown in the dialog and each history item. */
export interface SoilTestReportSummary {
  id: number;
  source_key: "current_crop" | "farm" | "previous_crop";
  source_label: string;
  other_source_label: string;
  /** The crop the report was saved on; null for a farm report. */
  crop_label: string | null;
  test_date: string | null;
  /** Null when the report has no test date; it is never the upload date. */
  test_date_label: string | null;
  date_known: boolean;
  saved_date_label: string;
  area_scope: "farm" | "crop_area" | "unknown";
  area_label: string;
  other_area_label: string;
  laboratory_name: string | null;
  applicability: "applicable" | "uncertain";
  applicability_note: string;
  /** A farm report or another crop's report, also shown for other crops. */
  is_shared: boolean;
  is_displayed: boolean;
  files: SoilTestFile[];
  files_count: number;
  results_count: number;
  primary_results: SoilTestResult[];
  has_more_results: boolean;
  extraction: SoilTestExtractionSummary;
  /** "farmer_confirmed" while values the farmer checked stand; never an admin review. */
  confirmation_status: "farmer_confirmed" | null;
  /** "Checked by you", from the API; null for manual or unconfirmed reports. */
  confirmation_label: string | null;
}

/** One report in full, for All Results, report details and corrections. */
export interface SoilTestReportDetail extends SoilTestReportSummary {
  report_number: string | null;
  sample_reference: string | null;
  sample_collected_at: string | null;
  sample_collected_label: string | null;
  sample_depth_from_cm: string | null;
  sample_depth_to_cm: string | null;
  notes: string | null;
  results: SoilTestResult[];
  /** Sent back as `expected_updated_at` when results change; a newer change is a 409. */
  updated_at: string;
  can_edit_results: boolean;
  /** A shared report: a correction must be confirmed. */
  needs_shared_confirmation: boolean;
}

/** The Soil Test dialog payload for one activity. Labels are display-ready. */
export interface SoilTestSmartAction {
  activity: { id: number; title: string | null };
  subtitle: string;
  context: {
    activity_title: string | null;
    crop_label: string | null;
    farm_label: string;
    area_label: string | null;
  };
  permissions: {
    can_add_report: boolean;
    can_edit_results: boolean;
    read_only_reason: string | null;
  };
  has_reports: boolean;
  history_available: boolean;
  /** The report shown now (this crop's, or an applicable farm report); null when none. */
  displayed_report: SoilTestReportSummary | null;
  banner: { tone: "success"; text: string; other_text: string } | null;
  parameters: SoilTestParameter[];
  upload_limits: {
    mime_types: string[];
    extensions: string[];
    max_files: number;
    max_file_kb: number;
  };
  ocr: SoilTestOcrSettings;
  /** The report whose reading the dialog resumes when it opens; opening never starts one. */
  resumable_report_id: number | null;
}

/** Every Soil Test write: the activity change, the refreshed payload and the saved report. */
export interface SoilTestSaveData extends ActivityMutationData {
  soil_test: SoilTestSmartAction;
  report: SoilTestReportDetail;
}

/** One result to save, keyed by parameter code. Missing values are never sent. */
export interface SoilTestResultInput {
  reported_value: string;
  unit_code: string | null;
  reporting_basis: string | null;
  test_method: string | null;
}

/** Optional details of a new report; every field may be left out. */
export interface SoilTestCreateInput {
  test_date?: string;
  laboratory_name?: string;
  results?: Record<string, SoilTestResultInput>;
}

/** A correction: listed results are saved, `{ remove: true }` deletes one, unlisted ones stay. */
export interface SoilTestResultsInput {
  results: Record<string, SoilTestResultInput | { remove: true }>;
  expected_updated_at: string;
  confirm_shared_correction: boolean;
}

export type SoilTestHistoryFilter = "all" | "farm" | "crop";

export interface RescheduleInput {
  start_date?: string;
  end_date?: string;
  reset?: boolean;
}

export interface NoteInput {
  note: string;
  note_date: string;
}
