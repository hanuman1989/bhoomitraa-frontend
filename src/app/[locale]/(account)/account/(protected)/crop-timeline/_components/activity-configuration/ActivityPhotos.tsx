"use client";

import { useState, type KeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import ImagePreview from "@/components/common/ImagePreview";
import Tooltip from "@/components/common/Tooltip";
import {
  CameraIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChatIcon,
  TrashBinIcon,
} from "@/icons";
import type { FarmCropPhoto } from "@/types/account/farmCropPhoto";
import type { TimelineActivity } from "@/types/account/cropTimeline";
import { cropButton, formatCropDate } from "../../../crops/_components/CropUi";
import TimelineDialogShell from "../TimelineDialogShell";

// Each mounted image owns its loading state, including after collapsing or navigating.
function PhotoImage({
  photo,
  full = false,
  onOpen,
}: {
  photo: FarmCropPhoto;
  full?: boolean;
  onOpen?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.photos");
  const common = useTranslations("farmerCropTimeline");
  const locale = useLocale();
  const [state, setState] = useState<"loading" | "loaded" | "failed">(
    "loading",
  );
  const [attempt, setAttempt] = useState(0);
  const label = t("open", { date: formatCropDate(photo.photo_date, locale) });
  return (
    <div
      className={`relative w-full overflow-hidden ${full ? "h-96 bg-gray-950" : "aspect-4/3 bg-gray-100 dark:bg-gray-800"}`}
    >
      {state === "failed" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-2 text-center text-gray-500 dark:text-gray-400">
          <CameraIcon aria-hidden="true" className="size-6" />
          <span className="text-theme-xs">{t("unavailable")}</span>
          <button
            type="button"
            className="focus-visible:outline-success-600 rounded text-xs font-semibold underline focus-visible:outline-2"
            onClick={() => {
              setState("loading");
              setAttempt((current) => current + 1);
            }}
          >
            {common("retry")}
          </button>
          {onOpen && (
            <button
              type="button"
              className="focus-visible:outline-success-600 rounded text-xs underline focus-visible:outline-2"
              onClick={onOpen}
            >
              {label}
            </button>
          )}
        </div>
      ) : (
        <>
          <ImagePreview
            key={attempt}
            src={`/account/farm-crop-photos/${photo.id}/image${attempt ? `?retry=${attempt}` : ""}`}
            alt={t("alt", { date: formatCropDate(photo.photo_date, locale) })}
            fill
            unoptimized
            loading="lazy"
            className={full ? "object-contain" : "object-cover"}
            onLoad={() => setState("loaded")}
            onError={() => setState("failed")}
          />
          {state === "loading" && (
            <div
              role="status"
              aria-label={t("loading")}
              className="pointer-events-none absolute inset-0 animate-pulse bg-gray-200 dark:bg-gray-800"
            />
          )}
          {onOpen && (
            <button
              type="button"
              aria-label={label}
              onClick={onOpen}
              className="focus-visible:outline-success-600 absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2"
            />
          )}
        </>
      )}
    </div>
  );
}

export default function ActivityPhotos({
  photos,
  disabled,
  onDelete,
}: {
  photos: FarmCropPhoto[];
  status: TimelineActivity["status"];
  disabled: boolean;
  onDelete: (photo: FarmCropPhoto, onDeleted: () => void) => void;
}) {
  const t = useTranslations("farmerCropTimeline.photos");
  const navigation = useTranslations("farmerCrops");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  if (!photos.length) return null;
  const panelId = `activity-photos-${photos[0].activity_id}`;
  const selectedIndex = photos.findIndex((photo) => photo.id === selectedId);
  const selected = photos[selectedIndex];

  function requestDelete(photo: FarmCropPhoto) {
    onDelete(photo, () => {
      if (selectedId === photo.id) setSelectedId(null);
    });
  }

  function deleteButton(photo: FarmCropPhoto) {
    const label = t("delete", {
      date: formatCropDate(photo.photo_date, locale),
    });
    return (
      <Tooltip content={label} side="start">
        <button
          type="button"
          disabled={disabled}
          aria-label={label}
          onClick={() => requestDelete(photo)}
          className="hover:text-error-600 focus-visible:outline-success-600 flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-500 focus-visible:outline-2 disabled:opacity-40 dark:text-gray-400"
        >
          <TrashBinIcon aria-hidden="true" className="size-4" />
        </button>
      </Tooltip>
    );
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled || event.defaultPrevented || !selected) return;
    const next =
      event.key === "ArrowLeft"
        ? selectedIndex - 1
        : event.key === "ArrowRight"
          ? selectedIndex + 1
          : -1;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    if (photos[next]) setSelectedId(photos[next].id);
  }

  return (
    <>
      <section className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((current) => !current)}
          className="focus-visible:outline-success-600 flex min-h-12 w-full flex-wrap items-center gap-2 bg-gray-50 px-3 py-2 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 dark:bg-gray-800"
        >
          <CameraIcon
            aria-hidden="true"
            className="text-success-700 dark:text-success-300 size-4.5 shrink-0"
          />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-gray-900 dark:text-white">
              {t("title")}
            </span>
            <span className="text-theme-xs block text-gray-500 dark:text-gray-400">
              {t("count", { count: photos.length })}
            </span>
          </span>
          <span className="text-end">
            <span className="text-theme-xs block text-gray-500 dark:text-gray-400">
              {t("latest")}
            </span>
            <strong className="text-success-700 dark:text-success-300 block text-sm">
              {formatCropDate(photos[0].photo_date, locale)}
            </strong>
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className={`size-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </button>
        {expanded && (
          <div id={panelId} className="space-y-3 p-3">
            <p className="text-theme-xs text-gray-500 dark:text-gray-400">
              {t("hint")}
            </p>
            <ul className="3xl:grid-cols-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {(showAll ? photos : photos.slice(0, 5)).map((photo) => (
                <li
                  key={photo.id}
                  className="min-w-0 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700"
                >
                  <div className="relative">
                    <PhotoImage
                      photo={photo}
                      onOpen={() => setSelectedId(photo.id)}
                    />
                  </div>
                  <div className="p-2">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-theme-xs min-w-0 flex-1 text-gray-600 dark:text-gray-300">
                        {formatCropDate(photo.photo_date, locale)}
                      </span>
                      {photo.notes && (
                        <ChatIcon
                          role="img"
                          aria-label={t("notes")}
                          className="text-success-700 dark:text-success-300 size-3.5"
                        />
                      )}
                      {deleteButton(photo)}
                    </div>
                    {photo.notes && (
                      <p className="text-theme-xs truncate text-gray-500 dark:text-gray-400">
                        {photo.notes}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {photos.length > 5 && (
              <button
                type="button"
                className={`${cropButton} w-full`}
                onClick={() => setShowAll((current) => !current)}
              >
                {showAll
                  ? t("showLess")
                  : t("viewAll", { count: photos.length })}
              </button>
            )}
          </div>
        )}
      </section>
      {selected && (
        <div onKeyDown={navigate}>
          <TimelineDialogShell
            title={t("viewer")}
            subtitle={t("position", {
              current: selectedIndex + 1,
              total: photos.length,
            })}
            icon={
              <CameraIcon
                aria-hidden="true"
                className="text-success-700 dark:text-success-300 size-6"
              />
            }
            size="lg"
            busy={disabled}
            onClose={() => setSelectedId(null)}
            footer={
              <nav
                aria-label={t("position", {
                  current: selectedIndex + 1,
                  total: photos.length,
                })}
                className="flex w-full items-center justify-between gap-2"
              >
                <button
                  type="button"
                  disabled={disabled || selectedIndex === 0}
                  onClick={() => setSelectedId(photos[selectedIndex - 1].id)}
                  className={cropButton}
                >
                  <ChevronLeftIcon
                    aria-hidden="true"
                    className="size-4 rtl:rotate-180"
                  />
                  {navigation("previous")}
                </button>
                <span role="status" className="text-theme-xs">
                  {t("position", {
                    current: selectedIndex + 1,
                    total: photos.length,
                  })}
                </span>
                <button
                  type="button"
                  disabled={disabled || selectedIndex === photos.length - 1}
                  onClick={() => setSelectedId(photos[selectedIndex + 1].id)}
                  className={cropButton}
                >
                  {navigation("next")}
                  <ChevronLeftIcon
                    aria-hidden="true"
                    className="size-4 rotate-180 rtl:rotate-0"
                  />
                </button>
              </nav>
            }
          >
            <PhotoImage key={selected.id} photo={selected} full />
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">
                {formatCropDate(selected.photo_date, locale)}
              </p>
              {deleteButton(selected)}
            </div>
            {selected.notes && (
              <section>
                <h3 className="mb-1 text-sm font-semibold">{t("notes")}</h3>
                <p className="text-sm break-words whitespace-pre-line text-gray-700 dark:text-gray-300">
                  {selected.notes}
                </p>
              </section>
            )}
          </TimelineDialogShell>
        </div>
      )}
    </>
  );
}
