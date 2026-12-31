"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Input from "@/components/admin/form/input/InputField";
import type { TemplateSelectionOption } from "@/types/admin/cropActivityTemplate";
import type {
  StageTimelineConfiguration,
  TimelineState,
} from "@/types/admin/cropStageTimeline";
import BuilderDialog from "../../crop-activity-timeline-builders/_components/BuilderDialog";

export interface TimelineLabels {
  varieties: TemplateSelectionOption[];
  seasons: TemplateSelectionOption[];
  sources: TemplateSelectionOption[];
  states: TimelineState[];
}

export function districtLabels(states: TimelineState[]) {
  return states.flatMap((state) =>
    state.districts.map((district) => ({
      ...district,
      stateId: state.id,
      state: state.name,
    })),
  );
}

type SelectedItem = {
  id: number;
  label: string;
  stateId?: number;
  state?: string;
};

export default function TimelineConfigurationSummary({
  value,
  labels,
  showSources = true,
  common = false,
}: {
  value: StageTimelineConfiguration;
  labels: TimelineLabels;
  showSources?: boolean;
  common?: boolean;
}) {
  const t = useTranslations("stageTimelineBuilder");
  const stage = useTranslations("stageTimelines");
  const [details, setDetails] = useState<"varieties" | "regions" | null>(null);
  const [search, setSearch] = useState("");
  const districts = districtLabels(labels.states);
  const varietyItems = value.crop_variety_ids.map((id): SelectedItem => ({
    id,
    label:
      labels.varieties.find((item) => item.id === id)?.label ??
      stage("recordId", { id }),
  }));
  const regionItems = value.region_ids.map((id): SelectedItem => {
    const item = districts.find((district) => district.id === id);
    return {
      id,
      label: item?.name ?? stage("recordId", { id }),
      stateId: item?.stateId,
      state: item?.state,
    };
  });

  function preview(items: SelectedItem[], kind: "varieties" | "regions") {
    return (
      <>
        {items
          .slice(0, 5)
          .map((item) => item.label)
          .join(", ") || stage("notAvailable")}
        {items.length > 5 && (
          <button
            type="button"
            className="text-brand-600 dark:text-brand-400 ms-2 font-medium underline underline-offset-2"
            onClick={() => {
              setSearch("");
              setDetails(kind);
            }}
          >
            {t("viewMore", { count: items.length - 5 })}
          </button>
        )}
      </>
    );
  }

  const selected = details === "regions" ? regionItems : varietyItems;
  const groups = new Map<
    number | undefined,
    { name?: string; items: SelectedItem[] }
  >();
  if (details) {
    const query = search.trim().toLocaleLowerCase();
    for (const item of selected) {
      if (
        !`${item.label} ${item.state ?? ""}`.toLocaleLowerCase().includes(query)
      )
        continue;
      const group = groups.get(item.stateId) ?? { name: item.state, items: [] };
      group.items.push(item);
      groups.set(item.stateId, group);
    }
  }

  return (
    <>
      <dl className="grid min-w-0 gap-x-5 gap-y-2 text-sm sm:grid-cols-2 xl:grid-cols-4">
        <div className="min-w-0">
          <dt className="text-xs font-medium text-gray-500 dark:text-gray-400">
            {stage("fields.varietyApplicability")}
          </dt>
          <dd className="wrap-break-word text-gray-800 dark:text-gray-200">
            {value.variety_scope === "all"
              ? stage("applicability.allVarieties")
              : preview(varietyItems, "varieties")}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-medium text-gray-500 dark:text-gray-400">
            {stage(common ? "fields.seasons" : "fields.seasonApplicability")}
          </dt>
          <dd className="wrap-break-word text-gray-800 dark:text-gray-200">
            {value.season_scope === "all"
              ? stage("applicability.allSeasons")
              : value.season_ids
                  .map(
                    (id) =>
                      labels.seasons.find((item) => item.id === id)?.label ??
                      stage("recordId", { id }),
                  )
                  .join(", ") || stage("notAvailable")}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-medium text-gray-500 dark:text-gray-400">
            {stage("regions.scope")}
          </dt>
          <dd className="wrap-break-word text-gray-800 dark:text-gray-200">
            {value.region_scope === "all"
              ? stage("regions.all")
              : preview(regionItems, "regions")}
          </dd>
        </div>
        {showSources && (
          <div>
            <dt className="text-xs font-medium text-gray-500 dark:text-gray-400">
              {t("sources")}
            </dt>
            <dd className="text-gray-800 dark:text-gray-200">
              {t("sourceCount", { count: value.knowledge_source_ids.length })}
            </dd>
          </div>
        )}
      </dl>
      {details && (
        <BuilderDialog
          title={t(
            details === "regions" ? "selectedRegions" : "selectedVarieties",
          )}
          description={t("selectedCount", { count: selected.length })}
          onClose={() => setDetails(null)}
        >
          <div className="space-y-4">
            <Input
              aria-label={stage("filters.keyword")}
              placeholder={
                details === "regions"
                  ? stage("regions.search")
                  : t("searchVarieties")
              }
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="max-h-72 space-y-3 overflow-y-auto text-sm text-gray-700 dark:text-gray-300">
              {!groups.size && <p>{stage("relations.empty")}</p>}
              {[...groups].map(([id, group]) => (
                <div key={id ?? "ungrouped"}>
                  {group.name && (
                    <h3 className="font-semibold">{group.name}</h3>
                  )}
                  <ul className="space-y-1 py-1">
                    {group.items.map((item) => (
                      <li key={item.id}>{item.label}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </BuilderDialog>
      )}
    </>
  );
}
