import {
  AlertIcon,
  CheckCircleIcon,
  CircleHelpIcon,
  MapLayersIcon,
} from "@/icons";
import type { SoilAssessmentTarget } from "@/types/account/cropTimeline";
export function soilVisual(imageKey: string) {
  const icon = imageKey.endsWith("_unknown")
    ? CircleHelpIcon
    : imageKey.endsWith("_other")
      ? MapLayersIcon
      : imageKey.endsWith("_no_problem")
        ? CheckCircleIcon
        : AlertIcon;
  return {
    icon,
    tone: "bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300",
  };
}

/**
 * A farmer's soil photo, streamed by the signed-in proxy route: from the open
 * draft (`drafts`, the draft id) or a saved assessment (`history`, its id).
 */
export function soilPhotoUrl(
  target: SoilAssessmentTarget,
  source: "drafts" | "history",
  recordId: number,
  photoId: string,
) {
  return `/account/smart-actions/soil-assessment/photos/${target.type}/${target.id}/${source}/${recordId}/${photoId}`;
}
