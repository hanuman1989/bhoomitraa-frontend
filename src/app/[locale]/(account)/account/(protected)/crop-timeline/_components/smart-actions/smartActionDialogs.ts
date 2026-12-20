import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import type {
  ActivityMutationData,
  CropTimelineData,
  SmartActionKey,
  SoilAssessmentStartView,
  TimelineActivity,
  TimelineSmartAction,
} from "@/types/account/cropTimeline";

/** What every smart action dialog receives from the timeline. */
export interface SmartActionDialogProps {
  action: TimelineSmartAction;
  activity: TimelineActivity;
  timeline: CropTimelineData;
  onClose: () => void;
  /** Opens this crop in the crop wizard over the timeline. */
  onEditCrop: () => void;
  /**
   * A required action saved its record: the timeline applies the returned
   * activity, totals and section progress (status, Used chip, tools remaining).
   */
  onSaved: (result: ActivityMutationData) => void;
  /**
   * Opens another smart action of this timeline, e.g. Field Layout opens
   * Sowing / Planting Method. Once that action saves, the timeline reopens the
   * action that asked.
   */
  onOpenAction: (activityId: number, key: SmartActionKey) => void;
  /**
   * Where a dialog with several screens opens, e.g. Soil Assessment straight
   * on its history.
   */
  initialView?: SoilAssessmentStartView;
  /** Reloads the timeline after a change that onSaved does not carry. */
  onRefresh?: () => void;
}

/**
 * The crop's Soil Report opens like a smart action, from the soil report card
 * under an activity's Smart Actions. The API does not list it; the timeline
 * builds its action with `soilReportAction`.
 */
export const SOIL_REPORT_KEY = "soil_report";

/** A smart action key, or the Soil Report. */
export type SmartActionDialogKey = SmartActionKey | typeof SOIL_REPORT_KEY;

/** The Soil Report's action: its title (a local text) and the report icon. */
export function soilReportAction(label: string): TimelineSmartAction {
  return {
    key: SOIL_REPORT_KEY,
    label,
    description: "",
    icon: "ClipboardCheckIcon",
    tone: "green",
    required: false,
    used: false,
    used_at_label: null,
  };
}

/**
 * The smart actions built so far, each downloaded only when a farmer opens it.
 * Any other key opens the heading-only placeholder. To add one, create its
 * folder beside crop-details/ and list it here.
 */
export const smartActionDialogs: Partial<
  Record<
    SmartActionDialogKey,
    LazyExoticComponent<ComponentType<SmartActionDialogProps>>
  >
> = {
  crop_details: lazy(
    () => import("./crop-details/CropDetailsSmartActionDialog"),
  ),
  sowing_planting_method: lazy(
    () => import("./sowing-planting-method/SowingMethodSmartActionDialog"),
  ),
  field_layout_spacing: lazy(
    () => import("./field-layout-spacing/FieldLayoutSmartActionDialog"),
  ),
  soil_assessment: lazy(
    () => import("./soil-assessment/SoilAssessmentSmartActionDialog"),
  ),
  soil_test: lazy(() => import("./soil-test/SoilTestSmartActionDialog")),
  [SOIL_REPORT_KEY]: lazy(
    () => import("./soil-report/SoilReportSmartActionDialog"),
  ),
};

/** The API sends keys as strings; only listed keys have a dialog. */
export function hasSmartActionDialog(key: string): key is SmartActionDialogKey {
  return Object.hasOwn(smartActionDialogs, key);
}
