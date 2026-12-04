"use client";
import { useTranslations } from "next-intl";
import { FarmFieldIcon, PlusIcon } from "@/icons";
import FarmSatellitePreview from "@/components/common/maps/FarmSatellitePreview";
import { farmMapColor } from "@/components/common/maps/farmMapStyle";
import type { FarmWithDetails } from "@/types/account/farm";
import { farmPrimaryButton } from "../farmFormTypes";

/**
 * The farm's saved boundary on the same static satellite image as the Farm Manager list,
 * or a card that asks for a boundary when there is none.
 */
export default function FarmDetailsMap({
  farm,
  src,
  onAddBoundary,
}: {
  farm: FarmWithDetails;
  /** A server-signed image, as for the list; undefined builds the URL here. */
  src?: string | null;
  onAddBoundary: () => void;
}) {
  const t = useTranslations("farmDetails");
  const actual = farm.details.area.actual;
  if (!farm.has_boundary)
    return (
      <section className="border-success-300 dark:border-success-800 flex aspect-10/7 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed bg-white p-6 text-center dark:bg-gray-900">
        <FarmFieldIcon
          aria-hidden="true"
          className="text-success-600 size-12"
        />
        <h3 className="text-lg font-bold">{t("map.noBoundaryTitle")}</h3>
        <p className="max-w-sm text-sm text-gray-600 dark:text-gray-300">
          {t("map.noBoundaryText")}
        </p>
        <button
          type="button"
          onClick={onAddBoundary}
          className={farmPrimaryButton}
        >
          <PlusIcon aria-hidden="true" className="size-4" />
          {t("boundary.add")}
        </button>
      </section>
    );
  return (
    <div className="relative">
      <FarmSatellitePreview
        name={farm.name}
        boundary={farm.boundary}
        latitude={farm.latitude}
        longitude={farm.longitude}
        strokeColor={farmMapColor(farm.id)}
        src={src}
        className="aspect-10/7 w-full rounded-2xl"
      />
      {actual && (
        <p className="shadow-theme-md absolute start-3 bottom-3 rounded-xl bg-white/95 px-3 py-2 dark:bg-gray-900/95">
          <span className="block text-xs text-gray-600 dark:text-gray-300">
            {t("map.actualArea")}
          </span>
          <strong className="text-success-700 dark:text-success-300 text-lg">
            {actual.label}
          </strong>
        </p>
      )}
    </div>
  );
}
