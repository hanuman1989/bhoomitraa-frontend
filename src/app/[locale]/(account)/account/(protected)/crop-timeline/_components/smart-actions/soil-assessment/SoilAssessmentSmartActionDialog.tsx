"use client";
import { useTranslations } from "next-intl";
import SoilAssessmentDialog from "../../../../_components/smart-actions/soil-assessment/SoilAssessmentDialog";
import { IconTile } from "../../CategoryIcon";
import SmartActionDialog from "../SmartActionDialog";
import type { SmartActionDialogProps } from "../smartActionDialogs";

/**
 * Soil Assessment from a timeline activity: the shared dialog for this
 * activity, or straight on a soil report, the crop's current report or the
 * history (`initialView`). A save applies the returned activity change to the
 * timeline; a report created or updated later reloads it. Add or Review soil
 * test opens this activity's Soil Test over the report, when it has one;
 * closing it, or View updated report, returns to the report, which reads the
 * saved results again.
 */
export default function SoilAssessmentSmartActionDialog(
  props: SmartActionDialogProps,
) {
  const {
    action,
    activity,
    timeline,
    initialView,
    onClose,
    onSaved,
    onRefresh,
  } = props;
  const t = useTranslations("farmerCropTimeline.smartActions");
  const soilTest = activity.smart_actions.find(
    (item) => item.key === "soil_test",
  );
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
      initialView={initialView}
      currentReport={{
        type: "crop",
        id:
          (initialView?.screen === "current" && initialView.cropCycleId) ||
          timeline.id,
      }}
      onClose={onClose}
      onReportCreated={onRefresh}
      renderSoilTest={
        soilTest
          ? (close, saved) => (
              <SmartActionDialog
                {...props}
                action={soilTest}
                initialView={undefined}
                onClose={close}
                onViewSoilReport={close}
                onSaved={(result) => {
                  onSaved(result);
                  saved();
                }}
              />
            )
          : undefined
      }
      onSaved={(result) => {
        // From a timeline activity the result always carries the activity change.
        if ("activity" in result) onSaved(result);
      }}
    />
  );
}
