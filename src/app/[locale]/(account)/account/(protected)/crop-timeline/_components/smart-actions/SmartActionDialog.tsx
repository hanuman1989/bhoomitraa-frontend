"use client";
import { Suspense } from "react";
import { useTranslations } from "next-intl";
import SmartActionShell from "./SmartActionShell";
import {
  hasSmartActionDialog,
  smartActionDialogs,
  soilReportDialog,
  type SmartActionDialogProps,
} from "./smartActionDialogs";

/**
 * Opens the dialog built for the action's key. While its code downloads, and
 * for actions not built yet, the shared frame shows only the action's heading.
 * A Soil Test opened on the crop's report (no Soil Assessment to host it)
 * shows that report on its own.
 */
export default function SmartActionDialog(props: SmartActionDialogProps) {
  const { action, activity, timeline, onClose } = props;
  const t = useTranslations("farmerCropTimeline.smartActions");
  const placeholder = (loading: boolean) => (
    <SmartActionShell
      action={action}
      activity={activity}
      crop={timeline.crop}
      size="md"
      onClose={onClose}
    >
      {loading && (
        <p
          role="status"
          className="py-10 text-center text-sm text-gray-500 dark:text-gray-400"
        >
          {t("loading")}
        </p>
      )}
    </SmartActionShell>
  );
  if (!hasSmartActionDialog(action.key)) return placeholder(false);
  const Dialog =
    action.key === "soil_test" && props.initialView?.screen === "current"
      ? soilReportDialog
      : smartActionDialogs[action.key];
  if (!Dialog) return placeholder(false);
  return (
    <Suspense fallback={placeholder(true)}>
      <Dialog {...props} />
    </Suspense>
  );
}
