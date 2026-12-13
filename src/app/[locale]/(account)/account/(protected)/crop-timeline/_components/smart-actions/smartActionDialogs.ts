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
   * on a soil report or its history (from the timeline's report panel).
   */
  initialView?: SoilAssessmentStartView;
  /** Reloads the timeline after a change that onSaved does not carry. */
  onRefresh?: () => void;
  /**
   * Opens the crop's current soil report (View updated report after a soil
   * test is saved), in the crop's first Soil Assessment or on its own.
   */
  onViewSoilReport?: () => void;
}

/**
 * The smart actions built so far, each downloaded only when a farmer opens it.
 * Any other key opens the heading-only placeholder. To add one, create its
 * folder beside crop-details/ and list it here.
 */
export const smartActionDialogs: Partial<
  Record<
    SmartActionKey,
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
};

/**
 * The crop's current soil report on its own: a Soil Test opened on the
 * report (`initialView` "current") when the crop has no Soil Assessment.
 */
export const soilReportDialog = lazy(
  () => import("./soil-report/SoilReportSmartActionDialog"),
);

/** The API sends keys as strings; only listed keys have a dialog. */
export function hasSmartActionDialog(key: string): key is SmartActionKey {
  return Object.hasOwn(smartActionDialogs, key);
}
