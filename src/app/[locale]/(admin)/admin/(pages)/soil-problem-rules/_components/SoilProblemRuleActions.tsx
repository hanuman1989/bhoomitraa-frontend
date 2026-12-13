"use client";

import { useRef, useState } from "react";
import {
  Description,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from "@headlessui/react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import Tooltip from "@/components/common/Tooltip";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import TextArea from "@/components/admin/form/input/TextArea";
import Label from "@/components/admin/form/Label";
import {
  CheckCircleIcon,
  CloseLineIcon,
  CopyIcon,
  MoreDotIcon,
  PencilIcon,
  TimeIcon,
  TrashBinIcon,
} from "@/icons";
import {
  deleteSoilProblemRule,
  setSoilProblemRuleVerification,
} from "@/actions/admin/soilProblemRules";
import type { ActionResult } from "@/types/api";
import type { SoilProblemRule } from "@/types/admin/soilProblemRule";
import { hasSoilTestConditions } from "./soilProblemRuleUtils";

type Confirm = "reject" | "outdated" | "delete";
const itemClass =
  "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm text-gray-700 data-focus:bg-brand-50 dark:text-gray-200 dark:data-focus:bg-gray-800";

export default function SoilProblemRuleActions({
  rule,
  onEdit,
  onDuplicate,
}: {
  rule: SoilProblemRule;
  onEdit: (rule: SoilProblemRule) => void;
  onDuplicate: (rule: SoilProblemRule) => void;
}) {
  const t = useTranslations("soilProblemRules.actions"),
    saving = useRef(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState("");
  const allowed = rule.permissions;
  // Duplicating would drop the soil-test conditions the builder cannot edit.
  const duplicateBlocked = hasSoilTestConditions(rule);
  const duplicateReasonId = `rule-${rule.id}-duplicate-reason`;
  const name = t("ruleName", {
    id: rule.id,
    name: rule.soil_problem.name ?? "",
  });

  async function run(action: () => Promise<ActionResult<unknown>>) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setFailure("");
    try {
      const result = await action();
      if (!result.success) {
        // Field errors carry the specific reason, e.g. "Add a knowledge source before verifying this rule."
        const message =
          Object.values(result.errors ?? {})
            .flat()
            .join(" ") ||
          result.message ||
          t("failed");
        setFailure(message);
        toast.error(message);
        return;
      }
      toast.success(result.message || t("done"));
      setConfirm(null);
    } catch {
      setFailure(t("failed"));
      toast.error(t("failed"));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  function open(next: Confirm) {
    setFailure("");
    setConfirm(next);
  }
  function close() {
    if (!saving.current) setConfirm(null);
  }

  return (
    <>
      <Menu>
        <Tooltip content={t("menu", { name })} side="start">
          <MenuButton
            aria-label={t("menu", { name })}
            disabled={busy}
            className="focus-visible:outline-brand-500 flex size-10 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 focus-visible:outline-2 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <MoreDotIcon aria-hidden="true" className="size-5" />
          </MenuButton>
        </Tooltip>
        <MenuItems
          anchor="bottom end"
          portal
          className="shadow-theme-lg z-99999 w-56 rounded-xl border border-gray-200 bg-white p-1 focus:outline-none dark:border-gray-700 dark:bg-gray-900"
        >
          {allowed.can_edit && (
            <MenuItem>
              <button
                type="button"
                className={itemClass}
                onClick={() => onEdit(rule)}
              >
                <PencilIcon aria-hidden="true" className="size-4" />
                {t("edit")}
              </button>
            </MenuItem>
          )}
          <MenuItem disabled={duplicateBlocked}>
            <button
              type="button"
              aria-describedby={
                duplicateBlocked ? duplicateReasonId : undefined
              }
              className={`${itemClass} data-disabled:cursor-not-allowed data-disabled:opacity-60`}
              onClick={() => {
                if (!duplicateBlocked) onDuplicate(rule);
              }}
            >
              <CopyIcon aria-hidden="true" className="size-4 shrink-0" />
              <span className="flex min-w-0 flex-col">
                {t("duplicate")}
                {duplicateBlocked && (
                  <span
                    id={duplicateReasonId}
                    className="text-theme-xs text-gray-500 dark:text-gray-400"
                  >
                    {t("duplicateUnavailable")}
                  </span>
                )}
              </span>
            </button>
          </MenuItem>
          {allowed.can_verify && (
            <MenuItem>
              <button
                type="button"
                className={itemClass}
                onClick={() =>
                  void run(() =>
                    setSoilProblemRuleVerification(rule.id, "verified"),
                  )
                }
              >
                <CheckCircleIcon aria-hidden="true" className="size-4" />
                {t("verify")}
              </button>
            </MenuItem>
          )}
          {allowed.can_verify && (
            <MenuItem>
              <button
                type="button"
                className={itemClass}
                onClick={() => open("reject")}
              >
                <CloseLineIcon aria-hidden="true" className="size-4" />
                {t("reject")}
              </button>
            </MenuItem>
          )}
          {allowed.can_mark_outdated && (
            <MenuItem>
              <button
                type="button"
                className={itemClass}
                onClick={() => open("outdated")}
              >
                <TimeIcon aria-hidden="true" className="size-4" />
                {t("outdated")}
              </button>
            </MenuItem>
          )}
          {allowed.can_delete && (
            <MenuItem>
              <button
                type="button"
                className={`${itemClass} text-error-600 dark:text-error-400`}
                onClick={() => open("delete")}
              >
                <TrashBinIcon aria-hidden="true" className="size-4" />
                {t("delete")}
              </button>
            </MenuItem>
          )}
        </MenuItems>
      </Menu>

      {confirm === "delete" && (
        <ProductConfirmDialog
          title={t("deleteTitle")}
          description={`${t("deleteText", { name })}${failure ? ` ${failure}` : ""}`}
          confirmLabel={t("delete")}
          destructive
          busy={busy}
          onClose={close}
          onConfirm={() => void run(() => deleteSoilProblemRule(rule.id))}
        />
      )}
      {(confirm === "reject" || confirm === "outdated") && (
        <ReasonDialog
          kind={confirm}
          name={name}
          busy={busy}
          failure={failure}
          onClose={close}
          onConfirm={(reason) =>
            void run(() =>
              setSoilProblemRuleVerification(
                rule.id,
                confirm === "reject" ? "rejected" : "outdated",
                reason,
              ),
            )
          }
        />
      )}
    </>
  );
}

/** Reject needs a reason; marking outdated takes an optional one. */
function ReasonDialog({
  kind,
  name,
  busy,
  failure,
  onClose,
  onConfirm,
}: {
  kind: "reject" | "outdated";
  name: string;
  busy: boolean;
  failure: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const t = useTranslations("soilProblemRules.actions");
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const error = missing ? t("reasonRequired") : failure;
  return (
    <Dialog open onClose={onClose} className="relative z-99999">
      <DialogBackdrop className="fixed inset-0 bg-gray-950/50 backdrop-blur-sm" />
      <div className="fixed inset-0 overflow-y-auto p-4">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel
            aria-busy={busy}
            className="shadow-theme-xl w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 dark:bg-gray-900"
          >
            <DialogTitle className="text-xl font-semibold text-gray-900 dark:text-white">
              {t(`${kind}Title`)}
            </DialogTitle>
            <Description className="text-sm text-gray-600 dark:text-gray-400">
              {t(`${kind}Text`, { name })}
            </Description>
            <div>
              <Label htmlFor="rule-reason">
                {t(kind === "reject" ? "reason" : "reasonOptional")}
              </Label>
              <TextArea
                id="rule-reason"
                rows={3}
                maxLength={1000}
                value={reason}
                placeholder=""
                disabled={busy}
                error={!!error}
                aria-describedby={error ? "rule-reason-error" : undefined}
                onChange={(value) => {
                  setReason(value);
                  setMissing(false);
                }}
              />
              {error && (
                <p
                  id="rule-reason-error"
                  role="alert"
                  className="text-error-600 dark:text-error-400 mt-1 text-xs"
                >
                  {error}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="h-10 rounded-lg border border-gray-300 px-4 text-sm text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (kind === "reject" && !reason.trim()) setMissing(true);
                  else onConfirm(reason);
                }}
                className="bg-error-600 hover:bg-error-700 h-10 rounded-lg px-4 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy ? t("saving") : t(kind)}
              </button>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
