"use client";
import type { ComponentType, SVGProps } from "react";
import { useTranslations } from "next-intl";
import {
  CameraIcon,
  CheckLineIcon,
  ChevronDownIcon,
  GroupIcon,
  PencilIcon,
  RupeeIcon,
} from "@/icons";
import type {
  ActivityRecordType,
  TimelineActivity,
  TimelineNote,
} from "@/types/account/cropTimeline";
import { useTimelineActions } from "./TimelineActions";
import { AccordionChip } from "./ActivityAccordion";
import ActivityNotes from "./activity-configuration/ActivityNotes";
import ActivityExpenses from "./activity-configuration/ActivityExpenses";
import ActivityLabours from "./activity-configuration/ActivityLabours";
import ActivityPhotos from "./activity-configuration/ActivityPhotos";

const recordButtons: {
  type: ActivityRecordType;
  flag: keyof TimelineActivity["flags"];
  label: "addNote" | "addExpense" | "addLabour" | "addPhoto";
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}[] = [
  { type: "notes", flag: "allow_notes", label: "addNote", icon: PencilIcon },
  {
    type: "expenses",
    flag: "allow_expenses",
    label: "addExpense",
    icon: RupeeIcon,
  },
  { type: "labour", flag: "allow_labour", label: "addLabour", icon: GroupIcon },
  {
    type: "photos",
    flag: "allow_attachments",
    label: "addPhoto",
    icon: CameraIcon,
  },
];

/** "Record for this activity": enabled record buttons and the activity's saved records. */
export default function ActivityRecords({
  activity,
}: {
  activity: TimelineActivity;
}) {
  const t = useTranslations("farmerCropTimeline.records");
  const actions = useTimelineActions();
  const buttons = recordButtons.filter((item) => activity.flags[item.flag]);
  if (
    !buttons.length &&
    activity.notes.length === 0 &&
    activity.expenses.length === 0 &&
    activity.labours.length === 0 &&
    activity.photos.length === 0
  )
    return null;
  const open = actions.isPanelOpen(activity.id, "records");
  const panelId = `activity-${activity.id}-records`;
  const busy = actions.busyId === activity.id;
  const disabled = !actions.editable || busy;
  const expenseDisabled = busy || !activity.flags.allow_expenses;
  return (
    <section className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => actions.togglePanel(activity.id, "records")}
        className="focus-visible:outline-success-600 flex min-h-12 w-full flex-wrap items-center gap-2 bg-gray-50 px-3 py-2 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 dark:bg-gray-800"
      >
        <PencilIcon
          aria-hidden="true"
          className="text-success-700 dark:text-success-300 size-4.5"
        />
        <span className="flex-1 text-sm font-semibold text-gray-900 dark:text-white">
          {t("title")}
        </span>
        <AccordionChip>
          {t("count", { count: activity.records_total })}
        </AccordionChip>
        {activity.record_types_remaining > 0 ? (
          <AccordionChip tone="amber">
            {t("remaining", { count: activity.record_types_remaining })}
          </AccordionChip>
        ) : (
          <AccordionChip tone="green">{t("allDone")}</AccordionChip>
        )}
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div id={panelId} className="space-y-3 p-3">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {buttons.map(({ type, label, icon: Icon }) => {
              const count = activity.records[type];
              return (
                <button
                  key={type}
                  type="button"
                  disabled={type === "expenses" ? expenseDisabled : disabled}
                  onClick={() => {
                    if (type === "notes") actions.addNote(activity);
                    else if (type === "expenses") actions.addExpenses(activity);
                    else if (type === "labour") actions.addLabour(activity);
                    else actions.addPhotos(activity);
                  }}
                  className={`focus-visible:outline-success-600 relative inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${count > 0 ? "border-success-300 bg-success-50 text-success-800 dark:border-success-800 dark:bg-success-950 dark:text-success-200" : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"}`}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {t(label)}
                  {count > 0 && (
                    <>
                      <span className="text-theme-xs bg-success-100 dark:bg-success-900 rounded-full px-1.5 font-semibold">
                        {count}
                        <span className="sr-only">
                          {" "}
                          {t("recorded", { count })}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className="bg-success-700 absolute -end-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full text-white"
                      >
                        <CheckLineIcon className="size-3" />
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
          {(activity.notes.length > 0 || activity.records_total === 0) && (
            <ActivityNotes
              notes={activity.notes}
              status={activity.status}
              disabled={disabled}
              onDelete={(note: TimelineNote) =>
                actions.askDeleteNote(activity, note)
              }
            />
          )}
          <ActivityExpenses
            expenses={activity.expenses}
            status={activity.status}
            disabled={expenseDisabled}
            onDelete={(expense) => actions.askDeleteExpense(activity, expense)}
          />
          <ActivityLabours
            labours={activity.labours}
            status={activity.status}
            disabled={busy}
            onDelete={(labour) => actions.askDeleteLabour(activity, labour)}
          />
          <ActivityPhotos
            photos={activity.photos}
            status={activity.status}
            disabled={busy}
            onDelete={(photo, onDeleted) =>
              actions.askDeletePhoto(activity, photo, onDeleted)
            }
          />
        </div>
      )}
    </section>
  );
}
