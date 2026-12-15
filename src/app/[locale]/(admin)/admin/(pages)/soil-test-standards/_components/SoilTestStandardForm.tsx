"use client";

import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import { CheckLineIcon } from "@/icons";
import { saveSoilTestStandard } from "@/actions/admin/soilTestStandards";
import type { ActionResult } from "@/types/api";
import type {
  SoilTestStandard,
  SoilTestStandardFormValues,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";
import StandardBasicFields from "./StandardBasicFields";
import StandardRegionScope from "./StandardRegionScope";
import StandardRangesCard from "./StandardRangesCard";
import StandardNutrientLink from "./StandardNutrientLink";
import StandardSourceFields from "./StandardSourceFields";
import StandardPublication from "./StandardPublication";
import StandardSummary from "./StandardSummary";
import { useLeaveGuard } from "./useLeaveGuard";
import {
  activeConflict,
  formDefaults,
  formErrorPath,
  scientificChange,
  toPayload,
} from "./standardForm";
import { loadImpact, type ImpactState } from "./StandardImpactSummary";

const LIST = "/admin/soil-test-standards";

/** Brings the first field the API rejected into view. */
function scrollToFirstError(form: HTMLFormElement | null) {
  requestAnimationFrame(() => {
    const target =
      form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error]') ??
      form?.querySelector<HTMLElement>('[role="alert"]');
    target?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (target?.matches("input, select, textarea"))
      target.focus({ preventScroll: true });
  });
}

