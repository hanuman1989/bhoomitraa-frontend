"use client";
import { startTransition, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { getCropDetailsSmartAction } from "@/actions/account/farm-crop-timeline";
import { PencilIcon } from "@/icons";
import type { CropDetailsSmartAction } from "@/types/account/cropTimeline";
import {
  CropNotice,
  cropButton,
  cropPrimary,
} from "../../../../crops/_components/CropUi";
import CropDetailsContent from "../../../../_components/smart-actions/crop-details/CropDetailsContent";
import CropDetailsSkeleton from "../../../../_components/smart-actions/crop-details/CropDetailsSkeleton";
import SmartActionShell from "../SmartActionShell";
import type { SmartActionDialogProps } from "../smartActionDialogs";

/** Footer buttons share a phone row equally and size to their label from `sm`. */
const footerButton = "min-h-11 flex-1 sm:flex-none";

/**
 * Crop Details from a timeline activity: loads the payload for this activity
 * and shows the shared Crop Details content. Edit Crop appears when the API
 * says the crop can be edited.
 */
export default function CropDetailsSmartActionDialog({
  action,
  activity,
  timeline,
  onClose,
  onEditCrop,
}: SmartActionDialogProps) {
  const t = useTranslations("farmerCropTimeline");
  const tc = useTranslations("farmerCrops");
  const [details, setDetails] = useState<CropDetailsSmartAction | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      setError("");
      try {
        const result = await getCropDetailsSmartAction(activity.id);
        if (!active) return;
        if (result.success && result.data) setDetails(result.data);
        else
          setError(result.message || t("smartActions.cropDetails.loadFailed"));
      } catch {
        if (active) setError(t("smartActions.cropDetails.loadFailed"));
      }
    });
    return () => {
      active = false;
    };
  }, [activity.id, attempt, t]);
  return (
    <SmartActionShell
      action={action}
      activity={activity}
      crop={timeline.crop}
      onClose={onClose}
      footer={
        <>
          {details?.cycle.can_edit && (
            <button
              type="button"
              onClick={onEditCrop}
              className={`${cropButton} ${footerButton}`}
            >
              <PencilIcon aria-hidden="true" className="size-4" />
              {tc("editCrop")}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`${cropPrimary} ${footerButton}`}
          >
            {t("close")}
          </button>
        </>
      }
    >
      {error ? (
        <CropNotice error>
          {error}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => setAttempt((count) => count + 1)}
          >
            {t("retry")}
          </button>
        </CropNotice>
      ) : details ? (
        <CropDetailsContent details={details} />
      ) : (
        <CropDetailsSkeleton />
      )}
    </SmartActionShell>
  );
}
