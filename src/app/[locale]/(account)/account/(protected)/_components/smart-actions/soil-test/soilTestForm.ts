import type {
  SoilTestExtractionCandidate,
  SoilTestExtractionConfirmRequest,
  SoilTestExtractionMetadata,
  SoilTestParameter,
  SoilTestReportDetail,
  SoilTestResultInput,
  SoilTestResultsInput,
} from "@/types/account/cropTimeline";

/** One parameter row of the results form. "" means not filled, or not known. */
export interface ResultDraft {
  /** What the report says, as typed: "7.4", "< 0.1", "Trace". */
  value: string;
  unit: string;
  basis: string;
  /** Kept from a saved result so a correction does not drop it; not edited here. */
  method: string;
}

export type ResultDrafts = Record<string, ResultDraft>;

const isFilled = (draft: ResultDraft | undefined) =>
  (draft?.value.trim() ?? "") !== "";

const toInput = (draft: ResultDraft): SoilTestResultInput => ({
  reported_value: draft.value.trim(),
  unit_code: draft.unit || null,
  reporting_basis: draft.basis || null,
  test_method: draft.method || null,
});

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
 * The form for correcting a report: each saved value, unit and basis exactly
 * as reported. A saved result without a unit stays "Unit not known".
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
 * The review form: each value read from the report with its unit and basis
 * as read. A unit the reading did not find stays "Unit not known", and a value
 * it could not read stays blank. Parameters it did not read stay blank too.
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
 * What a correction sends: filled parameters that changed, and `remove` for a
 * saved value the farmer cleared (`removed` lists them, to confirm first).
 * Untouched parameters are not sent, so the report keeps them.
 */
export function changedResults(
  initial: ResultDrafts,
  drafts: ResultDrafts,
): { results: SoilTestResultsInput["results"]; removed: string[] } {
  const results: SoilTestResultsInput["results"] = {};
  const removed: string[] = [];
  for (const [code, draft] of Object.entries(drafts)) {
    const before = initial[code];
    if (isFilled(draft)) {
      const changed =
        !before ||
        draft.value.trim() !== before.value.trim() ||
        draft.unit !== before.unit ||
        draft.basis !== before.basis;
      if (changed) results[code] = toInput(draft);
    } else if (isFilled(before)) {
      results[code] = { remove: true };
      removed.push(code);
    }
  }
  return { results, removed };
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
  return {
    test_date: filled(details.testDate),
    sample_collected_at: filled(details.sampleDate),
    laboratory_name: filled(details.laboratory),
    report_number: filled(details.reportNumber),
  };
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
