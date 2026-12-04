"use client";
import { startTransition, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  getFieldLayoutSmartAction,
  previewFieldLayout,
  saveFieldLayout,
} from "@/actions/account/farm-crop-timeline";
import type {
  ActivityMutationData,
  FieldLayoutEstimate,
  FieldLayoutSmartAction,
} from "@/types/account/cropTimeline";
import type { EstimateState } from "../../../../_components/smart-actions/field-layout-spacing/FieldLayoutPreview";
import {
  formValues,
  layoutConfiguration,
  sameValues,
  valueProblems,
  type LayoutValues,
} from "../../../../_components/smart-actions/field-layout-spacing/fieldLayoutForm";

/** Waits this long after the last change before asking the server for an estimate. */
const PREVIEW_DELAY_MS = 500;

/** The chosen layout and its values; `base` is what they were when the layout was opened. */
interface LayoutForm {
  layoutId: number | null;
  values: LayoutValues;
  base: LayoutValues;
  notes: string;
}

/** An estimate and the exact layout and values it describes. */
interface KeyedEstimate {
  key: string;
  estimate: FieldLayoutEstimate | null;
  errors: Record<string, string>;
}

/** A failed save, shown beside the buttons. `reload`: the saved plan or the choices changed. */
export interface FieldLayoutProblem {
  message: string;
  reload: boolean;
}

const estimateKey = (layoutId: number, configuration: object) =>
  JSON.stringify([layoutId, configuration]);

/** `configuration.row_spacing_m` errors as `{ row_spacing_m: message }`. */
function configurationErrors(errors?: Record<string, string[]>) {
  return Object.fromEntries(
    Object.entries(errors ?? {})
      .filter(([key]) => key.startsWith("configuration."))
      .map(([key, messages]) => [
        key.slice("configuration.".length),
        messages[0],
      ]),
  );
}

/** The form as saved: the plan's layout and values, or nothing picked yet. */
function savedForm(data: FieldLayoutSmartAction): LayoutForm {
  const plan = data.plan;
  const layout = data.layouts.find(
    (item) => item.id === plan?.crop_field_layout_id,
  );
  const values =
    plan && layout ? formValues(layout.fields, plan.configuration) : {};
  return {
    layoutId: layout?.id ?? null,
    values,
    base: values,
    notes: plan?.notes ?? "",
  };
}

/** The saved plan's own estimate, so opening the dialog asks the server for nothing more. */
function savedEstimate(data: FieldLayoutSmartAction): KeyedEstimate | null {
  const plan = data.plan;
  const layout = data.layouts.find(
    (item) => item.id === plan?.crop_field_layout_id,
  );
  if (!plan || !layout) return null;
  const configuration = layoutConfiguration(
    layout.fields,
    formValues(layout.fields, plan.configuration),
  );
  return {
    key: estimateKey(layout.id, configuration),
    estimate: plan,
    errors: {},
  };
}

/**
 * Loads Field Layout & Spacing for an activity, keeps the farmer's layout,
 * values and notes, previews the estimate after each valid change and saves
 * the plan. A failed save keeps everything on screen; nothing is claimed as
 * saved.
 */
