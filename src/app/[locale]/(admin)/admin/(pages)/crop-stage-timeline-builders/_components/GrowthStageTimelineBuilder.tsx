"use client";

import { useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import {
  loadStageTimelineBuilder,
  saveStageTimeline,
} from "@/actions/admin/cropStageTimelines";
import Badge from "@/components/admin/ui/badge/Badge";
import Button from "@/components/admin/ui/button/Button";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import Tooltip from "@/components/common/Tooltip";
import {
  CheckCircleIcon,
  ChevronDownIcon,
  CopyIcon,
  DocsIcon,
  PencilIcon,
  PlusIcon,
  SproutIcon,
} from "@/icons";
import type {
  StageTimelineConfiguration,
  TimelineOption,
} from "@/types/admin/cropStageTimeline";
import BuilderDialog, {
  buttonClass,
  primaryClass,
} from "../../crop-activity-timeline-builders/_components/BuilderDialog";
import TimelineRelationSelect from "../../crop-stage-timelines/_components/TimelineRelationSelect";
import StageTimelineConfirmDialog from "../../crop-stage-timelines/_components/StageTimelineConfirmDialog";
import { useLeaveGuard } from "../../soil-test-standards/_components/useLeaveGuard";
import StageTimelineCard, { type RecordOperation } from "./StageTimelineCard";
import StageTimelineToolbar, { emptyFilters } from "./StageTimelineToolbar";
import TimelineConfigurationDialog from "./TimelineConfigurationDialog";
import TimelineConfigurationSummary, {
  districtLabels,
  type TimelineLabels,
} from "./TimelineConfigurationSummary";
import CopyExistingTimelinesDialog from "./CopyExistingTimelinesDialog";
import {
  applicabilityKey,
  configuration,
  defaultConfiguration,
  hasChanges,
  hasMatch,
  newRecord,
  overlaps,
  readPreference,
  restoreConfiguration,
  savedRecord,
  timelinePayload,
  type TimelineRecord,
} from "./timelineRecords";

type LoadedWorkspace = NonNullable<
  Awaited<ReturnType<typeof loadStageTimelineBuilder>>["data"]
>;
type Workspace = Pick<
  LoadedWorkspace,
  "crop" | "states" | "varieties" | "seasons" | "cropSeasons"
> & {
  growth_stages: Omit<LoadedWorkspace["growth_stages"][number], "timelines">[];
};
type BuilderDialogState =
  | { kind: "crop" | "common" | "copy" }
  | { kind: "record"; key: string }
  | { kind: "confirm"; key: string; operation: RecordOperation | "discard" };

const panel =
  "shadow-theme-xs min-w-0 rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900";

function mergeOptions<T extends { id: number }>(current: T[], more: T[]) {
  return [
    ...new Map(
      [...current, ...more].map((option) => [option.id, option]),
    ).values(),
  ];
}

function workspaceLabels(data: LoadedWorkspace): TimelineLabels {
  const timelines = data.growth_stages.flatMap((stage) => stage.timelines);
  const states = data.states.map((state) => ({
    ...state,
    districts: [...state.districts],
  }));
  const knownDistricts = new Set(
    districtLabels(states).map((district) => district.id),
  );
  for (const region of timelines.flatMap((timeline) => timeline.regions)) {
    if (knownDistricts.has(region.id) || !region.state) continue;
    let state = states.find((item) => item.id === region.state?.id);
    if (!state) {
      state = {
        id: region.state.id,
        name: region.state.name ?? String(region.state.id),
        is_active: false,
        districts: [],
      };
      states.push(state);
    }
    state.districts.push({
      id: region.id,
      name: region.name ?? String(region.id),
      is_active: region.is_active,
    });
    knownDistricts.add(region.id);
  }
  return {
    states,
    varieties: mergeOptions(
      timelines.flatMap((timeline) =>
        timeline.varieties.map(({ id, name }) => ({
          id,
          label: name ?? String(id),
        })),
      ),
      data.varieties,
    ),
    seasons: mergeOptions(
      timelines.flatMap((timeline) =>
        timeline.seasons.map(({ id, name }) => ({
          id,
          label: name ?? String(id),
        })),
      ),
      [...data.seasons, ...data.cropSeasons],
    ),
    sources: mergeOptions(
      timelines.flatMap((timeline) =>
        timeline.knowledge_sources.map(({ id, title }) => ({
          id,
          label: title ?? String(id),
        })),
      ),
      data.sources,
    ),
  };
}

export default function GrowthStageTimelineBuilder({
  adminId,
  initialCrop,
  initialError,
}: {
  adminId: number;
  initialCrop: TimelineOption | null;
  initialError: string;
}) {
  const t = useTranslations("stageTimelineBuilder");
  const stageText = useTranslations("stageTimelines");
  const shared = useTranslations("timelineBuilder");
  const [selected, setSelected] = useState(initialCrop);
  const [workspace, setWorkspace] = useState<Workspace>();
  const [labels, setLabels] = useState<TimelineLabels>({
    varieties: [],
    seasons: [],
    sources: [],
    states: [],
  });
  const [records, setRecords] = useState<TimelineRecord[]>([]);
  const [common, setCommon] = useState<StageTimelineConfiguration | null>(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [compact, setCompact] = useState(false);
  const [dialog, setDialog] = useState<BuilderDialogState>();
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState(initialError);
  const [warning, setWarning] = useState("");
  const [pending, setPending] = useState<Set<string>>(new Set());
  const saves = useRef(new Set<string>());
  const loadRequest = useRef(0);
  const draftNumber = useRef(0);
  const dirty = records.some(hasChanges);
  const guard = useLeaveGuard(dirty);
  const storageKey = (id: number) =>
    `bhoomitraa:admin:stage-timeline-builder:${adminId}:${id}`;
  const stages = workspace?.growth_stages ?? [];
  const activeDialogRecord =
    dialog && "key" in dialog
      ? records.find(({ key }) => key === dialog.key)
      : undefined;
  const districts = districtLabels(labels.states);
  const displayedCommon = common ?? {
    ...defaultConfiguration(),
    season_scope: "specific" as const,
  };

  function savePreference(cropId: number, value: StageTimelineConfiguration) {
    try {
      localStorage.setItem(storageKey(cropId), JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  async function build() {
    if (!selected || loading || saves.current.size) return;
    const request = ++loadRequest.current;
    setDialog(undefined);
    setLoading(true);
    setFailure("");
    const saved = readPreference(storageKey(selected.id));
    try {
      const result = await loadStageTimelineBuilder(selected.id, saved);
      if (request !== loadRequest.current) return;
      if (!result.success || !result.data) {
        setFailure(result.message || t("loadFailed"));
        return;
      }
      const data = result.data;
      const restored = restoreConfiguration(saved, data);
      setWorkspace({
        crop: data.crop,
        states: data.states,
        varieties: data.varieties,
        seasons: data.seasons,
        cropSeasons: data.cropSeasons,
        growth_stages: data.growth_stages.map(
          ({ id, crop_id, code, name, sequence, is_active }) => ({
            id,
            crop_id,
            code,
            name,
            sequence,
            is_active,
          }),
        ),
      });
      setCommon(restored);
      setLabels(workspaceLabels(data));
      setRecords(
        data.growth_stages.flatMap((stage) =>
          stage.timelines.map((row) => savedRecord(row)),
        ),
      );
      setExpanded(
        new Set(data.growth_stages.slice(0, 2).map((stage) => stage.id)),
      );
      setFilters(emptyFilters);
      setWarning("");
      if (
        saved &&
        restored &&
        JSON.stringify(saved) !== JSON.stringify(restored)
      ) {
        const { season_scope, season_ids } = restored;
        const seasonsChanged =
          saved.season_scope !== season_scope ||
          saved.season_ids.join(",") !== season_ids.join(",");
        const migrated =
          !seasonsChanged ||
          savePreference(selected.id, { ...saved, season_scope, season_ids });
        setWarning(
          migrated
            ? t("preferenceAdjusted")
            : shared("feedback.storageUnavailable"),
        );
      }
    } catch {
      if (request === loadRequest.current) setFailure(t("loadFailed"));
    } finally {
      if (request === loadRequest.current) setLoading(false);
    }
  }

  function requestBuild(event: FormEvent) {
    event.preventDefault();
    if (
      !selected ||
      selected.id === workspace?.crop.id ||
      loading ||
      saves.current.size
    )
      return;
    if (dirty) setDialog({ kind: "crop" });
    else void build();
  }

  function updateRecord(
    key: string,
    update: (record: TimelineRecord) => TimelineRecord,
  ) {
    setRecords((previous) =>
      previous.map((record) => (record.key === key ? update(record) : record)),
    );
  }

  function draft(
    stageId: number,
    defaults: StageTimelineConfiguration,
    timing?: TimelineRecord["values"],
  ) {
    return newRecord(
      `draft-${++draftNumber.current}`,
      stageId,
      defaults,
      timing,
    );
  }

  function addDrafts(drafts: TimelineRecord[]) {
    setRecords((previous) => [...previous, ...drafts]);
    setExpanded(
      (previous) =>
        new Set([...previous, ...drafts.map(({ stageId }) => stageId)]),
    );
  }

  function addIndividualDraft(record: TimelineRecord) {
    addDrafts([record]);
    if (filters !== emptyFilters) setFilters(emptyFilters);
  }

  function addMissing() {
    if (!common) return;
    const target = applicabilityKey(common);
    const eligible = stages.filter((stage) => stage.is_active);
    const missing = eligible.filter(
      (stage) => !hasMatch(records, stage.id, target),
    );
    const overlap = missing.some((stage) =>
      records.some(
        (record) =>
          record.stageId === stage.id &&
          (overlaps(record.values, common) ||
            (record.saved && overlaps(record.saved.values, common))),
      ),
    );
    addDrafts(missing.map(({ id }) => draft(id, common)));
    setWarning(overlap ? t("overlapWarning") : "");
    toast.success(
      t("missingResult", {
        created: missing.length,
        skipped: eligible.length - missing.length,
      }),
    );
  }

  function copyTimelines(sources: TimelineRecord[]) {
    if (!common) return;
    const target = applicabilityKey(common);
    const drafts = sources.flatMap(({ stageId, saved }) =>
      saved && !hasMatch(records, stageId, target)
        ? [draft(stageId, common, saved.values)]
        : [],
    );
    const overlap = drafts.some(({ stageId }) =>
      records.some(
        (record) =>
          record.stageId === stageId &&
          (overlaps(record.values, common) ||
            (record.saved && overlaps(record.saved.values, common))),
      ),
    );
    addDrafts(drafts);
    setDialog(undefined);
    setWarning(overlap ? t("overlapWarning") : "");
    toast.success(t("copyResult", { count: drafts.length }));
  }

  async function save(record: TimelineRecord) {
    if (saves.current.has(record.key) || !hasChanges(record)) return;
    saves.current.add(record.key);
    setPending(new Set(saves.current));
    updateRecord(record.key, (row) => ({
      ...row,
      failure: undefined,
      errors: undefined,
    }));
    try {
      const result = await saveStageTimeline(
        record.saved?.id ?? null,
        timelinePayload(record),
      );
      if (result.success && result.data) {
        const saved = result.data;
        updateRecord(record.key, () => savedRecord(saved, record.key));
        toast.success(result.message || stageText("feedback.saved"));
      } else {
        const message = result.message || stageText("feedback.saveFailed");
        updateRecord(record.key, (row) => ({
          ...row,
          failure: message,
          errors: result.errors,
        }));
        toast.error(message);
      }
    } catch {
      const failure = stageText("feedback.saveFailed");
      updateRecord(record.key, (row) => ({ ...row, failure }));
      toast.error(failure);
    } finally {
      saves.current.delete(record.key);
      setPending(new Set(saves.current));
    }
  }

  function applyConfiguration(
    value: StageTimelineConfiguration,
    options: Pick<TimelineLabels, "varieties" | "seasons" | "sources">,
  ) {
    setLabels((previous) => ({
      ...previous,
      varieties: mergeOptions(previous.varieties, options.varieties),
      seasons: mergeOptions(previous.seasons, options.seasons),
      sources: mergeOptions(previous.sources, options.sources),
    }));
    if (dialog?.kind === "common" && workspace) {
      setCommon(value);
      if (savePreference(workspace.crop.id, value)) {
        toast.success(shared("feedback.configSaved"));
      } else {
        toast.error(shared("feedback.storageUnavailable"));
      }
    } else if (activeDialogRecord) {
      updateRecord(activeDialogRecord.key, (row) => ({
        ...row,
        values: { ...row.values, ...value },
        failure: undefined,
        errors: undefined,
      }));
    }
    setDialog(undefined);
  }

  const query = filters.search.trim().toLocaleLowerCase();
  const constrained = !!(
    filters.status ||
    filters.variety ||
    filters.season ||
    filters.district
  );
  const grouped = new Map<number, TimelineRecord[]>();
  for (const record of records) {
    const items = grouped.get(record.stageId) ?? [];
    items.push(record);
    grouped.set(record.stageId, items);
  }
  const stats = {
    stages: stages.length,
    saved: records.filter(({ saved }) => saved).length,
    active: records.filter(({ saved }) => saved?.active).length,
    drafts: records.filter(({ saved }) => !saved).length,
  };
  const visible = stages.flatMap((stage) => {
    const name = stage.name ?? stage.code;
    const stageMatch =
      !query ||
      [name, stage.code].some((value) =>
        value.toLocaleLowerCase().includes(query),
      );
    const all = grouped.get(stage.id) ?? [];
    const shown = all.filter(({ saved, values }) => {
      if (
        (filters.status &&
          filters.status !==
            (saved ? (saved.active ? "active" : "inactive") : "draft")) ||
        (filters.variety &&
          values.variety_scope !== "all" &&
          !values.crop_variety_ids.includes(Number(filters.variety))) ||
        (filters.season &&
          values.season_scope !== "all" &&
          !values.season_ids.includes(Number(filters.season))) ||
        (filters.district &&
          values.region_scope !== "all" &&
          !values.region_ids.includes(Number(filters.district)))
      )
        return false;
      return (
        stageMatch ||
        [
          ...(saved
            ? [String(saved.id), stageText("recordId", { id: saved.id })]
            : [t("newTimeline")]),
          ...labels.varieties
            .filter(({ id }) => values.crop_variety_ids.includes(id))
            .map(({ label }) => label),
          ...labels.seasons
            .filter(({ id }) => values.season_ids.includes(id))
            .map(({ label }) => label),
          ...labels.sources
            .filter(({ id }) => values.knowledge_source_ids.includes(id))
            .map(({ label }) => label),
          ...districts
            .filter(({ id }) => values.region_ids.includes(id))
            .flatMap(({ name, state }) => [name, state]),
        ].some((value) => value.toLocaleLowerCase().includes(query))
      );
    });
    return shown.length || (stageMatch && !constrained)
      ? [{ stage, name, shown, count: all.length }]
      : [];
  });

  const icons = {
    stages: SproutIcon,
    saved: DocsIcon,
    active: CheckCircleIcon,
    drafts: PencilIcon,
  };
  const closeDialog = () => setDialog(undefined);
  const cropName =
    workspace?.crop.name ??
    (workspace ? stageText("recordId", { id: workspace.crop.id }) : "");
  const recordName = activeDialogRecord?.saved
    ? stageText("recordName", {
        crop: cropName,
        stage:
          stages.find(({ id }) => id === activeDialogRecord.stageId)?.name ??
          stageText("recordId", { id: activeDialogRecord.stageId }),
      }) +
      " " +
      stageText("recordId", { id: activeDialogRecord.saved.id })
    : t("newTimeline");

  return (
    <div className="min-w-0 space-y-5" aria-busy={loading}>
      <form
        onSubmit={requestBuild}
        className={`${panel} flex flex-wrap items-end gap-3 p-4 sm:p-5`}
      >
        <div className="min-w-0 flex-1 max-sm:basis-full">
          <TimelineRelationSelect
            kind="crop"
            id="stage-builder-crop"
            label={stageText("fields.crop")}
            value={selected ? String(selected.id) : ""}
            initialSelection={initialCrop}
            onChange={() => {}}
            onSelectionChange={(crop) => {
              setSelected(crop);
              setFailure("");
            }}
            placeholder={t("selectCrop")}
            disabled={loading}
            required
            clearable
          />
        </div>
        <button
          type="submit"
          className={primaryClass}
          disabled={
            !selected ||
            selected.id === workspace?.crop.id ||
            loading ||
            pending.size > 0
          }
        >
          {t("build")}
        </button>
      </form>
      {failure && (
        <div
          role="alert"
          className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 text-sm"
        >
          <p>{failure}</p>
          {selected && selected.id !== workspace?.crop.id && (
            <button
              type="button"
              className={buttonClass}
              onClick={() => {
                if (dirty) setDialog({ kind: "crop" });
                else void build();
              }}
            >
              {stageText("retry")}
            </button>
          )}
        </div>
      )}
      {loading && (
        <SuspenseFallback variant="page" title={shared("loadingWorkspace")} />
      )}
      {!workspace && !loading && !failure && (
        <p
          className={`${panel} p-6 text-center text-sm text-gray-500 dark:text-gray-400`}
        >
          {t("chooseCrop")}
        </p>
      )}
      {workspace && !loading && (
        <>
          <section className={`${panel} space-y-4 p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-400 flex size-12 shrink-0 items-center justify-center rounded-xl">
                  <SproutIcon aria-hidden="true" className="size-7" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold wrap-break-word text-gray-900 dark:text-white">
                    {cropName}
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {t("commonConfiguration")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={buttonClass}
                onClick={() => setDialog({ kind: "common" })}
              >
                {t("editConfiguration")}
              </button>
            </div>
            <TimelineConfigurationSummary
              labels={labels}
              value={displayedCommon}
              common
            />
            {!common && (
              <p
                role="status"
                className="bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300 rounded-lg p-3 text-sm"
              >
                {t("noCropSeasons")}
              </p>
            )}
          </section>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(Object.keys(stats) as (keyof typeof stats)[]).map((key) => {
              const Icon = icons[key];
              return (
                <div
                  key={key}
                  className={`${panel} flex flex-wrap items-center gap-3 p-3 sm:p-4`}
                >
                  <span className="bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-400 flex size-9 shrink-0 items-center justify-center rounded-lg">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-xs text-gray-500 dark:text-gray-400">
                      {t(`stats.${key}`)}
                    </dt>
                    <dd className="text-xl font-semibold text-gray-900 dark:text-white">
                      {stats[key]}
                    </dd>
                  </div>
                </div>
              );
            })}
          </dl>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`inline-flex items-center gap-2 ${buttonClass}`}
              disabled={!common || !stages.some((stage) => stage.is_active)}
              onClick={addMissing}
            >
              <PlusIcon aria-hidden="true" className="size-4" />
              {t("addMissing")}
            </button>
            <button
              type="button"
              className={`inline-flex items-center gap-2 ${buttonClass}`}
              disabled={!common || !stats.saved}
              onClick={() => setDialog({ kind: "copy" })}
            >
              <CopyIcon aria-hidden="true" className="size-4" />
              {t("copy")}
            </button>
          </div>
          {warning && (
            <p
              role="status"
              className="bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300 rounded-lg p-3 text-sm"
            >
              {warning}
            </p>
          )}
          {!!stages.length && (
            <StageTimelineToolbar
              filters={filters}
              onChange={setFilters}
              varieties={workspace.varieties}
              seasons={workspace.seasons}
              states={workspace.states}
              compact={compact}
              onView={setCompact}
              onExpand={(open) =>
                setExpanded(new Set(open ? stages.map(({ id }) => id) : []))
              }
            />
          )}
          {!visible.length && (
            <p
              className={`${panel} p-6 text-center text-sm text-gray-500 dark:text-gray-400`}
            >
              {t(stages.length ? "noMatches" : "noStages")}
            </p>
          )}
          <div
            className={
              compact ? "space-y-4" : "relative ps-22 pt-1 max-sm:ps-12"
            }
          >
            {!compact && !!visible.length && (
              <span
                aria-hidden="true"
                className="absolute start-9.5 top-8 bottom-6 w-1 rounded-full bg-gray-300 max-sm:start-4.5 dark:bg-gray-700"
              />
            )}
            {visible.map(({ stage, name, shown, count }) => {
              const open = expanded.has(stage.id);
              const toggle = open ? "regions.collapse" : "regions.expand";
              const addTimeline = () => {
                if (common) addIndividualDraft(draft(stage.id, common));
              };
              return (
                <section
                  key={stage.id}
                  aria-labelledby={`builder-stage-${stage.id}`}
                  className={`${panel} relative ${compact ? "p-3" : "mb-5 p-4 last:mb-0"}`}
                >
                  {!compact && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute -start-6 top-10 h-0.5 w-6 bg-gray-300 max-sm:-start-3 max-sm:top-8 max-sm:w-3 dark:bg-gray-700"
                      />
                      <span
                        aria-hidden="true"
                        className="bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-950 dark:text-brand-400 dark:ring-brand-900 absolute -start-19 top-3 flex size-14 items-center justify-center rounded-2xl border-4 border-gray-50 ring-1 max-sm:-start-12 max-sm:size-10 max-sm:rounded-xl dark:border-gray-950"
                      >
                        <SproutIcon className="size-7 max-sm:size-5" />
                      </span>
                    </>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2
                        id={`builder-stage-${stage.id}`}
                        className="text-base font-semibold wrap-break-word text-gray-900 dark:text-white"
                      >
                        {name}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {t("sequence", { sequence: stage.sequence })}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge color="light">
                        {t("timelineCount", { count })}
                      </Badge>
                      <button
                        type="button"
                        className={primaryClass}
                        disabled={!common}
                        onClick={addTimeline}
                      >
                        {t("addTimeline")}
                      </button>
                      <Tooltip content={stageText(toggle, { name })}>
                        <button
                          type="button"
                          aria-label={stageText(toggle, { name })}
                          aria-expanded={open}
                          aria-controls={`builder-timelines-${stage.id}`}
                          className={`${buttonClass} px-2`}
                          onClick={() =>
                            setExpanded((previous) => {
                              const next = new Set(previous);
                              if (open) next.delete(stage.id);
                              else next.add(stage.id);
                              return next;
                            })
                          }
                        >
                          <ChevronDownIcon
                            aria-hidden="true"
                            className={`size-4 ${open ? "rotate-180" : ""}`}
                          />
                        </button>
                      </Tooltip>
                    </div>
                  </div>
                  <div
                    id={`builder-timelines-${stage.id}`}
                    hidden={!open}
                    className="mt-4 space-y-3"
                  >
                    {open &&
                      (shown.length ? (
                        shown.map((record) => (
                          <StageTimelineCard
                            key={record.key}
                            record={record}
                            labels={labels}
                            compact={compact}
                            busy={pending.has(record.key)}
                            onTiming={(field, value) =>
                              updateRecord(record.key, (row) => ({
                                ...row,
                                values: { ...row.values, [field]: value },
                                errors: { ...row.errors, [field]: [] },
                                failure: undefined,
                              }))
                            }
                            onSave={() => void save(record)}
                            onConfigure={() =>
                              setDialog({ kind: "record", key: record.key })
                            }
                            onDuplicate={() =>
                              addIndividualDraft(
                                draft(
                                  record.stageId,
                                  record.values,
                                  record.values,
                                ),
                              )
                            }
                            onDiscard={() =>
                              setDialog({
                                kind: "confirm",
                                key: record.key,
                                operation: "discard",
                              })
                            }
                            onConfirm={(operation) =>
                              setDialog({
                                kind: "confirm",
                                key: record.key,
                                operation,
                              })
                            }
                          />
                        ))
                      ) : (
                        <p className="rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-500 dark:bg-gray-800/50 dark:text-gray-400">
                          {t(count ? "noMatches" : "emptyStage")}
                        </p>
                      ))}
                    {open && (
                      <Button
                        variant="outline"
                        className="w-full"
                        disabled={!common}
                        onClick={addTimeline}
                      >
                        <span className="text-brand-600 dark:text-brand-400 inline-flex items-center gap-2">
                          <PlusIcon aria-hidden="true" className="size-4" />
                          {t("addStageTimeline")}
                        </span>
                      </Button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
      {workspace &&
        (dialog?.kind === "common" ||
          (dialog?.kind === "record" && activeDialogRecord)) && (
          <TimelineConfigurationDialog
            cropId={workspace.crop.id}
            value={activeDialogRecord?.values ?? displayedCommon}
            labels={labels}
            common={dialog.kind === "common"}
            cropSeasons={workspace.cropSeasons}
            savedDistricts={activeDialogRecord?.saved?.values.region_ids ?? []}
            commonValues={common}
            onSave={applyConfiguration}
            onClose={closeDialog}
          />
        )}
      {dialog?.kind === "copy" && common && (
        <CopyExistingTimelinesDialog
          stages={stages}
          records={records}
          common={common}
          labels={labels}
          onCopy={copyTimelines}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "confirm" &&
        activeDialogRecord &&
        (activeDialogRecord.saved && dialog.operation !== "discard" ? (
          <StageTimelineConfirmDialog
            timeline={activeDialogRecord.saved}
            name={recordName}
            operation={dialog.operation}
            onClose={closeDialog}
            onSuccess={(updated) => {
              if (updated)
                updateRecord(activeDialogRecord.key, () =>
                  savedRecord(updated, activeDialogRecord.key),
                );
              else
                setRecords((previous) =>
                  previous.filter(({ key }) => key !== activeDialogRecord.key),
                );
            }}
          />
        ) : (
          <BuilderDialog
            title={
              dialog.operation === "discard"
                ? shared("discardPrompt")
                : stageText("actions.delete")
            }
            description={
              dialog.operation === "discard"
                ? shared("discardDescription")
                : t("deleteDraft")
            }
            onClose={closeDialog}
            submitLabel={
              dialog.operation === "discard"
                ? shared("discard")
                : stageText("actions.delete")
            }
            onSubmit={(event) => {
              event.preventDefault();
              const saved = activeDialogRecord.saved;
              if (saved)
                updateRecord(activeDialogRecord.key, (row) => ({
                  ...row,
                  values: { ...saved.values, ...configuration(saved.values) },
                  failure: undefined,
                  errors: undefined,
                }));
              else
                setRecords((previous) =>
                  previous.filter(({ key }) => key !== activeDialogRecord.key),
                );
              closeDialog();
            }}
          />
        ))}
      {dialog?.kind === "crop" && (
        <BuilderDialog
          title={shared("discardPrompt")}
          description={t("switchCrop")}
          onClose={closeDialog}
          submitLabel={t("build")}
          onSubmit={(event) => {
            event.preventDefault();
            void build();
          }}
        />
      )}
      {guard.confirming && (
        <BuilderDialog
          title={shared("discardPrompt")}
          description={shared("discardDescription")}
          onClose={guard.stay}
          submitLabel={shared("discard")}
          onSubmit={(event) => {
            event.preventDefault();
            guard.discard();
          }}
        />
      )}
    </div>
  );
}
