"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type {
  TimelineActivity,
  TimelineCrop,
  TimelineSmartAction,
} from "@/types/account/cropTimeline";
import TimelineDialogShell from "../TimelineDialogShell";
import { IconTile } from "../CategoryIcon";

/** The dialog frame every smart action shares: its icon, name and the activity it is for. */
export default function SmartActionShell({
  action,
  activity,
  crop,
  size = "lg",
  busy,
  onClose,
  footer,
  children,
}: {
  action: TimelineSmartAction;
  activity: TimelineActivity;
  crop: TimelineCrop;
  size?: "md" | "lg" | "xl";
  busy?: boolean;
  onClose: () => void;
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions");
  return (
    <TimelineDialogShell
      title={action.label}
      subtitle={t("dialogSubtitle", {
        activity: activity.title ?? "",
        crop: crop.name ?? "",
        farm: crop.farm ?? "",
      })}
      icon={
        <IconTile
          icon={action.icon}
          tone={action.tone}
          className="size-10 rounded-xl"
          iconClassName="size-5"
        />
      }
      size={size}
      busy={busy}
      onClose={onClose}
      footer={footer}
    >
      {children}
    </TimelineDialogShell>
  );
}
