import type {
  SoilTestExtractionCandidate,
  SoilTestExtractionConfirmRequest,
  SoilTestExtractionMetadata,
  SoilTestParameter,
  SoilTestReportDetail,
  SoilTestResultInput,
  SoilTestResultsInput,
} from "@/types/account/cropTimeline";

/** One parameter row of the results form. "" means not filled, or not written on the report. */
export interface ResultDraft {
  /** What the report says, as typed: "7.4", "< 0.1", "Trace". */
  value: string;
  unit: string;
  /** A `basis_options` code. */
  basis: string;
  /** A `method_options` code, or the method as the report writes it. */
  method: string;
}

export type ResultDrafts = Record<string, ResultDraft>;

const isFilled = (draft: ResultDraft | undefined) =>
  (draft?.value.trim() ?? "") !== "";

/** One value as sent. A basis or method not written on the report is left out, never guessed. */
function toInput(draft: ResultDraft): SoilTestResultInput {
  const method = draft.method.trim();
  return {
    reported_value: draft.value.trim(),
    unit_code: draft.unit || null,
    ...(draft.basis ? { reporting_basis: draft.basis } : {}),
    ...(method ? { test_method: method } : {}),
  };
}

/** A blank form: no values, and each unit set to the parameter's default, shown to the farmer. */
export function blankDrafts(parameters: SoilTestParameter[]): ResultDrafts {
  return Object.fromEntries(
    parameters.map((parameter) => [
      parameter.code,
      { value: "", unit: parameter.default_unit ?? "", basis: "", method: "" },
    ]),
  );
}

/**
 * The form for correcting a report: each saved value, unit, basis and method
 * exactly as reported. A saved result without a unit stays "Unit not known".
 */
export function draftsFromReport(
  parameters: SoilTestParameter[],
  report: SoilTestReportDetail,
): ResultDrafts {
  const drafts = blankDrafts(parameters);
  for (const result of report.results) {
    if (!drafts[result.code]) continue;
    drafts[result.code] = {
      value: result.reported_value,
      unit: result.unit_code === "unitless" ? "" : (result.unit_code ?? ""),
      basis: result.reporting_basis ?? "",
      method: result.test_method ?? "",
    };
  }
  return drafts;
}

/**
 * The review form: each value read from the report with its unit, basis and
 * method as read, to check and edit. A unit the reading did not find stays
 * "Unit not known", and a value it could not read stays blank. Parameters it
 * did not read stay blank too.
 */
export function draftsFromReading(
  parameters: SoilTestParameter[],
  candidates: SoilTestExtractionCandidate[],
): ResultDrafts {
  const drafts = blankDrafts(parameters);
  for (const candidate of candidates) {
    if (!drafts[candidate.parameter_code]) continue;
    drafts[candidate.parameter_code] = {
      value: candidate.reported_value ?? "",
      unit:
        candidate.unit_code === "unitless" ? "" : (candidate.unit_code ?? ""),
      basis: candidate.reporting_basis ?? "",
      method: candidate.test_method ?? "",
    };
  }
  return drafts;
}

export function filledCount(drafts: ResultDrafts): number {
  return Object.values(drafts).filter(isFilled).length;
}

/** Whether an additional parameter has a value, so its section opens. */
export function hasMoreValues(
  parameters: SoilTestParameter[],
  drafts: ResultDrafts,
): boolean {
  return parameters.some(
    (parameter) =>
      parameter.group === "more" && isFilled(drafts[parameter.code]),
  );
}

/** The results of a new report: only filled parameters. Blank ones are never sent, never as 0. */
export function newResults(
  drafts: ResultDrafts,
): Record<string, SoilTestResultInput> {
  return Object.fromEntries(
    Object.entries(drafts)
      .filter(([, draft]) => isFilled(draft))
      .map(([code, draft]) => [code, toInput(draft)]),
  );
}

/**
 * What Confirm & Save sends for a saved report: the whole reviewed form, so
 * every filled value is confirmed with its details, and `remove` for a saved
 * value the farmer cleared (`removed` lists them, to confirm first). Blank
 * parameters are never sent, never as 0.
 */
export function reviewedResults(
  initial: ResultDrafts,
  drafts: ResultDrafts,
): { results: SoilTestResultsInput["results"]; removed: string[] } {
  const results: SoilTestResultsInput["results"] = newResults(drafts);
  const removed = Object.keys(initial).filter(
    (code) => isFilled(initial[code]) && !isFilled(drafts[code]),
  );
  for (const code of removed) results[code] = { remove: true };
  return { results, removed };
}

const sameDraft = (first: ResultDraft, second: ResultDraft) =>
  first.value.trim() === second.value.trim() &&
  first.unit === second.unit &&
  first.basis === second.basis &&
  first.method.trim() === second.method.trim();

/** Whether a value, or the details of a value, differ from where the form started: something to lose on leaving. */
export function hasChanges(initial: ResultDrafts, drafts: ResultDrafts) {
  return Object.entries(drafts).some(([code, draft]) => {
    const before = initial[code];
    if (!before) return isFilled(draft);
    return (isFilled(draft) || isFilled(before)) && !sameDraft(draft, before);
  });
}

/** The report details of the review form, as typed. "" means blank. */
export interface ReportDetailsDraft {
  testDate: string;
  sampleDate: string;
  laboratory: string;
  reportNumber: string;
}

/** The details read from the report; blank where the reading found none. */
export function detailsFromReading(
  metadata: SoilTestExtractionMetadata | null,
): ReportDetailsDraft {
  return {
    testDate: metadata?.test_date ?? "",
    sampleDate: metadata?.sample_collected_at ?? "",
    laboratory: metadata?.laboratory_name ?? "",
    reportNumber: metadata?.report_number ?? "",
  };
}

/** What Verify & Save sends: a blank detail is null, so the report keeps what it has. */
export function detailsInput(
  details: ReportDetailsDraft,
): SoilTestExtractionConfirmRequest["metadata"] {
  const filled = (text: string) => text.trim() || null;
  const metadata = {
    test_date: filled(details.testDate),
    sample_collected_at: filled(details.sampleDate),
    laboratory_name: filled(details.laboratory),
    report_number: filled(details.reportNumber),
  };
  return Object.values(metadata).some((value) => value !== null)
    ? metadata
    : undefined;
}

/** 422 errors keyed `metadata.<field>` → the first message per detail field. */
export function detailsErrors(
  errors: Record<string, string[]> | undefined,
): Partial<Record<keyof ReportDetailsDraft, string>> {
  const message = (key: string) => errors?.[`metadata.${key}`]?.[0];
  return {
    testDate: message("test_date"),
    sampleDate: message("sample_collected_at"),
    laboratory: message("laboratory_name"),
    reportNumber: message("report_number"),
  };
}

/** 422 errors keyed `results.<code>.<field>` → the first message per parameter code. */
export function resultErrors(
  errors: Record<string, string[]> | undefined,
): Record<string, string> {
  const byCode: Record<string, string> = {};
  for (const [key, messages] of Object.entries(errors ?? {})) {
    const code = /^results\.([a-z_]+)\./.exec(key)?.[1];
    if (code && !byCode[code]) byCode[code] = messages[0];
  }
  return byCode;
}
