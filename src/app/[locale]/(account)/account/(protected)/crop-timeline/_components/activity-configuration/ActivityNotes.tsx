"use client";

import { useTranslations } from "next-intl";
import { TrashBinIcon } from "@/icons";
import type {
  TimelineActivity,
  TimelineNote,
} from "@/types/account/cropTimeline";

export default function ActivityNotes({
  notes,
  status,
  disabled,
  onDelete,
}: {
  notes: TimelineNote[];
  status: TimelineActivity["status"];
  disabled: boolean;
  onDelete: (note: TimelineNote) => void;
}) {
  const t = useTranslations("farmerCropTimeline.records");

  if (notes.length === 0)
    return (
      <p className="text-theme-sm text-gray-500 dark:text-gray-400">
        {t("nothingYet")} {status === "pending" && t("firstRecordHint")}
      </p>
    );

  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700">
      <h4 className="text-theme-xs border-b border-gray-200 bg-gray-50 px-3 py-1.5 font-semibold text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
        {t("notes")}
      </h4>
      <ul className="divide-y divide-gray-200 dark:divide-gray-700">
        {notes.map((note) => (
          <li
            key={note.id}
            className="flex items-start gap-3 px-3 py-2 text-sm"
          >
            <span className="text-theme-xs w-14 shrink-0 pt-0.5 text-gray-500 dark:text-gray-400">
              {note.date_label}
            </span>
            <p className="min-w-0 flex-1 break-words whitespace-pre-line text-gray-800 dark:text-gray-200">
              {note.text}
            </p>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onDelete(note)}
              aria-label={t("deleteNote", { date: note.date_label })}
              className="hover:text-error-600 focus-visible:outline-success-600 -my-1.5 flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-500 focus-visible:outline-2 disabled:opacity-40 dark:text-gray-400"
            >
              <TrashBinIcon aria-hidden="true" className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
