"use client";
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import Tooltip from "@/components/common/Tooltip";
import {
  ArrowRightIcon,
  CloseLineIcon,
  CrosshairIcon,
  PencilIcon,
  TimeIcon,
  WaterDropIcon,
} from "@/icons";
import type {
  IrrigationAsset,
  IrrigationMapFeature,
  IrrigationOptions,
  IrrigationWaterAvailability,
} from "@/types/account/irrigation";
import { cn } from "@/utils";
import { supportsDepth } from "./irrigationForm";
import type { IrrigationMapAction } from "./irrigationMap";
import {
  IrrigationStatusPill,
  IrrigationTypeImage,
  irrigationButton,
  irrigationPrimary,
  useIrrigationFormat,
} from "./IrrigationUi";

function Fact({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="min-w-0 rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
      <dt className="text-xs text-gray-600 dark:text-gray-400">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold break-words">{children}</dd>
      {hint && (
        <dd className="mt-0.5 text-xs text-gray-600 dark:text-gray-400">
          {hint}
        </dd>
      )}
    </div>
  );
}

/** A visual companion to the availability label, never a measured water level. */
function AvailabilityBars({ value }: { value: IrrigationWaterAvailability }) {
  const filled = {
    good: 3,
    moderate: 2,
    low: 1,
    seasonal: 2,
    no_water: 0,
    unknown: 0,
  }[value];
  const tone =
    value === "seasonal" || value === "low"
      ? "bg-warning-500"
      : "bg-success-500";
  return (
    <span aria-hidden="true" className="inline-flex h-4 items-end gap-0.5">
      {["h-1", "h-2", "h-3"].map((height, index) => (
        <span
          key={height}
          className={cn(
            "w-1 rounded-xs",
            height,
            index < filled ? tone : "bg-gray-300 dark:bg-gray-600",
          )}
        />
      ))}
    </span>
  );
}

