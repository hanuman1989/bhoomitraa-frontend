"use client";
import type { TimelineActivity } from "@/types/account/cropTimeline";
import { useTimelineActions } from "./TimelineActions";
import SmartActionCard from "./SmartActionCard";

/**
 * One card per smart action configured on the activity template, then, with
 * Soil Assessment, the crop's soil report: the latest assessment's summary,
 * or View soil report before the first one. Both open the crop's current
 * report, which works with an assessment, a soil test, both or neither.
 */
export default function ActivityInformaticSmartActions({
  activity,
}: {
  activity: TimelineActivity;
}) {
  const actions = useTimelineActions();
  const informaticActions = activity.smart_actions.filter(
    (action) => !action.required,
  );
  if (!informaticActions.length) return null;
  return (
    <section className="overflow-hidden">
      <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 xl:grid-cols-3">
        {informaticActions.map((action) => {
          return (
            <SmartActionCard
              key={action.key}
              action={action}
              onClick={() => actions.smartAction(activity, action)}
            />
          );
        })}
      </div>
    </section>
  );
}
