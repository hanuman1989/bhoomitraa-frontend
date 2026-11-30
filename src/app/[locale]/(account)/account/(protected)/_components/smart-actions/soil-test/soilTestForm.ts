import type {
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