export function useFieldLayout(
  activityId: number,
  onSaved: (result: ActivityMutationData) => void,
) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const [data, setData] = useState<FieldLayoutSmartAction | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState<LayoutForm>({
    layoutId: null,
    values: {},
    base: {},
    notes: "",
  });
  const [estimate, setEstimate] = useState<KeyedEstimate | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<FieldLayoutProblem | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  /** Shows a payload from the server: the saved plan's layout, values and estimate. */
  function show(payload: FieldLayoutSmartAction) {
    setData(payload);
    setForm(savedForm(payload));
    setEstimate(savedEstimate(payload));
  }

  // Loads on open, on Retry and on Reload. A late answer for an old request is ignored.
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      setLoadError("");
      try {
        const result = await getFieldLayoutSmartAction(activityId);
        if (!active) return;
        if (result.success && result.data) {
          setData(result.data);
          setForm(savedForm(result.data));
          setEstimate(savedEstimate(result.data));
        } else setLoadError(result.message || t("loadFailed"));
      } catch {
        if (active) setLoadError(t("loadFailed"));
      }
    });
    return () => {
      active = false;
    };
  }, [activityId, attempt, t]);

  const layout =
    data?.layouts.find((item) => item.id === form.layoutId) ?? null;
  const valid =
    layout !== null &&
    Object.keys(valueProblems(layout.fields, form.values)).length === 0;
  const configuration = layout
    ? layoutConfiguration(layout.fields, form.values)
    : {};
  const key = layout && valid ? estimateKey(layout.id, configuration) : null;
  const saved = data ? savedForm(data) : null;
  /** Something differs from the saved plan (or a layout is picked when none is saved). */
  const changed =
    saved !== null &&
    form.layoutId !== null &&
    (form.layoutId !== saved.layoutId ||
      !sameValues(form.values, saved.values) ||
      form.notes !== saved.notes);
  /** The values were edited since this layout was opened; switching layouts would lose them. */
  const edited = !sameValues(form.values, form.base);
  // A plan that needs a review can be saved again as it is, once checked.
  const canSave = Boolean(
    data?.permissions.can_edit &&
    layout?.is_available &&
    valid &&
    (changed || data.plan?.is_stale),
  );

  // Asks for an estimate a moment after the last valid change; older answers are ignored.
  const estimatedKey = estimate?.key;
  useEffect(() => {
    if (key === null || key === estimatedKey) return;
    let active = true;
    const timer = setTimeout(() => {
      const [layoutId, values] = JSON.parse(key);
      previewFieldLayout(activityId, {
        crop_field_layout_id: layoutId,
        configuration: values,
      })
        .then((result) => {
          if (active)
            setEstimate({
              key,
              estimate: result.success ? (result.data ?? null) : null,
              errors: configurationErrors(result.errors),
            });
        })
        .catch(() => {
          if (active) setEstimate({ key, estimate: null, errors: {} });
        });
    }, PREVIEW_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activityId, key, estimatedKey]);

  const current = key !== null && estimate?.key === key ? estimate : null;
  const estimateState: EstimateState = !layout
    ? "choose"
    : !valid || Object.keys(current?.errors ?? {}).length > 0
      ? "invalid"
      : !current
        ? "updating"
        : current.estimate
          ? "ready"
          : "failed";

  /** Opens another layout with its recommended values; the previous layout's values are dropped. */
  function choose(layoutId: number) {
    const next = data?.layouts.find((item) => item.id === layoutId);
    if (!next || layoutId === form.layoutId) return;
    const values = formValues(next.fields, next.configuration);
    setForm((now) => ({ ...now, layoutId, values, base: values }));
    setServerErrors({});
  }

  function setValue(field: string, value: string) {
    if (layout?.fields.find((item) => item.key === field)?.editable === false)
      return;
    setForm((now) => ({ ...now, values: { ...now.values, [field]: value } }));
    setServerErrors((now) => {
      const rest = { ...now };
      delete rest[field];
      return rest;
    });
  }

  function reset() {
    if (!layout) return;
    setForm((now) => {
      const values = formValues(layout.fields, layout.configuration);
      for (const field of layout.fields) {
        if (field.editable === false)
          values[field.key] = now.values[field.key] ?? "";
      }
      return { ...now, values };
    });
    setServerErrors({});
  }

  function reload() {
    setProblem(null);
    setServerErrors({});
    setData(null);
    setAttempt((count) => count + 1);
  }

  /** Saves the plan; true when it was saved. */
  async function save(): Promise<boolean> {
    if (!data || !layout || saving) return false;
    setSaving(true);
    setProblem(null);
    setServerErrors({});
    try {
      const result = await saveFieldLayout(activityId, {
        crop_field_layout_id: layout.id,
        configuration,
        notes: form.notes.trim() || null,
        revision: data.plan?.revision ?? 0,
      });
      if (!result.success || !result.data) {
        const errors = result.errors ?? {};
        const fieldErrors = configurationErrors(errors);
        const choiceError = (errors.sowing_method ??
          errors.crop_field_layout_id)?.[0];
        setServerErrors(fieldErrors);
        setProblem({
          message: errors.reload
            ? `${t("conflict")} ${result.message}`
            : (choiceError ??
              (Object.keys(fieldErrors).length > 0
                ? t("fixValues")
                : result.message || t("saveFailed"))),
          reload: Boolean(errors.reload || choiceError),
        });
        return false;
      }
      // The timeline applies the activity change: status, Used chip and tools remaining.
      onSaved(result.data);
      show(result.data.field_layout);
      toast.success(result.message || t("savedToast"));
      return true;
    } catch {
      setProblem({ message: t("saveFailed"), reload: false });
      return false;
    } finally {
      setSaving(false);
    }
  }

  return {
    data,
    loadError,
    form,
    estimate: current?.estimate ?? null,
    estimateState,
    serverErrors: { ...current?.errors, ...serverErrors },
    saving,
    problem,
    changed,
    edited,
    canSave,
    choose,
    setValue,
    setNotes: (notes: string) => setForm((now) => ({ ...now, notes })),
    reset,
    reload,
    save,
  };
}
