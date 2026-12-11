"use client";
import { useTranslations } from "next-intl";
import { BoltIcon, ChevronDownIcon } from "@/icons";
import type { TimelineActivity } from "@/types/account/cropTimeline";
import SoilReportSummaryCard from "../../_components/smart-actions/soil-report/SoilReportSummaryCard";
import { useTimelineActions } from "./TimelineActions";
import { AccordionChip } from "./ActivityAccordion";
import SmartActionCard from "./SmartActionCard";

/**
 * One card per smart action configured on the activity template, then, with
 * Soil Assessment, the crop's soil report: the latest assessment's summary,
 * or View soil report before the first one. Both open the crop's current
 * report, which works with an assessment, a soil test, both or neither.
 */
export default function ActivitySmartActions({
  activity,
}: {
  activity: TimelineActivity;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions");
  const actions = useTimelineActions();
  const requiredActions = activity.smart_actions.filter(
    (action) => action.required,
  );
  if (!requiredActions.length) return null;
  const reportAction = requiredActions.find(
    (action) => action.key === "soil_assessment",
  );
  const report = reportAction?.soil_report_summary ?? null;
  const open = actions.isPanelOpen(activity.id, "actions");
  const panelId = `activity-${activity.id}-smart-actions`;
  console.log(activity.smart_actions, "activity.smart_actions--");
  return (
    <section className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => actions.togglePanel(activity.id, "actions")}
        className="focus-visible:outline-success-600 flex min-h-12 w-full flex-wrap items-center gap-2 bg-gray-50 px-3 py-2 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 dark:bg-gray-800"
      >
        <span className="bg-theme-purple-500/10 text-theme-purple-500 flex size-7 items-center justify-center rounded-lg">
          <BoltIcon aria-hidden="true" className="size-4" />
        </span>
        <span className="flex-1 text-sm font-semibold text-gray-900 dark:text-white">
          {t("title")}
        </span>
        <AccordionChip>
          {t("tools", { count: requiredActions.length })}
        </AccordionChip>
        {activity.tools_remaining > 0 && (
          <AccordionChip tone="amber">
            {t("remaining", { count: activity.tools_remaining })}
          </AccordionChip>
        )}
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          id={panelId}
          className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          {requiredActions.map((action) => {
            return (
              <SmartActionCard
                key={action.key}
                action={action}
                onClick={() => actions.smartAction(activity, action)}
              />
            );
          })}
          {reportAction && (
            <div className="sm:col-span-2 xl:col-span-3">
              <SoilReportSummaryCard
                variant="timeline"
                summary={report}
                onView={() =>
                  actions.smartAction(activity, reportAction, {
                    screen: "current",
                  })
                }
                onCreate={
                  report
                    ? () =>
                        actions.smartAction(activity, reportAction, {
                          screen: "report",
                          assessmentId: report.assessment_id,
                          create: true,
                        })
                    : undefined
                }
                onHistory={() =>
                  actions.smartAction(activity, reportAction, {
                    screen: "history",
                  })
                }
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
