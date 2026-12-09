"use client";
import { useTranslations } from "next-intl";
import { VolumeIcon } from "@/icons";
import { cropButton } from "../../../crops/_components/CropUi";
import { useListen } from "./useListen";

/** Listen / Stop for a text; nothing where the browser cannot speak. */
export default function SoilReportListenButton({ text }: { text: string }) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const listen = useListen();
  if (!listen.supported) return null;
  return (
    <button
      type="button"
      aria-pressed={listen.speaking}
      onClick={() => listen.toggle(text)}
      className={`${cropButton} min-h-12 bg-white dark:bg-gray-900`}
    >
      <VolumeIcon aria-hidden="true" className="size-5" />
      {t(listen.speaking ? "stopListening" : "listen")}
    </button>
  );
}
