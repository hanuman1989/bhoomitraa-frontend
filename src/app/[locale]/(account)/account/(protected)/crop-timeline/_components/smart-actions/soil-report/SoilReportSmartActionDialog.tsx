"use client";
import { startTransition, useEffect, useEffectEvent, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { getSoilReport } from "@/actions/account/farm-crop-timeline";
import type { SoilReport } from "@/types/account/soilReport";
import { CropNotice, cropPrimary } from "../../../../crops/_components/CropUi";
import type { SoilReportOpeners } from "../../../../_components/smart-actions/soil-report/ReportSection";
import SoilReportContent from "../../../../_components/smart-actions/soil-report/SoilReportContent";
import SoilReportSkeleton from "../../../../_components/smart-actions/soil-report/SoilReportSkeleton";
import SmartActionShell from "../SmartActionShell";
import type { SmartActionDialogProps } from "../smartActionDialogs";

const openable = ["soil_assessment", "soil_test"] as const;

/**
 * The crop's full Soil Report from a timeline activity, loaded on every open.
 * Soil Test and Soil Assessment open through the timeline, which brings the
 * farmer back here (and so reloads the report) when they close. A 404 closes
 * the dialog with the API's not-found message; any other failure can retry.
 */
export default function SoilReportSmartActionDialog({
  action,
  activity,
  timeline,
  onClose,
  onOpenAction,
}: SmartActionDialogProps) {
  const t = useTranslations("farmerCropTimeline");
  const [report, setReport] = useState<SoilReport | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  // The report is not available for this activity: say so and close.
  const closeMissing = useEffectEvent((message: string) => {
    toast.error(message);
    onClose();
  });
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      setError("");
      try {
        const result = await getSoilReport(activity.id);
        if (!active) return;
        if (result.success && result.data) setReport(result.data);
        else if (result.errors?.report?.[0] === "not_found")
          closeMissing(result.message);
        else
          setError(result.message || t("smartActions.soilReport.loadFailed"));
      } catch {
        if (active) setError(t("smartActions.soilReport.loadFailed"));
      }
    });
    return () => {
      active = false;
    };
  }, [activity.id, attempt, t]);

  const openers: SoilReportOpeners = {};
  for (const key of openable)
    if (activity.smart_actions.some((item) => item.key === key))
      openers[key] = () => onOpenAction(activity.id, key);

  return (
    <SmartActionShell
      action={action}
      activity={activity}
      crop={timeline.crop}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className={`${cropPrimary} min-h-11 flex-1 sm:flex-none`}
        >
          {t("close")}
        </button>
      }
    >
      {error ? (
        <CropNotice error>
          {error}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => setAttempt((count) => count + 1)}
          >
            {t("retry")}
          </button>
        </CropNotice>
      ) : report ? (
        <SoilReportContent report={report} openers={openers} />
      ) : (
        <SoilReportSkeleton />
      )}
    </SmartActionShell>
  );
}
