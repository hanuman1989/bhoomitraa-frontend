"use client";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { updateTreatmentVerification } from "@/actions/admin/soilTreatments";
import FilterSelect from "@/components/admin/common/FilterSelect";
import type {
  SoilTreatment,
  SoilTreatmentConfiguration,
} from "@/types/admin/soilTreatment";

export default function TreatmentVerification({
  treatment,
  configuration,
  disabled,
  onUpdated,
  onBusyChange,
}: {
  treatment: SoilTreatment;
  configuration: SoilTreatmentConfiguration;
  disabled: boolean;
  onUpdated: (record: SoilTreatment) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const t = useTranslations("soilTreatments"),
    saving = useRef(false);
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState("");
  const { register, handleSubmit } = useForm<{
    status: SoilTreatment["verification_status"];
  }>({ values: { status: treatment.verification_status } });
  async function submit({
    status,
  }: {
    status: SoilTreatment["verification_status"];
  }) {
    if (saving.current || disabled) return;
    saving.current = true;
    setBusy(true);
    onBusyChange(true);
    setFailure("");
    try {
      const result = await updateTreatmentVerification(
        treatment.id,
        status,
        treatment.expected_updated_at,
      );
      if (!result.success || !result.data) {
        const message = result.message || t("feedback.failed");
        setFailure(message);
        toast.error(message);
        return;
      }
      onUpdated(result.data);
      toast.success(result.message || t("feedback.saved"));
    } catch {
      setFailure(t("feedback.failed"));
      toast.error(t("feedback.failed"));
    } finally {
      saving.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  }
  if (!configuration.can_verify) return null;
  return (
    <form
      noValidate
      aria-busy={busy}
      onSubmit={(event) => void handleSubmit(submit)(event)}
      className="mt-4 space-y-3 border-t border-gray-200 pt-4 dark:border-gray-700"
    >
      <FilterSelect
        id="treatment-review-verification"
        label={t("fields.verification_status")}
        disabled={disabled || busy}
        {...register("status")}
      >
        {configuration.verification_statuses.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={
              option.value === "verified" &&
              !treatment.can_finalize &&
              treatment.verification_status !== "verified"
            }
          >
            {option.label}
          </option>
        ))}
      </FilterSelect>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {t("review.verificationHelp")}
      </p>
      {failure && (
        <p role="alert" className="text-error-600 dark:text-error-400 text-sm">
          {failure}
        </p>
      )}
      <button
        type="submit"
        disabled={disabled || busy}
        className="text-brand-600 dark:text-brand-300 h-9 rounded-lg border border-gray-300 px-3 text-sm font-medium disabled:opacity-50 dark:border-gray-700"
      >
        {t(busy ? "saving" : "review.saveVerification")}
      </button>
    </form>
  );
}
