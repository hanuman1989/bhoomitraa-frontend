"use client";
import { useTranslations } from "next-intl";
import type { SoilTestHistoryItem } from "@/types/account/cropTimeline";
import CropConfirmDialog from "../../../crops/_components/CropConfirmDialog";

/**
 * Confirms deleting a soil test report: which report (its date and counts),
 * that it is removed for good, and the API's warning when other crops use it.
 * While deleting, the dialog cannot be closed and Delete cannot be pressed again.
 */
export default function SoilTestDeleteConfirm({
  report,
  busy,
  onClose,
  onConfirm,
}: {
  report: SoilTestHistoryItem;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const tt = useTranslations("farmerCropTimeline");
  return (
    <CropConfirmDialog
      title={t("deleteTitle")}
      description={t("deleteText")}
      confirmLabel={t("delete")}
      cancelLabel={tt("confirm.cancel")}
      busy={busy}
      busyLabel={t("deleting")}
      danger
      onClose={onClose}
      onConfirm={() => {
        if (!busy) onConfirm();
      }}
    >
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        {t("deleteTitleOther")} {t("deleteTextOther")}
      </p>
      <div className="mt-4 rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-700">
        <p className="font-semibold text-gray-950 dark:text-white">
          {report.test_date_label ?? report.saved_date_label}
        </p>
        <p className="text-gray-600 dark:text-gray-300">
          {t("filesCount", { count: report.files_count })} ·{" "}
          {t("resultsCount", { count: report.results_count })}
        </p>
      </div>
      {report.delete_warning && (
        <p className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 mt-3 rounded-xl border p-3 text-sm">
          {report.delete_warning}
        </p>
      )}
    </CropConfirmDialog>
  );
}
