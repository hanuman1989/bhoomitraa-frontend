"use client";

import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import Badge from "@/components/admin/ui/badge/Badge";
import { DocsIcon, HorizontaLDots } from "@/icons";
import {
  buttonClass,
  primaryClass,
} from "../../crop-activity-timeline-builders/_components/BuilderDialog";
import TimelineConfigurationSummary, {
  type TimelineLabels,
} from "./TimelineConfigurationSummary";
import {
  hasChanges,
  validDay,
  type TimelineRecord,
  type TimelineValues,
} from "./timelineRecords";

export type RecordOperation = "delete" | "activate" | "deactivate";
type Timing = Pick<
  TimelineValues,
  "days_after_sowing_min" | "days_after_sowing_max"
>;

export default function StageTimelineCard({
  record,
  labels,
  busy,
  compact,
  onTiming,
  onSave,
  onConfigure,
  onDuplicate,
  onDiscard,
  onConfirm,
}: {
  record: TimelineRecord;
  labels: TimelineLabels;
  busy: boolean;
  compact: boolean;
  onTiming: (field: keyof Timing, value: string) => void;
  onSave: () => void;
  onConfigure: () => void;
  onDuplicate: () => void;
  onDiscard: () => void;
  onConfirm: (operation: RecordOperation) => void;
}) {
  const t = useTranslations("stageTimelineBuilder");
  const stage = useTranslations("stageTimelines");
  const {
    register,
    getValues,
    handleSubmit,
    clearErrors,
    formState: { errors },
  } = useForm<Timing>({
    values: {
      days_after_sowing_min: record.values.days_after_sowing_min,
      days_after_sowing_max: record.values.days_after_sowing_max,
    },
  });
  const { saved } = record;
  const dirty = hasChanges(record);
  const name = saved ? stage("recordId", { id: saved.id }) : t("newTimeline");
  const min = `${record.key}-min`;
  const max = `${record.key}-max`;
  const minError =
    errors.days_after_sowing_min?.message ??
    record.errors?.days_after_sowing_min?.[0];
  const maxError =
    errors.days_after_sowing_max?.message ??
    record.errors?.days_after_sowing_max?.[0];
  const otherErrors = Object.entries(record.errors ?? {})
    .filter(
      ([key]) =>
        key !== "days_after_sowing_min" && key !== "days_after_sowing_max",
    )
    .flatMap(([, messages]) => messages);
  const status = saved?.active ? "deactivate" : "activate";
  const item =
    "w-full rounded-lg px-3 py-2 text-start text-sm text-gray-700 data-focus:bg-brand-50 data-disabled:opacity-50 dark:text-gray-200 dark:data-focus:bg-gray-800";

  return (
    <article
      aria-label={name}
      aria-busy={busy}
      className={`min-w-0 rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 ${compact ? "p-3" : "p-4"}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <DocsIcon aria-hidden="true" className="text-brand-500 size-5" />
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            {name}
          </h3>
          <Badge color={saved?.active ? "success" : "light"}>
            {stage(saved?.active ? "active" : "inactive")}
          </Badge>
          {saved && dirty && (
            <Badge color="warning">{t("unsavedChanges")}</Badge>
          )}
        </div>
        <Menu>
          <MenuButton
            disabled={busy}
            aria-label={stage("actionsFor", { name })}
            className="focus-visible:outline-brand-500 flex size-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 focus-visible:outline-2 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <HorizontaLDots aria-hidden="true" className="size-5" />
          </MenuButton>
          <MenuItems
            anchor="bottom end"
            portal
            className="shadow-theme-lg z-99999 w-56 rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-700 dark:bg-gray-900"
          >
            <MenuItem>
              <button type="button" className={item} onClick={onDuplicate}>
                {t("duplicate")}
              </button>
            </MenuItem>
            {saved && dirty && (
              <MenuItem>
                <button type="button" className={item} onClick={onDiscard}>
                  {t("discardEdits")}
                </button>
              </MenuItem>
            )}
            {saved && (
              <MenuItem disabled={dirty}>
                <button
                  type="button"
                  disabled={dirty}
                  className={item}
                  onClick={() => onConfirm(status)}
                >
                  {stage(`actions.${status}`)}
                </button>
              </MenuItem>
            )}
            <MenuItem>
              <button
                type="button"
                className={`${item} text-error-600 dark:text-error-400`}
                onClick={() => onConfirm("delete")}
              >
                {stage("actions.delete")}
              </button>
            </MenuItem>
          </MenuItems>
        </Menu>
      </div>
      <TimelineConfigurationSummary value={record.values} labels={labels} />
      {saved && dirty && (
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {t("statusRequiresSaved")}
        </p>
      )}
      <form
        className="mt-3 space-y-3"
        noValidate
        onSubmit={handleSubmit(onSave)}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor={min}>{stage("form.min")}</Label>
            <Input
              id={min}
              type="text"
              inputMode="numeric"
              disabled={busy}
              error={!!minError}
              aria-required="true"
              aria-invalid={!!minError}
              aria-describedby={minError ? `${min}-error` : undefined}
              {...register("days_after_sowing_min", {
                validate: (value) =>
                  validDay(value) || stage("validation.days"),
                onChange: (event) => {
                  clearErrors("days_after_sowing_max");
                  onTiming("days_after_sowing_min", event.target.value);
                },
              })}
            />
            {minError && (
              <p
                id={`${min}-error`}
                role="alert"
                className="text-error-600 dark:text-error-400 mt-1 text-xs"
              >
                {minError}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor={max}>{stage("form.max")}</Label>
            <Input
              id={max}
              type="text"
              inputMode="numeric"
              disabled={busy}
              error={!!maxError}
              aria-required="true"
              aria-invalid={!!maxError}
              aria-describedby={maxError ? `${max}-error` : undefined}
              {...register("days_after_sowing_max", {
                validate: (value) => {
                  if (!validDay(value)) return stage("validation.days");
                  const from = getValues("days_after_sowing_min");
                  return (
                    !validDay(from) ||
                    Number(value) >= Number(from) ||
                    stage("validation.range")
                  );
                },
                onChange: (event) =>
                  onTiming("days_after_sowing_max", event.target.value),
              })}
            />
            {maxError && (
              <p
                id={`${max}-error`}
                role="alert"
                className="text-error-600 dark:text-error-400 mt-1 text-xs"
              >
                {maxError}
              </p>
            )}
          </div>
        </div>
        {(record.failure || otherErrors.length > 0) && (
          <div
            role="alert"
            className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 space-y-1 rounded-lg p-3 text-sm"
          >
            {record.failure && <p>{record.failure}</p>}
            {[...new Set(otherErrors)]
              .filter((error) => error !== record.failure)
              .map((error) => (
                <p key={error}>{error}</p>
              ))}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            className={buttonClass}
            onClick={onConfigure}
          >
            {t("configure")}
          </button>
          <button
            type="submit"
            disabled={busy || !dirty}
            className={primaryClass}
          >
            {busy ? stage("saving") : t(saved ? "update" : "save")}
          </button>
        </div>
      </form>
    </article>
  );
}
