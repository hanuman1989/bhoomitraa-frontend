"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import FilterSelect from "@/components/admin/common/FilterSelect";
import type {
  StageTimelineBuilderData,
  StageTimelineConfiguration,
} from "@/types/admin/cropStageTimeline";
import BuilderDialog from "../../crop-activity-timeline-builders/_components/BuilderDialog";
import TimelineConfigurationSummary, {
  type TimelineLabels,
} from "./TimelineConfigurationSummary";
import {
  applicabilityKey,
  hasMatch,
  type TimelineRecord,
} from "./timelineRecords";

export default function CopyExistingTimelinesDialog({
  stages,
  records,
  common,
  labels,
  onCopy,
  onClose,
}: {
  stages: Omit<
    StageTimelineBuilderData["growth_stages"][number],
    "timelines"
  >[];
  records: TimelineRecord[];
  common: StageTimelineConfiguration;
  labels: TimelineLabels;
  onCopy: (sources: TimelineRecord[]) => void;
  onClose: () => void;
}) {
  const t = useTranslations("stageTimelineBuilder");
  const stageText = useTranslations("stageTimelines");
  const [selectedSource, setSelectedSource] = useState("");
  const [chosen, setChosen] = useState<Record<number, string>>({});
  const groups = new Map<string, TimelineRecord[]>();
  for (const record of records) {
    if (!record.saved) continue;
    const key = applicabilityKey(record.saved.values);
    groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  const sources = groups.get(selectedSource) ?? [];
  const source = sources[0]?.saved?.values;
  const target = applicabilityKey(common);
  const preview = stages.flatMap((stage) => {
    const candidates = sources.filter((record) => record.stageId === stage.id);
    if (!candidates.length) return [];
    const skipped = hasMatch(records, stage.id, target);
    const selected =
      candidates.length === 1
        ? candidates[0]
        : candidates.find((record) => record.key === chosen[stage.id]);
    return [{ stage, candidates, skipped, selected }];
  });
  const ready = preview.flatMap(({ skipped, selected }) =>
    !skipped && selected ? [selected] : [],
  );
  const unresolved = preview.some(
    ({ skipped, selected }) => !skipped && !selected,
  );

  function optionLabel(record: TimelineRecord) {
    const values = record.saved?.values;
    if (!values) return "";
    const names = (ids: number[], options: { id: number; label: string }[]) => {
      const first = ids
        .slice(0, 5)
        .map(
          (id) =>
            options.find((item) => item.id === id)?.label ??
            stageText("recordId", { id }),
        );
      if (ids.length > first.length)
        first.push(t("more", { count: ids.length - first.length }));
      return first.join(", ");
    };
    const varieties =
      values.variety_scope === "all"
        ? stageText("applicability.allVarieties")
        : names(values.crop_variety_ids, labels.varieties);
    const seasons =
      values.season_scope === "all"
        ? stageText("applicability.allSeasons")
        : names(values.season_ids, labels.seasons);
    const regions =
      values.region_scope === "all"
        ? stageText("regions.all")
        : names(
            values.region_ids,
            labels.states.flatMap((state) =>
              state.districts.map(({ id, name }) => ({ id, label: name })),
            ),
          );
    return [varieties, seasons, regions].join(" · ");
  }

  return (
    <BuilderDialog
      title={t("copy")}
      description={t("copyReview")}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        if (ready.length && !unresolved) onCopy(ready);
      }}
      extraActions={
        <button
          type="submit"
          disabled={!ready.length || unresolved}
          className="bg-brand-600 hover:bg-brand-700 h-9 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          {t("copyDrafts")}
        </button>
      }
      wide
    >
      <div className="space-y-4">
        <FilterSelect
          id="stage-builder-copy-source"
          label={t("sourceConfiguration")}
          value={selectedSource}
          onChange={(event: React.ChangeEvent<HTMLSelectElement>) => {
            setSelectedSource(event.target.value);
            setChosen({});
          }}
        >
          <option value="">{t("chooseSource")}</option>
          {[...groups].map(([key, group]) => (
            <option key={key} value={key}>
              {optionLabel(group[0])}
            </option>
          ))}
        </FilterSelect>
        {source && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
              {t("sourceCountRecords", { count: sources.length })}
            </h3>
            <TimelineConfigurationSummary
              value={source}
              labels={labels}
              showSources={false}
            />
          </section>
        )}
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            {t("targetConfiguration")}
          </h3>
          <TimelineConfigurationSummary value={common} labels={labels} common />
        </section>
        {source && (
          <section aria-label={t("copyPreview")} className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
              {t("copyPreview")}
            </h3>
            {preview.map(({ stage, candidates, skipped, selected }) => {
              const name = stage.name ?? stage.code;
              const timing = (record: TimelineRecord) =>
                stageText("daysRange", {
                  min: record.saved?.values.days_after_sowing_min ?? "",
                  max: record.saved?.values.days_after_sowing_max ?? "",
                });
              return (
                <div
                  key={stage.id}
                  className="rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-700"
                >
                  <p className="font-medium break-words text-gray-900 dark:text-white">
                    {name}
                  </p>
                  {skipped ? (
                    <p className="text-gray-500 dark:text-gray-400">
                      {t("matchingTarget")}
                    </p>
                  ) : candidates.length > 1 ? (
                    <FilterSelect
                      id={`copy-stage-${stage.id}`}
                      label={t("resolveSource", { stage: name })}
                      value={chosen[stage.id] ?? ""}
                      onChange={(event: React.ChangeEvent<HTMLSelectElement>) =>
                        setChosen((previous) => ({
                          ...previous,
                          [stage.id]: event.target.value,
                        }))
                      }
                    >
                      <option value="">{t("chooseSourceRecord")}</option>
                      {candidates.map((record) => (
                        <option key={record.key} value={record.key}>
                          {stageText("recordId", {
                            id: record.saved?.id ?? "",
                          })}{" "}
                          · {timing(record)}
                        </option>
                      ))}
                    </FilterSelect>
                  ) : (
                    selected && (
                      <p className="text-gray-600 dark:text-gray-300">
                        {timing(selected)}
                      </p>
                    )
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>
    </BuilderDialog>
  );
}
