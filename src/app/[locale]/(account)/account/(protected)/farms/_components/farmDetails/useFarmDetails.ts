"use client";
import { startTransition, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  getFarmerFarmDetails,
  updateFarmerFarmStatus,
} from "@/actions/account/farms";
import type { FarmWithDetails } from "@/types/account/farm";
import type { FarmSatelliteSources } from "@/components/common/maps/farmStaticMap";

export type FarmDetailsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "not-found" }
  | {
      status: "ready";
      farm: FarmWithDetails;
      satellitePreviews?: FarmSatelliteSources;
    };

/** Loads one farm for the Farm Details dialog and changes its Active status. */
export default function useFarmDetails(
  id: number,
  onStatusChanged: () => void,
) {
  const t = useTranslations("farmDetails");
  const tf = useTranslations("farmerFarms");
  const [state, setState] = useState<FarmDetailsState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      const result = await getFarmerFarmDetails(id).catch(() => null);
      if (!active) return;
      setState(
        result?.success && result.data
          ? {
              status: "ready",
              farm: result.data,
              satellitePreviews: result.satellitePreviews,
            }
          : result?.notFound
            ? { status: "not-found" }
            : { status: "error", message: result?.message || t("loadFailed") },
      );
    });
    return () => {
      active = false;
    };
  }, [id, attempt, t]);
  function retry() {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }
  /** The same action as the Farm Manager menu; the farm reloads after a change. */
  async function changeStatus(farm: FarmWithDetails): Promise<boolean> {
    if (pending.current) return false;
    pending.current = true;
    setSaving(true);
    try {
      const result = await updateFarmerFarmStatus(farm.id, !farm.is_active);
      if (result.success && result.data) {
        toast.success(result.message || tf("updated"));
        onStatusChanged();
        setAttempt((value) => value + 1);
        return true;
      } else toast.error(result.message || tf("saveFailed"));
    } catch {
      toast.error(tf("saveFailed"));
    } finally {
      pending.current = false;
      setSaving(false);
    }
    return false;
  }
  return { state, retry, saving, changeStatus };
}