/** Uses the manager's existing detail lookup; the map response stays minimal. */
export default function IrrigationInfoWindow({
  feature,
  asset,
  status = "loading",
  options,
  onClose,
  onAction,
}: {
  feature: IrrigationMapFeature;
  asset?: IrrigationAsset | null;
  status?: "loading" | "ready" | "error";
  options?: IrrigationOptions | null;
  onClose: () => void;
  onAction: (action: IrrigationMapAction, id: string) => void;
}) {
  const t = useTranslations("farmerIrrigation");
  const format = useIrrigationFormat();
  const id = useId();
  const { properties } = feature;
  // Never display details for a previously selected asset during a new lookup.
  const current = asset?.id === feature.id ? asset : null;
  const source = properties.asset_type === "source";
  const typeLabel = current?.type_label ?? properties.type_label;
  const intake =
    properties.asset_type === "source" &&
    (properties.source_type === "canal" || properties.source_type === "river");
  const notProvided = (
    <span className="text-gray-500 dark:text-gray-400">
      {t("details.notProvided")}
    </span>
  );
  const timestamp = current?.updated_at || current?.created_at;
  const updated = Boolean(
    current?.updated_at && current.updated_at !== current.created_at,
  );

  return (
    <section
      data-farm-info-card
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${id}-name`}
      onKeyDown={(event) => {
        if (event.key !== "Escape") event.stopPropagation();
      }}
      className="font-outfit shadow-theme-xl relative flex w-full flex-col overflow-hidden rounded-2xl bg-white text-start text-gray-950 dark:bg-gray-900 dark:text-gray-100"
    >
      <header
        data-farm-info-header
        className="relative h-28 shrink-0 bg-gray-100 dark:bg-gray-800"
      >
        <IrrigationTypeImage
          assetType={properties.asset_type}
          sourceType={
            properties.asset_type === "source" ? properties.source_type : null
          }
          pipelineType={
            properties.asset_type === "pipeline"
              ? properties.pipeline_type
              : null
          }
          className="block size-full object-cover"
          sizes="(max-width: 767px) calc(100vw - 24px), 360px"
        />
        {typeLabel && (
          <span className="text-blue-light-800 dark:text-blue-light-200 shadow-theme-xs absolute start-3 top-3 inline-flex max-w-3/4 items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold dark:bg-gray-900/95">
            <WaterDropIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">{typeLabel}</span>
          </span>
        )}
        <Tooltip
          content={t("actions.close")}
          side="start"
          className="absolute end-2 top-2"
        >
          <button
            type="button"
            aria-label={t("actions.close")}
            onClick={onClose}
            className="focus-visible:outline-success-600 shadow-theme-xs flex size-11 items-center justify-center rounded-full bg-white/95 text-gray-700 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 dark:bg-gray-900/95 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            <CloseLineIcon aria-hidden="true" className="size-5" />
          </button>
        </Tooltip>
      </header>
      <div
        data-farm-info-menu
        className="custom-scrollbar min-h-0 overflow-y-auto p-4"
      >
        <h3
          id={`${id}-name`}
          className="text-lg leading-6 font-semibold break-words"
        >
          {current?.name ?? properties.name}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-xs text-gray-600 dark:text-gray-400">
            {t("infoWindow.categoryType", {
              category: t(source ? "categories.source" : "categories.pipeline"),
              type: typeLabel ?? t("details.notProvided"),
            })}
          </p>
          <IrrigationStatusPill
            status={current?.status ?? properties.status}
            label={current?.status_label ?? properties.status_label}
          />
        </div>
        {current ? (
          <>
            <dl className="mt-3 grid grid-cols-2 gap-2">
              {current.asset_type === "source" ? (
                <>
                  {supportsDepth(options ?? null, current.source_type) && (
                    <Fact
                      label={t("details.depth")}
                      hint={
                        current.depth_meters !== null
                          ? t("infoWindow.depthHint")
                          : undefined
                      }
                    >
                      {current.depth_meters === null
                        ? notProvided
                        : t("units.meters", {
                            value: format.trimmed(current.depth_meters),
                          })}
                    </Fact>
                  )}
                  <Fact
                    label={t("details.availability")}
                    hint={
                      current.water_availability &&
                      current.water_availability !== "unknown"
                        ? t("infoWindow.availabilityHint")
                        : undefined
                    }
                  >
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      {current.water_availability_label ??
                        t("infoWindow.notSpecified")}
                      {current.water_availability &&
                        current.water_availability !== "unknown" && (
                          <AvailabilityBars
                            value={current.water_availability}
                          />
                        )}
                    </span>
                  </Fact>
                </>
              ) : (
                <>
                  <Fact
                    label={t("details.length")}
                    hint={
                      current.length_source
                        ? t(
                            current.length_source === "calculated"
                              ? "infoWindow.calculated"
                              : "infoWindow.manual",
                          )
                        : undefined
                    }
                  >
                    {current.length_meters === null
                      ? notProvided
                      : t("units.meters", {
                          value: format.fixed(current.length_meters),
                        })}
                  </Fact>
                  <Fact label={t("details.diameter")}>
                    {current.diameter_mm === null
                      ? notProvided
                      : t("units.millimetres", {
                          value: format.trimmed(current.diameter_mm),
                        })}
                  </Fact>
                </>
              )}
              <Fact label={t("details.ownership")}>
                {current.ownership_label ?? notProvided}
              </Fact>
              <Fact
                label={t(source ? "details.location" : "details.route")}
                hint={t(
                  source
                    ? intake
                      ? "infoWindow.intakeHint"
                      : "infoWindow.pointHint"
                    : "infoWindow.routeHint",
                )}
              >
                {source
                  ? t(intake ? "infoWindow.intake" : "infoWindow.pinned")
                  : t("infoWindow.routePoints", {
                      count:
                        feature.geometry.type === "LineString"
                          ? feature.geometry.coordinates.length
                          : 0,
                    })}
              </Fact>
            </dl>
            {current.notes && (
              <div className="mt-3">
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  {t("details.notes")}
                </p>
                <p className="mt-0.5 text-sm break-words whitespace-pre-wrap text-gray-800 dark:text-gray-200">
                  {current.notes}
                </p>
              </div>
            )}
          </>
        ) : status === "error" ? (
          <div
            role="alert"
            className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 mt-3 rounded-xl p-3 text-sm"
          >
            <p>{t("details.loadError")}</p>
            <button
              type="button"
              onClick={() => onAction("retry", feature.id)}
              className="focus-visible:outline-error-600 mt-2 min-h-11 font-semibold underline focus-visible:outline-2"
            >
              {t("actions.retry")}
            </button>
          </div>
        ) : (
          <div
            role="status"
            aria-busy="true"
            className="mt-3 grid animate-pulse grid-cols-2 gap-2"
          >
            {[0, 1, 2, 3].map((key) => (
              <div
                key={key}
                className="h-18 rounded-xl bg-gray-100 dark:bg-gray-800"
              />
            ))}
            <span className="sr-only">{t("loading")}</span>
          </div>
        )}
        <nav
          aria-label={t("actions.label")}
          className="mt-3 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={() => onAction("details", feature.id)}
            className={cn(irrigationPrimary, "min-w-0 flex-1 px-3")}
          >
            {t("infoWindow.viewDetails")}
            <ArrowRightIcon
              aria-hidden="true"
              className="size-4 shrink-0 rtl:rotate-180"
            />
          </button>
          <button
            type="button"
            onClick={() => onAction("edit", feature.id)}
            disabled={!options}
            className={cn(irrigationButton, "shrink-0 gap-1.5 px-3")}
          >
            <PencilIcon aria-hidden="true" className="size-4" />
            {t("infoWindow.edit")}
          </button>
          <Tooltip
            content={t("actions.locate")}
            side="top"
            className="shrink-0"
          >
            <button
              type="button"
              aria-label={t("actions.forAsset", {
                action: t("actions.locate"),
                name: properties.name,
              })}
              onClick={() => onAction("locate", feature.id)}
              className={cn(irrigationButton, "size-11 p-0")}
            >
              <CrosshairIcon aria-hidden="true" className="size-5" />
            </button>
          </Tooltip>
        </nav>
        {timestamp && (
          <p className="mt-3 flex items-center gap-1.5 border-t border-gray-100 pt-2.5 text-xs text-gray-600 dark:border-gray-800 dark:text-gray-400">
            <TimeIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <span>
              {t(updated ? "details.updated" : "details.added", {
                date: format.dateTime(timestamp),
              })}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
