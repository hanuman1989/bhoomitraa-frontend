"use client";

import { useMemo, useReducer, useRef, useState } from "react";
import {
  Description,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import Badge from "@/components/admin/ui/badge/Badge";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import { CloseLineIcon, MapLayersIcon } from "@/icons";
import {
  createSoilProblemRule,
  updateSoilProblemRule,
} from "@/actions/admin/soilProblemRules";
import type { ActionResult } from "@/types/api";
import type {
  RuleBuilderOptions,
  RuleDraft,
  SoilProblemRule,
} from "@/types/admin/soilProblemRule";
import RuleConditionBuilder from "./RuleConditionBuilder";
import RuleConditionPreview from "./RuleConditionPreview";
import RuleEvidenceField from "./RuleEvidenceField";
import RuleProblemField from "./RuleProblemField";
import RuleSourceFields from "./RuleSourceFields";
import RuleTryItPanel from "./RuleTryItPanel";
import SoilProblemRuleExpression from "./SoilProblemRuleExpression";
import {
  allowedEvidence,
  draftFromRule,
  draftReducer,
  emptyRuleErrors,
  expressionTokens,
  hasSoilTestConditions,
  placeRuleErrors,
  quickChecks,
  toRuleInput,
  verificationColor,
  type DraftAction,
  type RuleErrors,
} from "./soilProblemRuleUtils";

type Failure = { message: string; errors: RuleErrors };

export default function SoilProblemRuleDialog({
  rule: loadedRule,
  initialDraft,
  builder,
  onClose,
  onSaved,
}: {
  /** The rule being edited or duplicated; null when creating. */
  rule: SoilProblemRule | null;
  initialDraft: RuleDraft;
  builder: RuleBuilderOptions;
  onClose: () => void;
  onSaved: (message: string, created: boolean) => void;
}) {
  const t = useTranslations("soilProblemRules.dialog");
  const [rule, setRule] = useState(loadedRule);
  const [draft, dispatch] = useReducer(draftReducer, initialDraft);
  const [busy, setBusy] = useState(false),
    saving = useRef(false);
  const [attempted, setAttempted] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const optionsById = useMemo(
    () =>
      new Map(
        builder.categories.flatMap((category) =>
          category.options.map((option) => [option.id, option] as const),
        ),
      ),
    [builder],
  );
  const issues = quickChecks(draft, builder.limits);
  const tokens = expressionTokens(draft, optionsById);
  const evidence = builder.evidence_statuses.find(
    (option) => option.value === draft.evidence,
  );
  const errors = failure?.errors ?? emptyRuleErrors();
  const editing = draft.mode === "edit" && rule !== null;
  // Saving would drop the soil-test conditions, so these rules are view-only here.
  const readOnly = editing && hasSoilTestConditions(rule);
  const verified = editing && rule.verification_status === "verified";
  const inputType = builder.input_types.find(
    (type) => type.value === "assessment",
  );

  // Any change makes earlier server errors out of date.
  function update(action: DraftAction) {
    dispatch(action);
    setFailure(null);
  }
  function requestClose() {
    if (saving.current) return;
    if (draft.dirty && !readOnly) setConfirmDiscard(true);
    else onClose();
  }
  function fail(result: ActionResult<unknown>) {
    const message = result.message || t("saveFailed");
    setFailure({
      message,
      errors: placeRuleErrors(result.errors ?? {}, draft),
    });
    toast.error(message);
  }

  async function save() {
    if (saving.current || readOnly) return;
    setAttempted(true);
    if (issues.length || !draft.problem) return;
    saving.current = true;
    setBusy(true);
    setFailure(null);
    try {
      const input = toRuleInput(draft, draft.problem.id);
      if (draft.ruleId === null) {
        const result = await createSoilProblemRule(input);
        if (!result.success) return fail(result);
        onSaved(t("saved.created"), true);
        return;
      }
      const result = await updateSoilProblemRule(draft.ruleId, input);
      if (!result.success || !result.data) return fail(result);
      onSaved(t("saved.updated"), false);
    } catch {
      fail({ success: false, message: t("saveFailed") });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const title =
    draft.mode === "create" || !rule
      ? t("titleCreate")
      : draft.mode === "duplicate"
        ? t("titleDuplicate", { id: rule.id })
        : t("titleEdit", { id: rule.id });

  return (
    <Dialog open onClose={requestClose} className="relative z-99999">
      <DialogBackdrop className="fixed inset-0 bg-gray-950/50 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-2 sm:p-6">
        <DialogPanel
          aria-busy={busy}
          className="shadow-theme-xl flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white text-gray-900 dark:bg-gray-900 dark:text-white"
        >
          <header className="flex items-start gap-4 border-b border-gray-200 p-4 sm:p-5 dark:border-gray-700">
            <span className="bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300 hidden size-12 shrink-0 items-center justify-center rounded-xl sm:flex">
              <MapLayersIcon aria-hidden="true" className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-xl font-semibold">
                {title}
              </DialogTitle>
              <Description
                className={`mt-1 text-sm ${readOnly ? "text-warning-700 dark:text-warning-400 font-medium" : "text-gray-600 dark:text-gray-400"}`}
              >
                {t(readOnly ? "readOnly.note" : "description")}
              </Description>
              <StatusBadges rule={editing ? rule : null} builder={builder} />
            </div>
            <button
              type="button"
              aria-label={t("close")}
              onClick={requestClose}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
            >
              <CloseLineIcon aria-hidden="true" className="size-5" />
            </button>
          </header>

          {readOnly ? (
            <section
              aria-labelledby="rule-read-only-title"
              className="custom-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="rule-read-only-title" className="font-semibold">
                  {t("readOnly.rule")}
                </h3>
                <Badge size="sm" color="light">
                  {rule.input_type_label}
                </Badge>
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                {rule.soil_problem.name}
              </p>
              <SoilProblemRuleExpression tokens={rule.expression.tokens} />
            </section>
          ) : (
            <div className="custom-scrollbar min-h-0 flex-1 space-y-7 overflow-y-auto p-4 sm:p-5">
              <RuleProblemField
                problem={draft.problem}
                errors={[
                  ...errors.problem,
                  ...(attempted && !draft.problem
                    ? [t("issues.noProblem")]
                    : []),
                ]}
                disabled={busy}
                onChange={(problem) => update({ type: "setProblem", problem })}
              />

              <section aria-labelledby="rule-conditions-title">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 id="rule-conditions-title" className="font-semibold">
                    {t("conditions.title")}
                  </h3>
                  <Badge size="sm" color="light">
                    {t("conditions.inputType", {
                      type: inputType?.label ?? "",
                    })}
                  </Badge>
                </div>
                <RuleConditionBuilder
                  draft={draft}
                  categories={builder.categories}
                  optionsById={optionsById}
                  limits={builder.limits}
                  errors={errors}
                  disabled={busy}
                  dispatch={update}
                />
              </section>

              <RuleEvidenceField
                options={builder.evidence_statuses}
                value={draft.evidence}
                blocks={allowedEvidence(draft)}
                changed={draft.evidenceChanged}
                errors={errors.evidence}
                disabled={busy}
                onChange={(value) =>
                  update({ type: "setEvidence", evidence: value })
                }
              />

              <RuleConditionPreview
                tokens={tokens}
                problem={draft.problem}
                evidence={evidence}
              />

              <RuleTryItPanel
                draft={draft}
                optionsById={optionsById}
                problemName={draft.problem?.name ?? t("preview.problemEn")}
                evidenceLabel={evidence?.label ?? ""}
                dispatch={dispatch}
              />

              <RuleSourceFields
                source={draft.source}
                reference={draft.sourceReference}
                errors={errors.source}
                disabled={busy}
                onSourceChange={(source) =>
                  update({ type: "setSource", source })
                }
                onReferenceChange={(value) =>
                  update({ type: "setSourceReference", value })
                }
              />
            </div>
          )}

          <footer className="flex shrink-0 flex-wrap items-center gap-3 border-t border-gray-200 bg-gray-50 p-4 sm:px-5 dark:border-gray-700 dark:bg-gray-800/40">
            <div className="min-w-0 flex-1 basis-64 text-sm">
              {readOnly ? null : failure ? (
                <div
                  role="alert"
                  className="text-error-600 dark:text-error-400 space-y-1"
                >
                  <p className="font-medium">{failure.message}</p>
                  {failure.errors.general.map((message) => (
                    <p key={message}>{message}</p>
                  ))}
                </div>
              ) : attempted && issues.length ? (
                <ul
                  role="alert"
                  className="text-error-600 dark:text-error-400 list-disc space-y-0.5 ps-5"
                >
                  {issues.map((issue) => (
                    <li key={issue}>
                      {t(`issues.${issue}`, {
                        groups: builder.limits.max_groups,
                        perGroup: builder.limits.max_conditions_per_group,
                        total: builder.limits.max_conditions,
                      })}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-600 dark:text-gray-400">
                  {issues.length
                    ? t("issueCount", { count: issues.length })
                    : t(verified ? "savesVerified" : "savesPending")}
                </p>
              )}
            </div>
            <div className="ms-auto flex gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={requestClose}
                className="h-11 rounded-lg border border-gray-300 bg-white px-5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={busy || readOnly}
                onClick={() => void save()}
                className="bg-brand-500 hover:bg-brand-600 disabled:bg-brand-300 h-11 rounded-lg px-5 text-sm font-semibold text-white"
              >
                {busy ? t("saving") : t("save")}
              </button>
            </div>
          </footer>

          {confirmDiscard && (
            <ProductConfirmDialog
              title={t("discardTitle")}
              description={t("discardText")}
              confirmLabel={t("discard")}
              destructive
              onClose={() => setConfirmDiscard(false)}
              onConfirm={onClose}
            />
          )}
        </DialogPanel>
      </div>
    </Dialog>
  );
}

/** Shows the rule's current status, or the defaults for a new rule. */
function StatusBadges({
  rule,
  builder,
}: {
  rule: SoilProblemRule | null;
  builder: RuleBuilderOptions;
}) {
  const t = useTranslations("soilProblemRules");
  const pending = builder.verification_statuses.find(
    (status) => status.value === "pending",
  );
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <Badge
        size="sm"
        color={verificationColor(rule?.verification_status ?? "pending")}
      >
        {rule ? rule.verification_label : (pending?.label ?? "")}
      </Badge>
      <Badge size="sm" color={rule?.is_active ? "success" : "light"}>
        {t(rule?.is_active ? "active" : "inactive")}
      </Badge>
    </div>
  );
}
