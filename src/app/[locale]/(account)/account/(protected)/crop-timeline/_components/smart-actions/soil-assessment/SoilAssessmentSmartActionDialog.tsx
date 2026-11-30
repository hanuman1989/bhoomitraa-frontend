"use client";
import { useTranslations } from "next-intl";
import SoilAssessmentDialog from "../../../../_components/smart-actions/soil-assessment/SoilAssessmentDialog";
import { IconTile } from "../../CategoryIcon";
import type { SmartActionDialogProps } from "../smartActionDialogs";

/**
 * Soil Assessment from a timeline activity: the shared dialog for this
 * activity. A save applies the returned activity change to the timeline.
 */
export default function SoilAssessmentSmartActionDialog({
  action,
  activity,
  timeline,
  onClose,
  onSaved,
}: SmartActionDialogProps) {
  const t = useTranslations("farmerCropTimeline.smartActions");
  return (
    <SoilAssessmentDialog
      target={{ type: "activity", id: activity.id }}
      title={action.label}
      icon={
        <IconTile
          icon={action.icon}
          tone={action.tone}
          className="size-10 rounded-xl"
          iconClassName="size-5"
        />
      }
      fallbackSubtitle={t("dialogSubtitle", {
        activity: activity.title ?? "",
        crop: timeline.crop.name ?? "",
        farm: timeline.crop.farm ?? "",
      })}
      onClose={onClose}
      onSaved={(result) => {
        // From a timeline activity the result always carries the activity change.
        if ("activity" in result) onSaved(result);
      }}
    />
  );
}
