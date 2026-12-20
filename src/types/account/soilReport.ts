/*
 * The farmer Soil Report: GET /account/crop-activities/{activity}/soil-report
 * and the timeline's `soil_report_summary`. Built live by Laravel in the
 * request language; every label, sentence and amount is display-ready.
 */

/** What the report is built from. */
export type SoilReportBasisCode = "both" | "test" | "assessment" | "none";

/** The only local mapping: a level's light becomes a colour and a shape. */
export type SoilLight = "red" | "amber" | "green";

export interface SoilReportDate {
  date: string;
  label: string;
}

/** Soil Assessment or Soil Test: done or not, and the date it counts from. */
export interface SoilReportEvidenceItem {
  done: boolean;
  id: number | null;
  date: string | null;
  label: string | null;
  /** `uploaded`: a report without a test date, dated by its upload. */
  date_source: "assessed" | "test_date" | "uploaded" | null;
}

export interface SoilReportEvidence {
  assessment: SoilReportEvidenceItem;
  soil_test: SoilReportEvidenceItem;
}

/** One "What to do" step. */
export interface SoilReportTodoItem {
  code: string;
  title: string;
  subtitle: string;
}

/** `null`: not known yet (e.g. no assessment, so no problems). */
export interface SoilReportSummaryCounts {
  problems: number | null;
  treatments: number | null;
  nutrients: number | null;
  test_values: number | null;
}

/**
 * The timeline card, on an activity with Soil Assessment or Soil Test. Sent
 * only with a completed assessment or confirmed test results: never `none`.
 */
export interface SoilReportSummary {
  basis: Exclude<SoilReportBasisCode, "none">;
  basis_label: string;
  sentence: string;
  evidence: SoilReportEvidence;
  counts: SoilReportSummaryCounts;
  first_action: SoilReportTodoItem | null;
  updated_at: SoilReportDate | null;
  report_route: string;
}

export interface SoilReportContext {
  crop_cycle_id: number;
  crop: string | null;
  variety: string | null;
  season: string | null;
  farm: string | null;
  place: string | null;
  area: string | null;
  area_unit: string | null;
  area_unit_label: string | null;
  area_hectares: string | null;
  area_reason: string | null;
}

export interface SoilLevel {
  code: string;
  label: string;
  light: SoilLight;
  range_label: string | null;
}

export interface SoilReportAnswer {
  field: string;
  question: string;
  answer: string;
}

export interface SoilReportAssessment {
  id: number;
  date: string;
  date_label: string;
  origin: string;
  answers: SoilReportAnswer[];
}

export type SoilReportValueState =
  | "rated"
  | "not_comparable"
  | "gap"
  | "qualitative"
  | "no_standard"
  | "not_tested";

export interface SoilReportParameter {
  code: string;
  label: string;
  short_label: string;
  value: string | null;
  unit_code: string | null;
  unit_label: string | null;
  reporting_basis: string | null;
  test_method: string | null;
  state: SoilReportValueState;
  state_label: string;
  reason: string | null;
  reason_label: string | null;
  /** Only when `state` is `rated`. */
  level: SoilLevel | null;
  standard_code: string | null;
}

export interface SoilReportSoilTest {
  id: number;
  test_date: string | null;
  date_label: string | null;
  laboratory_name: string | null;
  origin: string;
  parameters: SoilReportParameter[];
}

export interface SoilReportTreatment {
  id: number;
  name: string | null;
  short_description: string | null;
  type: string;
  role: string;
  role_label: string;
  timing: string;
  timing_label: string;
  timing_days: number | null;
  requires_soil_test: boolean;
  requires_expert_review: boolean;
  amount_note: "ask_expert" | null;
  amount_note_label: string | null;
}

export interface SoilReportProblem {
  id: number;
  name: string | null;
  priority: string;
  sort_order: number;
  /** "You said: …"; null when only the soil test found it. */
  from: string | null;
  evidence: string[];
  evidence_labels: string[];
  /** The soil test did not find it: a reason and no treatments. */
  ruled_out: boolean;
  reason: string | null;
  treatments: SoilReportTreatment[];
}

/** Another nutrient in the same product, e.g. N in DAP. */
export interface SoilReportAlso {
  code: string;
  short_label: string;
  content: string;
  content_unit: string;
  content_unit_label: string;
}

export interface SoilReportProduct {
  id: number;
  name: string | null;
  content: string;
  content_unit: string;
  content_unit_label: string;
  /** `ask_expert`: no amount (e.g. a liquid); `note` says why. */
  state: "ok" | "ask_expert";
  note: string | null;
  per_ha: string | null;
  for_field: string | null;
  /** The product's own amount units and their labels, e.g. "किलो" / "हेक्टेयर". */
  unit: string;
  unit_label: string;
  area_unit: string;
  area_unit_label: string;
  also: SoilReportAlso[];
}

export interface SoilReportNutrientBasis {
  code: "soil_test" | "general";
  reason: string | null;
  reason_label: string | null;
  parameter_code: string | null;
  standard_code: string | null;
  level: SoilLevel | null;
  same_standard_as_soil_test: boolean | null;
  label: string;
}

export interface SoilReportNutrient {
  code: string;
  label: string;
  short_label: string;
  /** `no_product`: an amount, but no listed product; `message` says so. */
  state: "ok" | "no_product";
  message: string | null;
  per_ha: string;
  /** Null when the crop area is unknown; `fertilizer.area_reason_label` says why. */
  for_field: string | null;
  unit: string;
  unit_label: string;
  area_unit: string;
  area_unit_label: string;
  basis: SoilReportNutrientBasis;
  products: SoilReportProduct[];
}

export interface SoilReportFertilizer {
  status: "ok" | "no_recommendation";
  message: string | null;
  recommendation_id: number | null;
  area_reason: string | null;
  area_reason_label: string | null;
  nutrients: SoilReportNutrient[];
}

export interface SoilReportQuantityBasis {
  nutrient_code: string;
  basis: string;
  standard_code: string | null;
  level: string | null;
  same_standard_as_soil_test: boolean | null;
  per_ha: string;
  unit: string;
  unit_label: string;
  area_unit: string;
  area_unit_label: string;
}

export interface SoilReportTechnicalRow {
  code: string;
  label: string;
  value: string | null;
  unit_label: string | null;
  method: string | null;
  standard_code: string | null;
  level: string | null;
  quantity_basis: SoilReportQuantityBasis[];
}

export interface SoilReport {
  context: SoilReportContext;
  basis: { code: SoilReportBasisCode; label: string; sentence: string };
  evidence: SoilReportEvidence;
  todo: SoilReportTodoItem[];
  assessment: SoilReportAssessment | null;
  soil_test: SoilReportSoilTest | null;
  problems: SoilReportProblem[];
  fertilizer: SoilReportFertilizer;
  technical: SoilReportTechnicalRow[];
  updated_at: SoilReportDate | null;
}
