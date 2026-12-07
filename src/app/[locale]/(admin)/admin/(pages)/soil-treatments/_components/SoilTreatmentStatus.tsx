"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import Switch from "@/components/admin/form/switch/Switch";
import { updateTreatmentStatus } from "@/actions/admin/soilTreatments";
import type { SoilTreatmentListItem } from "@/types/admin/soilTreatment";

export default function SoilTreatmentStatus({
  record,
}: {
  record: SoilTreatmentListItem;
}) {
  const t = useTranslations("soilTreatments"),
    saving = useRef(false);
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState("");
  const blocked =
    !record.is_active &&
    (record.verification_status !== "verified" ||
      record.setup_status !== "completed");
  async function change(active: boolean) {
    if (saving.current || blocked) return;
    saving.current = true;
    setBusy(true);
    setFailure("");
    try {
      const result = await updateTreatmentStatus(
        record.id,
        active,
        record.expected_updated_at,
      );
      if (!result.success) {
        const message = result.message || t("feedback.actionFailed");
        setFailure(message);
        toast.error(message);
        return;
      }
      toast.success(result.message || t("feedback.statusSaved"));
    } catch {
      setFailure(t("feedback.actionFailed"));
      toast.error(t("feedback.actionFailed"));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <div aria-busy={busy} className="space-y-2">
      <Switch
        checked={record.is_active}
        disabled={busy || blocked}
        onChange={(active) => void change(active)}
        label={
          <span className="sr-only">
            {t("statusFor", { name: record.name ?? record.slug })}:{" "}
            {record.is_active_label}
          </span>
        }
      />
      {blocked && (
        <p className="max-w-40 text-xs text-gray-500 dark:text-gray-400">
          {t("verificationRequired")}
        </p>
      )}
      {failure && (
        <p
          role="alert"
          className="text-error-600 dark:text-error-400 max-w-48 text-xs"
        >
          {failure}
        </p>
      )}
    </div>
  );
}
