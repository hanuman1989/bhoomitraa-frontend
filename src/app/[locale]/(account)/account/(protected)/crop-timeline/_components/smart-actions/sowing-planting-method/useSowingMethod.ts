"use client";
import { startTransition, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  getSowingMethodSmartAction,
  saveSowingMethod,
} from "@/actions/account/farm-crop-timeline";
import type {
  ActivityMutationData,
  SowingMethodSmartAction,
} from "@/types/account/cropTimeline";
import { methodByCode } from "../../../../_components/smart-actions/sowing-planting-method/sowingMethods";

/**
 * A failed save, shown beside the Save button. `reload`: the saved method or
 * the list changed (409 or 422), so the dialog offers Reload.
 */
export interface SowingMethodProblem {
  message: string;
  reload: boolean;
}

/**
 * Loads the Sowing / Planting Method of an activity and saves the farmer's
 * choice. The choice stays on this screen until Save. A failed save keeps it
 * and reports the problem; nothing is claimed as saved.
 */
export function useSowingMethod(
  activityId: number,
  onSaved: (result: ActivityMutationData) => void,
) {
  const t = useTranslations("farmerCropTimeline.smartActions.sowingMethod");
  const [data, setData] = useState<SowingMethodSmartAction | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<SowingMethodProblem | null>(null);
  // After a save: plans made for the old method, which the change removed.
  const [removedPlans, setRemovedPlans] = useState<string[]>([]);

  // Loads on open, on Retry and on Reload. A late answer for an old request is ignored.
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      setLoadError("");
      try {
        const result = await getSowingMethodSmartAction(activityId);
        if (!active) return;
        if (result.success && result.data) {
          setData(result.data);
          setChoice(result.data.selected?.code ?? null);
        } else setLoadError(result.message || t("loadFailed"));
      } catch {
        if (active) setLoadError(t("loadFailed"));
      }
    });
    return () => {
      active = false;
    };
  }, [activityId, attempt, t]);

  const chosen = data ? methodByCode(data, choice) : null;
  /** A method the farmer can choose, different from the saved one. */
  const unsaved = Boolean(
    chosen?.available && chosen.code !== (data?.selected?.code ?? null),
  );
  const canSave = Boolean(data?.permissions.can_edit) && unsaved;
  /** Saved plans that saving this choice would remove, e.g. ["Field Layout & Spacing"]. */
  const removes = unsaved ? (data?.dependent_plans ?? []) : [];

  function reload() {
    setProblem(null);
    setData(null);
    setAttempt((count) => count + 1);
  }

  /** Saves the choice; true when it was saved. */
  async function save(): Promise<boolean> {
    if (!data || !choice || saving) return false;
    setSaving(true);
    setProblem(null);
    try {
      const result = await saveSowingMethod(activityId, choice, data.revision);
      if (!result.success || !result.data) {
        const conflict = Boolean(result.errors?.reload);
        const fieldError = result.errors?.sowing_method?.[0];
        setProblem({
          message: conflict
            ? `${t("conflict")} ${result.message}`
            : fieldError || result.message || t("saveFailed"),
          reload: conflict || Boolean(fieldError),
        });
        return false;
      }
      // The timeline applies the activity change: status, Used chip and tools remaining.
      onSaved(result.data);
      setData(result.data.sowing_method);
      setChoice(result.data.sowing_method.selected?.code ?? null);
      setRemovedPlans(result.data.removed_plans ?? []);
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
    choice,
    choose: setChoice,
    chosen,
    saving,
    problem,
    removes,
    removedPlans,
    unsaved,
    canSave,
    reload,
    save,
  };
}
