"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import { CheckCircleIcon, CloseLineIcon, ErrorIcon } from "@/icons";
import { bulkSoilProblemRules } from "@/actions/admin/soilProblemRules";
import type { BulkAction, BulkResult } from "@/types/admin/soilProblemRule";

const actions: BulkAction[] = ["verify", "activate", "deactivate", "outdated"];

export default function SoilProblemRuleBulkBar({
  selected,
  onFinished,
}: {
  selected: number[];
  onFinished: () => void;
}) {
  const t = useTranslations("soilProblemRules.bulk"),
    saving = useRef(false);
  const [pending, setPending] = useState<BulkAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BulkResult | null>(null);

  async function run(action: BulkAction) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      const response = await bulkSoilProblemRules(action, selected);
      if (!response.success || !response.data) {
        toast.error(response.message || t("failed"));
        return;
      }
      setResult(response.data);
      toast.success(response.message || t("finished"));
      setPending(null);
      onFinished();
    } catch {
      toast.error(t("failed"));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="mb-4 space-y-3">
      <div
        role="region"
        aria-label={t("label")}
        className="flex flex-wrap items-center gap-3 rounded-xl bg-gray-900 p-3 text-white dark:bg-gray-800"
      >
        <span className="me-auto text-sm font-semibold">
          {t("selected", { count: selected.length })}
        </span>
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            disabled={!selected.length || busy}
            onClick={() => setPending(action)}
            className="min-h-10 rounded-lg border border-white/20 px-3 text-sm font-medium hover:bg-white/10 disabled:opacity-40"
          >
            {t(`actions.${action}`)}
          </button>
        ))}
      </div>

      {result && (
        <div
          role="status"
          className="rounded-xl border border-gray-200 bg-white p-4 text-sm dark:border-gray-800 dark:bg-gray-900"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold text-gray-900 dark:text-white">
              {t("summary", result.totals)}
            </p>
            <button
              type="button"
              aria-label={t("dismiss")}
              onClick={() => setResult(null)}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <CloseLineIcon aria-hidden="true" className="size-4" />
            </button>
          </div>
          <ul className="mt-2 space-y-1">
            {result.results.map((item) => (
              <li
                key={item.id}
                className={`flex items-start gap-2 ${item.ok ? "text-success-700 dark:text-success-400" : "text-error-600 dark:text-error-400"}`}
              >
                {item.ok ? (
                  <CheckCircleIcon
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0"
                  />
                ) : (
                  <ErrorIcon
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0"
                  />
                )}
                <span>
                  {t(item.ok ? "rowOk" : "rowFailed", {
                    id: item.id,
                    message: item.message,
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pending && (
        <ProductConfirmDialog
          title={t(`confirmTitle.${pending}`)}
          description={t("confirmText", {
            count: selected.length,
            ids: selected.map((id) => `#${id}`).join(", "),
          })}
          confirmLabel={t(`actions.${pending}`)}
          destructive={pending === "outdated" || pending === "deactivate"}
          busy={busy}
          onClose={() => {
            if (!saving.current) setPending(null);
          }}
          onConfirm={() => void run(pending)}
        />
      )}
    </div>
  );
}
