"use client";
import { useState } from "react";
import SoilAssessmentReportScreen from "../../../../_components/smart-actions/soil-assessment/SoilAssessmentReportScreen";
import { IconTile } from "../../CategoryIcon";
import SmartActionDialog from "../SmartActionDialog";
import type { SmartActionDialogProps } from "../smartActionDialogs";

/**
 * The crop's current soil report on its own, for a crop with no Soil
 * Assessment activity to show it in: opened from a Soil Test activity's
 * report card (`initialView` "current"). Add / View soil test opens this
 * activity's Soil Test over the report; closing it returns to the report,
 * which reads the saved results again. There is no assessment button.
 */
export default function SoilReportSmartActionDialog(
  props: SmartActionDialogProps,
) {
  const { action, timeline, initialView, onClose, onSaved, onRefresh } = props;
  const [soilTestOpen, setSoilTestOpen] = useState(false);
  // After a soil test save, the report reads again on return.
  const [reloads, setReloads] = useState({ pending: false, count: 0 });
  const cropCycleId =
    (initialView?.screen === "current" && initialView.cropCycleId) ||
    timeline.id;

  function closeSoilTest() {
    setSoilTestOpen(false);
    setReloads((current) =>
      current.pending ? { pending: false, count: current.count + 1 } : current,
    );
  }

  return (
    <SoilAssessmentReportScreen
      key={reloads.count}
      source={{ kind: "current", target: { type: "crop", id: cropCycleId } }}
      start={{ mode: "load" }}
      icon={
        <IconTile
          icon={action.icon}
          tone={action.tone}
          className="size-10 rounded-xl"
          iconClassName="size-5"
        />
      }
      subtitle={timeline.crop.name ?? undefined}
      onClose={onClose}
      onOpenReport={() => undefined}
      onOpenSoilTest={() => setSoilTestOpen(true)}
      onCreated={onRefresh}
    >
      {soilTestOpen && (
        <SmartActionDialog
          {...props}
          initialView={undefined}
          onClose={closeSoilTest}
          onViewSoilReport={closeSoilTest}
          onSaved={(result) => {
            onSaved(result);
            setReloads((current) => ({ ...current, pending: true }));
          }}
        />
      )}
    </SoilAssessmentReportScreen>
  );
}
