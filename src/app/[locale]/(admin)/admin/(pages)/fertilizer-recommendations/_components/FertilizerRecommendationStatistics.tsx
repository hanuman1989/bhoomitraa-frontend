import { useTranslations } from "next-intl";
import {
  MapLayersIcon,
  CheckCircleIcon,
  LeafIcon,
  FlaskConicalIcon,
  CheckLineIcon,
} from "@/icons";
import type { FertilizerRecommendationStatistics as Statistics } from "@/types/admin/fertilizerRecommendation";

export default function FertilizerRecommendationStatistics({
  statistics,
}: {
  statistics: Statistics;
}) {
  const t = useTranslations("fertilizerRecommendations.statistics");
  const cards = [
    {
      key: "total",
      icon: MapLayersIcon,
      color:
        "bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-300",
    },
    {
      key: "general_coverage",
      icon: LeafIcon,
      color:
        "bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-400",
    },
    {
      key: "soil_test_based_coverage",
      icon: FlaskConicalIcon,
      color:
        "bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-300",
    },
    {
      key: "verified",
      icon: CheckCircleIcon,
      color:
        "bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-400",
    },
    {
      key: "active",
      icon: CheckLineIcon,
      color:
        "bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-300",
    },
  ] as const;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {cards.map(({ key, icon: Icon, color }) => (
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
            <p className="text-title-sm font-semibold text-gray-900 dark:text-white">
              {statistics[key]}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">{t(key)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
