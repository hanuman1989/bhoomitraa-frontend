"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Description,
} from "@headlessui/react";
import { useTranslations } from "next-intl";
import { getFertilizerRecommendation } from "@/actions/admin/fertilizerRecommendations";
import { CloseLineIcon } from "@/icons";
import type { FertilizerRecommendation } from "@/types/admin/fertilizerRecommendation";
import FertilizerRecommendationDetails from "./FertilizerRecommendationDetails";

export default function FertilizerRecommendationDetailsDialog({
  id,
  onClose,
}: {
  id: number;
  onClose: () => void;
}) {
  const t = useTranslations("fertilizerRecommendations");
  const [record, setRecord] = useState<FertilizerRecommendation | null>(null),
    [failure, setFailure] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void getFertilizerRecommendation(id)
      .then((result) => {
        if (!active) return;
        if (result.success && result.data) setRecord(result.data);
        else setFailure(result.message || t("feedback.loadFailed"));
      })
      .catch(() => {
        if (active) setFailure(t("feedback.loadFailed"));
      });
    return () => {
      active = false;
    };
  }, [id, attempt, t]);
  return (
    <Dialog open onClose={onClose} className="relative z-99999">
      <DialogBackdrop className="fixed inset-0 bg-gray-950/50 backdrop-blur-sm" />
      <div className="fixed inset-0 overflow-y-auto p-4 sm:p-6">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="shadow-theme-xl w-full max-w-5xl space-y-5 rounded-2xl bg-white p-5 sm:p-6 dark:bg-gray-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <DialogTitle className="text-xl font-semibold text-gray-900 dark:text-white">
                  {t("form.viewTitle")}
                </DialogTitle>
                <Description className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {t("form.viewDescription")}
                </Description>
              </div>
              <button
                type="button"
                data-autofocus
                onClick={onClose}
                aria-label={t("close")}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
              >
                <CloseLineIcon aria-hidden="true" className="size-5" />
              </button>
            </div>
            {record ? (
              <FertilizerRecommendationDetails recommendation={record} />
            ) : failure ? (
              <div>
                <p
                  role="alert"
                  className="text-error-600 dark:text-error-400 text-sm"
                >
                  {failure}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFailure("");
                    setAttempt((value) => value + 1);
                  }}
                  className="text-brand-500 mt-3 text-sm"
                >
                  {t("retry")}
                </button>
              </div>
            ) : (
              <p
                role="status"
                className="py-8 text-center text-sm text-gray-500 dark:text-gray-400"
              >
                {t("loading")}
              </p>
            )}
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
