"use client";
import { createContext, useContext } from "react";
import type {
  SoilAssessmentStartView,
  TimelineActivity,
  TimelineNote,
  TimelineSmartAction,
} from "@/types/account/cropTimeline";
import type { FarmCropExpense } from "@/types/account/farmCropExpense";
import type { FarmCropLabour } from "@/types/account/farmCropLabour";
import type { FarmCropPhoto } from "@/types/account/farmCropPhoto";

/** UI actions shared by every activity card, provided once by CropTimeline. */
export interface TimelineActionsValue {
  editable: boolean;
  busyId: number | null;
  isOpen: (activityId: number) => boolean;
  toggle: (activityId: number) => void;
  /** Briefly true for the card that "Go to current" just scrolled to. */
  isHighlighted: (activityId: number) => boolean;
  isPanelOpen: (activityId: number, panel: "records" | "actions") => boolean;
  togglePanel: (activityId: number, panel: "records" | "actions") => void;
  complete: (activity: TimelineActivity) => void;
  askReopen: (activity: TimelineActivity) => void;
  addNote: (activity: TimelineActivity) => void;
  addExpenses: (activity: TimelineActivity) => void;
  addLabour: (activity: TimelineActivity) => void;
  addPhotos: (activity: TimelineActivity) => void;
  askDeleteNote: (activity: TimelineActivity, note: TimelineNote) => void;
  askDeleteExpense: (
    activity: TimelineActivity,
    expense: FarmCropExpense,
  ) => void;
  askDeleteLabour: (activity: TimelineActivity, labour: FarmCropLabour) => void;
  askDeletePhoto: (
    activity: TimelineActivity,
    photo: FarmCropPhoto,
    onDeleted: () => void,
  ) => void;
  reschedule: (activity: TimelineActivity) => void;
  /**
   * Opens the crop's current soil report (See full report): in the crop's
   * first Soil Assessment, or on its own over this activity's Soil Test when
   * the crop has no Soil Assessment.
   */
  soilReport: (activity: TimelineActivity, cropCycleId?: number | null) => void;
  /** Opens a smart action; `view` opens Soil Assessment on a report or its history. */
  smartAction: (
    activity: TimelineActivity,
    action: TimelineSmartAction,
    view?: SoilAssessmentStartView,
  ) => void;
}

export const TimelineActionsContext =
  createContext<TimelineActionsValue | null>(null);

export function useTimelineActions(): TimelineActionsValue {
  const value = useContext(TimelineActionsContext);
  if (!value) throw new Error("Timeline actions require CropTimeline");
  return value;
}
