import { useTranslations } from "next-intl";
import {
  MapLayersIcon,
  CheckCircleIcon,
  TimeIcon,
  CloseLineIcon,
  ShieldCheckIcon,
} from "@/icons";
import type { SoilTreatmentStatistics as Statistics } from "@/types/admin/soilTreatment";

export default function SoilTreatmentStatistics({
  values,
}: {
  values: Statistics;
}) {
  const t = useTranslations("soilTreatments.statistics");
  const cards = [
    {
      key: "total",
      Icon: MapLayersIcon,
      color:
        "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300",
    },
    {
      key: "verified",
      Icon: CheckCircleIcon,
      color:
        "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
    },
    {
      key: "pending",
      Icon: TimeIcon,
      color:
        "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
    },
    {
      key: "rejected",
      Icon: CloseLineIcon,
      color:
        "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400",
    },
    {
      key: "active",
      Icon: ShieldCheckIcon,
      color:
        "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300",
    },
  ] as const;
  return (
    <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {cards.map(({ key, Icon, color }) => (
        <div
          key={key}
          className="shadow-theme-xs flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
        >
          <span
            className={`flex size-12 shrink-0 items-center justify-center rounded-full ${color}`}
          >
            <Icon aria-hidden="true" className="size-6" />
          </span>
          <div>
            <p className="text-title-sm font-semibold text-gray-950 dark:text-white">
              {values[key]}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">{t(key)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
