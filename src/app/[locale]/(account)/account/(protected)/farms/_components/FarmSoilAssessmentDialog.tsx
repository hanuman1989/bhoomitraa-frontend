"use client";
import { useTranslations } from "next-intl";
import type { Farm } from "@/types/account/farm";
import SoilAssessmentDialog from "../../_components/smart-actions/soil-assessment/SoilAssessmentDialog";
import { IconTile } from "../../crop-timeline/_components/CategoryIcon";

/**
 * Soil Assessment for a whole farm, opened from the farm list. It is the same
 * dialog as on the Crop Timeline, without a crop; nothing on a timeline changes.
 */
export default function FarmSoilAssessmentDialog({
  farm,
  onClose,
}: {
  farm: Farm;
  onClose: () => void;
}) {
  const t = useTranslations("farmerFarms");
  return (
    <SoilAssessmentDialog
      target={{ type: "farm", id: farm.id }}
      title={t("soilAssessment")}
      icon={
        <IconTile
          icon="ShovelIcon"
          tone="amber"
          className="size-10 rounded-xl"
          iconClassName="size-5"
        />
      }
      fallbackSubtitle={farm.name}
      onClose={onClose}
    />
  );
}
