"use client";

import { useTranslations } from "next-intl";
import FilterSelect from "@/components/admin/common/FilterSelect";
import Input from "@/components/admin/form/input/InputField";
import { SearchIcon } from "@/icons";
import { buttonClass } from "../../crop-activity-timeline-builders/_components/BuilderDialog";
import type {
  TimelineOption,
  TimelineState,
} from "@/types/admin/cropStageTimeline";

export const emptyFilters = {
  search: "",
  status: "",
  variety: "",
  season: "",
  district: "",
};

export default function StageTimelineToolbar({
  filters,
  onChange,
  varieties,
  seasons,
  states,
  compact,
  onView,
  onExpand,
}: {
  filters: typeof emptyFilters;
  onChange: (filters: typeof emptyFilters) => void;
  varieties: TimelineOption[];
  seasons: TimelineOption[];
  states: TimelineState[];
  compact: boolean;
  onView: (compact: boolean) => void;
  onExpand: (expanded: boolean) => void;
}) {
  const t = useTranslations("stageTimelineBuilder");
  const stage = useTranslations("stageTimelines");
  const common = useTranslations("timelineBuilder");
  return (
    <section aria-label={stage("filters.label")} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 max-sm:basis-full">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-2.5 z-1 size-4 text-gray-500"
          />
          <Input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            value={filters.search}
            className="bg-white ps-9"
            onChange={(event) =>
              onChange({ ...filters, search: event.target.value })
            }
          />
        </div>
        <button
          type="button"
          className={buttonClass}
          onClick={() => onExpand(true)}
        >
          {common("view.expandAll")}
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => onExpand(false)}
        >
          {common("view.collapseAll")}
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => onView(!compact)}
        >
          {t(compact ? "timelineView" : "compactView")}
        </button>
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <FilterSelect
          id="stage-builder-filter-status"
          value={filters.status}
          label={stage("fields.status")}
          onChange={(event: React.ChangeEvent<HTMLSelectElement>) =>
            onChange({ ...filters, status: event.target.value })
          }
        >
          <option value="">{t("allRecords")}</option>
          <option value="active">{stage("active")}</option>
          <option value="inactive">{stage("inactive")}</option>
          <option value="draft">{t("newDrafts")}</option>
        </FilterSelect>
        <FilterSelect
          id="stage-builder-filter-variety"
          value={filters.variety}
          label={stage("fields.variety")}
          onChange={(event: React.ChangeEvent<HTMLSelectElement>) =>
            onChange({ ...filters, variety: event.target.value })
          }
        >
          <option value="">{stage("filters.allVarieties")}</option>
          {varieties.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          id="stage-builder-filter-season"
          value={filters.season}
          label={stage("fields.season")}
          onChange={(event: React.ChangeEvent<HTMLSelectElement>) =>
            onChange({ ...filters, season: event.target.value })
          }
        >
          <option value="">{stage("filters.allSeasons")}</option>
          {seasons.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          id="stage-builder-filter-district"
          value={filters.district}
          label={t("district")}
          onChange={(event: React.ChangeEvent<HTMLSelectElement>) =>
            onChange({ ...filters, district: event.target.value })
          }
        >
          <option value="">{stage("regions.all")}</option>
          {states.map(
            (state) =>
              state.districts.some((district) => district.is_active) && (
                <optgroup key={state.id} label={state.name}>
                  {state.districts
                    .filter((district) => district.is_active)
                    .map((district) => (
                      <option key={district.id} value={district.id}>
                        {district.name}
                      </option>
                    ))}
                </optgroup>
              ),
          )}
        </FilterSelect>
        <button
          type="button"
          className={buttonClass}
          onClick={() => onChange(emptyFilters)}
        >
          {common("filters.reset")}
        </button>
      </div>
    </section>
  );
}
