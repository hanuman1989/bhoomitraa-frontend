"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import { useModal } from "@/hooks/useModal";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import { CheckLineIcon } from "@/icons";
import {
  loadRecommendationVarieties,
  saveFertilizerRecommendation,
} from "@/actions/admin/fertilizerRecommendations";
import type { ActionResult } from "@/types/api";
import type {
  FertilizerRecommendation,
  FertilizerRecommendationFormValues,
  FertilizerRecommendationOptions,
  NamedRecord,
} from "@/types/admin/fertilizerRecommendation";
import RecommendationBasics from "./RecommendationBasics";
import RecommendationApplicability, {
  type VarietyLoad,
} from "./RecommendationApplicability";
import NutrientRecommendations from "./NutrientRecommendations";
import RecommendationPublication from "./RecommendationPublication";
import RecommendationSummary from "./RecommendationSummary";
import {
  formDefaults,
  formErrorPath,
  scientificKey,
  toPayload,
  withSaved,
} from "./recommendationForm";

const LIST = "/admin/fertilizer-recommendations";

/** Brings the first invalid field into view. */
function scrollToFirstError(form: HTMLFormElement | null) {
  requestAnimationFrame(() => {
    const target =
      form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error]') ??
      form?.querySelector<HTMLElement>('[role="alert"]:not(:empty)');
    target?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (target?.matches("input, select, textarea"))
      target.focus({ preventScroll: true });
  });
}

export default function FertilizerRecommendationForm({
  recommendation,
  options,
  initialVarieties,
}: {
  recommendation: FertilizerRecommendation | null;
  options: FertilizerRecommendationOptions;
  /** The active varieties of the saved crop; empty on create. */
  initialVarieties: NamedRecord[];
}) {
  const t = useTranslations("fertilizerRecommendations"),
    router = useRouter(),
    leaveDialog = useModal();
  /** The record being edited; null on create. */
  const saved = recommendation;
  const form = useForm<FertilizerRecommendationFormValues>({
    defaultValues: formDefaults(recommendation),
  });
  const {
    control,
    setValue,
    setError,
    clearErrors,
    reset,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = form;
  const values = useWatch({ control }) as FertilizerRecommendationFormValues;
  const [varieties, setVarieties] = useState(
    withSaved(initialVarieties, recommendation?.varieties),
  );
  const [varietyLoad, setVarietyLoad] = useState<VarietyLoad>({
    state: "ready",
  });
  const varietyRequest = useRef(0);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = isSubmitting || saving || leaving;
  const savedCrop = saved ? String(saved.crop.id) : "";
  const crops = withSaved(options.crops, saved ? [saved.crop] : []);
  const seasons = withSaved(options.seasons, saved?.seasons);
  const states = withSaved(options.states, saved?.regions);
  const willReset =
    !!saved &&
    (saved.is_verified || saved.is_active) &&
    scientificKey(values) !== scientificKey(formDefaults(saved));

  useEffect(() => {
    if (!isDirty || busy) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, busy]);

  /** Varieties belong to a crop: a new crop clears the picks and loads its list. */
  async function loadVarieties(cropId: string) {
    const request = ++varietyRequest.current;
    const keep = cropId === savedCrop ? saved?.varieties : [];
    setVarieties(withSaved([], keep));
    if (!cropId) return setVarietyLoad({ state: "ready" });
    setVarietyLoad({ state: "loading" });
    try {
      const result = await loadRecommendationVarieties(Number(cropId));
      if (request !== varietyRequest.current) return;
      if (!result.success || !result.data)
        return setVarietyLoad({
          state: "failed",
          message: result.message || t("feedback.varietiesFailed"),
        });
      setVarieties(withSaved(result.data, keep));
      setVarietyLoad({ state: "ready" });
    } catch {
      if (request === varietyRequest.current)
        setVarietyLoad({
          state: "failed",
          message: t("feedback.varietiesFailed"),
        });
    }
  }
  function changeCrop(cropId: string) {
    setValue("crop_variety_ids", [], { shouldDirty: true });
    clearErrors("crop_variety_ids");
    void loadVarieties(cropId);
  }

  function showFailure(result: ActionResult<FertilizerRecommendation>) {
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

  async function save(formValues: FertilizerRecommendationFormValues) {
    clearErrors();
    setSaving(true);
    try {
      const result = await saveFertilizerRecommendation(
        saved?.id ?? null,
        toPayload(formValues, options),
      );
      if (!result.success || !result.data) return showFailure(result);
      const message = result.message || t("feedback.saved");
      const wasPublished = saved && (saved.is_verified || saved.is_active);
      const flagsReset =
        wasPublished && !result.data.is_verified && !result.data.is_active;
      toast.success(flagsReset ? `${message} ${t("feedback.reset")}` : message);
      // Back to the list; clearing the dirty state lets the page leave quietly.
      setLeaving(true);
      reset(formValues);
      router.push(LIST);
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
      onSubmit={(event) =>
        void handleSubmit(save, () => scrollToFirstError(formRef.current))(
          event,
        )
      }
      noValidate
      aria-busy={busy}
      className="space-y-5"
    >
      {form.formState.errors.root?.server?.message && (
        <p
          role="alert"
          className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-lg p-4 text-sm"
        >
          {form.formState.errors.root.server.message}
        </p>
      )}
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <RecommendationBasics
            form={form}
            crops={crops}
            irrigationConditions={options.irrigation_conditions}
            busy={busy}
            onCropChange={changeCrop}
          />
          <RecommendationApplicability
            form={form}
            options={options}
            varieties={varieties}
            seasons={seasons}
            states={states}
            varietyLoad={varietyLoad}
            onRetryVarieties={() => void loadVarieties(values.crop_id)}
            busy={busy}
          />
          <NutrientRecommendations form={form} options={options} busy={busy} />
          <RecommendationPublication
            verified={saved?.is_verified ?? false}
            active={saved?.is_active ?? false}
            willReset={willReset}
          />
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                isDirty ? leaveDialog.openModal() : router.push(LIST)
              }
              className="h-11 rounded-lg border border-gray-300 bg-white px-5 text-sm font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="bg-brand-500 hover:bg-brand-600 inline-flex h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              <CheckLineIcon aria-hidden="true" className="size-5" />
              {t(busy ? "form.saving" : "form.save")}
            </button>
          </div>
        </div>
        <aside className="min-w-0 xl:sticky xl:top-24">
          <RecommendationSummary
            values={values}
            options={options}
            crops={crops}
            varieties={varieties}
            seasons={seasons}
            states={states}
          />
        </aside>
      </div>
      {leaveDialog.isOpen && (
        <ProductConfirmDialog
          title={t("form.leaveTitle")}
          description={t("form.leave")}
          confirmLabel={t("form.leaveAction")}
          destructive
          onClose={leaveDialog.closeModal}
          onConfirm={() => {
            leaveDialog.closeModal();
            setLeaving(true);
            router.push(LIST);
          }}
        />
      )}
    </form>
  );
}
