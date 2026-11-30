"use client";
import { useTranslations } from "next-intl";
import { FileIcon } from "@/icons";
import type { SoilTestSmartAction } from "@/types/account/cropTimeline";
import { CropNotice } from "../../../crops/_components/CropUi";
import SoilTestEntryOptions from "./SoilTestEntryOptions";

/**
 * No report is shown for this crop: say so, then offer the two ways to add
 * one. A read-only crop gets the message only. Nothing is saved from here.
 */
export default function SoilTestNoReport({
  permissions,
  onUpload,
  onManual,
}: {
  permissions: SoilTestSmartAction["permissions"];
  onUpload: () => void;
  onManual: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <span className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 flex size-20 items-center justify-center rounded-3xl">
          <FileIcon aria-hidden="true" className="size-10" />
        </span>
        <div>
          <p className="text-lg font-bold text-gray-950 dark:text-white">
            {t("empty")}
          </p>
          <p className="text-gray-600 dark:text-gray-300">{t("emptyOther")}</p>
        </div>
      </div>
      {permissions.can_add_report ? (
        <SoilTestEntryOptions onUpload={onUpload} onManual={onManual} />
      ) : (
        permissions.read_only_reason && (
          <CropNotice>{permissions.read_only_reason}</CropNotice>
        )
      )}
    </div>
  );
}
