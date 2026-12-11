"use client";
import { useTranslations } from "next-intl";
import type { TimelineActivity } from "@/types/account/cropTimeline";
import UnderProgressDialog from "../UnderProgressDialog";
import TimelineDialogShell from "../TimelineDialogShell";
import { IconTile } from "../CategoryIcon";

export default function AddExpenseDialog({
  activity,
  onClose,
}: {
  activity: TimelineActivity;
  onClose: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.records");
  return (
    <TimelineDialogShell
      title={t("title")}
      subtitle={activity.title ?? undefined}
      icon={
        <IconTile
          icon={activity.category?.icon}
          tone={activity.category?.tone}
          className="size-9 rounded-lg"
          iconClassName="size-4.5"
        />
      }
      onClose={onClose}
    >
      hey hello
    </TimelineDialogShell>
  );
}
