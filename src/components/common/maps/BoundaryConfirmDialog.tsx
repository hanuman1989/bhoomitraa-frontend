"use client";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Description,
} from "@headlessui/react";
import { useTranslations } from "next-intl";
export default function BoundaryConfirmDialog({
  title,
  description,
  onConfirm,
  onClose,
  confirmLabel,
  busyLabel,
  busy = false,
  danger = false,
  alternativeLabel,
  onAlternative,
}: {
  title: string;
  description: string;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
  confirmLabel?: string;
  busyLabel?: string;
  busy?: boolean;
  danger?: boolean;
  alternativeLabel?: string;
  onAlternative?: () => void;
}) {
  const t = useTranslations("farmerFarms");
  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      className="relative z-99999"
    >
      <DialogBackdrop className="fixed inset-0 bg-gray-950/45" />
      <div className="fixed inset-0 flex items-center justify-center p-5">
        <DialogPanel
          className="shadow-theme-xl w-full max-w-md rounded-2xl bg-white p-6 dark:bg-gray-900"
          aria-busy={busy}
        >
          <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
          <Description className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            {description}
          </Description>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              data-autofocus
              disabled={busy}
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-5 py-2.5 disabled:opacity-50 dark:border-gray-600"
            >
              {t("cancel")}
            </button>
            {onAlternative && (
              <button
                type="button"
                disabled={busy}
                onClick={onAlternative}
                className="border-success-600 text-success-700 dark:text-success-300 rounded-xl border px-5 py-2.5 font-semibold disabled:opacity-50"
              >
                {alternativeLabel}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className={`${danger ? "bg-error-600 hover:bg-error-700 focus-visible:outline-error-600" : "bg-success-700 hover:bg-success-800 focus-visible:outline-success-600"} inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60`}
            >
              {busy && (
                <span
                  aria-hidden="true"
                  className="size-4 animate-spin rounded-full border-2 border-current border-e-transparent"
                />
              )}
              {busy
                ? (busyLabel ?? t("saving"))
                : (confirmLabel ?? t("confirmAction"))}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