export default function SoilTestStandardForm({
  standard,
  options,
  activeStandards,
}: {
  standard: SoilTestStandard | null;
  options: SoilTestStandardOptions;
  activeStandards: SoilTestStandard[];
}) {
  const t = useTranslations("soilTestStandards"),
    router = useRouter();
  const form = useForm<SoilTestStandardFormValues>({
    defaultValues: formDefaults(standard),
  });
  const {
    control,
    getValues,
    setError,
    clearErrors,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
  } = form;
  /** The last saved state: Verified and Active come back from the API. */
  const [saved, setSaved] = useState(standard);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [leaving, setLeaving] = useState(false);
  const [saving, setSaving] = useState(false);
  /** A scientific save of a verified or active standard waits for this confirm. */
  const [confirming, setConfirming] = useState<{
    values: SoilTestStandardFormValues;
    impact: ImpactState;
  } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = isSubmitting || saving || leaving;
  const guard = useLeaveGuard(isDirty && !busy);
  // Re-render when the fields of the conflict preview change.
  useWatch({
    control,
    name: ["parameter_code", "test_method", "region_scope", "region_ids"],
  });
  const conflictCode = activeConflict(
    getValues(),
    activeStandards,
    saved?.id ?? null,
  );

  function showFailure(result: ActionResult<SoilTestStandard>) {
    const unplaced: string[] = [];
    for (const [key, messages] of Object.entries(result.errors ?? {})) {
      const path = formErrorPath(key);
      if (path) setError(path, { type: "server", message: messages.join(" ") });
      else unplaced.push(...messages);
    }
    const message = result.message || t("feedback.failed");
    setError("root.server", { message: unplaced.join(" ") || message });
    toast.error(message);
    scrollToFirstError(formRef.current);
  }

  /** Saving resets Verified and Active, so ask first; the impact loads meanwhile. */
  function submit(values: SoilTestStandardFormValues) {
    if (
      saved &&
      (saved.is_verified || saved.is_active) &&
      scientificChange(dirtyFields)
    ) {
      setConfirming({ values, impact: { status: "loading" } });
      void loadImpact(saved.id).then((impact) =>
        setConfirming((current) =>
          current?.values === values ? { values, impact } : current,
        ),
      );
      return;
    }
    return save(values);
  }

  async function save(values: SoilTestStandardFormValues) {
    clearErrors();
    setWarnings([]);
    setSaving(true);
    try {
      const result = await saveSoilTestStandard(
        saved?.id ?? null,
        toPayload(values, saved === null),
      );
      if (!result.success || !result.data) return showFailure(result);
      const message = result.message || t("feedback.saved");
      const unverified = saved?.is_verified && !result.data.is_verified;
      toast.success(
        unverified ? `${message} ${t("form.reverification")}` : message,
      );
      const apiWarnings = result.data.warnings ?? [];
      if (apiWarnings.length)
        toast(apiWarnings.join("\n"), { duration: 10000 });
      if (saved === null) {
        setLeaving(true);
        reset(values);
        router.replace(`${LIST}/${result.data.id}/edit`);
        return;
      }
      setSaved(result.data);
      setWarnings(apiWarnings);
      reset(formDefaults(result.data));
      router.refresh();
    } catch {
      setError("root.server", { message: t("feedback.failed") });
      toast.error(t("feedback.failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void handleSubmit(submit)(event)}
      noValidate
      aria-busy={busy}
      className="space-y-5"
    >
      {errors.root?.server?.message && (
        <p
          role="alert"
          className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-lg p-4 text-sm"
        >
          {errors.root.server.message}
        </p>
      )}
      {warnings.length > 0 && (
        <div
          role="status"
          className="bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300 rounded-lg p-4 text-sm"
        >
          <p className="font-semibold">{t("form.warningsTitle")}</p>
          <ul className="mt-1 list-disc space-y-1 ps-5">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-4">
        <div className="min-w-0 space-y-5 xl:col-span-3">
          <StandardBasicFields
            form={form}
            options={options}
            savedCode={saved?.code ?? null}
            busy={busy}
          />
          <StandardRegionScope
            form={form}
            options={options}
            conflictCode={conflictCode}
            busy={busy}
          />
          <StandardRangesCard form={form} options={options} busy={busy} />
          <StandardNutrientLink form={form} options={options} busy={busy} />
          <StandardSourceFields form={form} options={options} busy={busy} />
          <StandardPublication
            verified={saved?.is_verified ?? false}
            active={saved?.is_active ?? false}
          />
        </div>
        <aside className="min-w-0 xl:sticky xl:top-24">
          <StandardSummary
            control={control}
            options={options}
            savedCode={saved?.code ?? null}
            conflictCode={conflictCode}
          />
        </aside>
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => guard.leave(LIST)}
          className="h-10 rounded-lg border border-gray-300 bg-white px-5 text-sm font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          {t("cancel")}
        </button>
        <button
          type="submit"
          disabled={busy}
          className="bg-brand-500 hover:bg-brand-600 inline-flex h-10 items-center gap-2 rounded-lg px-5 text-sm font-semibold text-white disabled:opacity-50"
        >
          <CheckLineIcon aria-hidden="true" className="size-5" />
          {t(busy ? "form.saving" : "form.save")}
        </button>
      </div>
      {confirming && (
        <ProductConfirmDialog
          title={t("form.scientificTitle")}
          description={t("form.scientificReset")}
          confirmLabel={t("form.save")}
          busy={busy}
          confirmDisabled={confirming.impact.status === "loading"}
          onClose={() => setConfirming(null)}
          onConfirm={() => {
            if (confirming.impact.status === "loading") return;
            setConfirming(null);
            void save(confirming.values);
          }}
        >
          {confirming.impact.status === "loading" ? (
            <p
              role="status"
              className="text-sm text-gray-600 dark:text-gray-400"
            >
              {t("impact.loading")}
            </p>
          ) : confirming.impact.status === "failed" ? (
            <p
              role="alert"
              className="text-warning-700 dark:text-warning-300 text-sm"
            >
              {t("impact.failed")}
            </p>
          ) : confirming.impact.impact.recommendations > 0 ? (
            <p className="text-sm leading-6 text-gray-600 dark:text-gray-400">
              {t("form.scientificImpact", {
                count: confirming.impact.impact.recommendations,
              })}
            </p>
          ) : null}
        </ProductConfirmDialog>
      )}
      {guard.confirming && (
        <ProductConfirmDialog
          title={t("form.leaveTitle")}
          description={t("form.leave")}
          confirmLabel={t("form.leaveAction")}
          destructive
          onClose={guard.stay}
          onConfirm={guard.discard}
        />
      )}
    </form>
  );
}
