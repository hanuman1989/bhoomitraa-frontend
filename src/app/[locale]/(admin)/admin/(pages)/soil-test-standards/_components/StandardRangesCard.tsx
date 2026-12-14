"use client";

import { useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/admin/ui/table";
import { PlusIcon } from "@/icons";
import type {
  SoilTestStandardFormValues,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";
import StandardCard from "./StandardCard";
import StandardRangeRow from "./StandardRangeRow";
import RangeNumberLine, { type LineRange } from "./RangeNumberLine";
import RangeTryValue from "./RangeTryValue";
import { analyseRanges } from "./standardRanges";
import {
  emptyRange,
  formatBound,
  missingLevelRows,
  rowLight,
  statusName,
} from "./standardForm";

const HEADINGS = [
  "level",
  "minOperator",
  "minValue",
  "maxOperator",
  "maxValue",
  "colour",
] as const;

export default function StandardRangesCard({
  form,
  options,
  busy,
}: {
  form: UseFormReturn<SoilTestStandardFormValues>;
  options: SoilTestStandardOptions;
  busy: boolean;
}) {
  const t = useTranslations("soilTestStandards.ranges"),
    locale = useLocale();
  const { control, formState } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "ranges" });
  const [parameterCode, unitCode, rows] = useWatch({
    control,
    name: ["parameter_code", "unit_code", "ranges"],
  });
  const parameter = options.parameters.find(
    (item) => item.code === parameterCode,
  );
  const analysis = analyseRanges(rows);
  const name = (index: number) =>
    statusName(rows[index].status_code, options.statuses, locale);
  const lineRanges: LineRange[] = analysis.bounds.flatMap((bounds, index) =>
    bounds
      ? [
          {
            bounds,
            label: name(index),
            light: rowLight(rows[index], options.statuses),
          },
        ]
      : [],
  );
  const missing = missingLevelRows(parameter, rows);

  return (
    <StandardCard number={3} title={t("title")} help={t("help")}>
      <div className="custom-scrollbar overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {HEADINGS.map((key) => (
                <TableCell
                  key={key}
                  isHeader
                  scope="col"
                  className="px-1.5 pb-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                >
                  {t(key)}
                </TableCell>
              ))}
              <TableCell isHeader scope="col" className="px-1.5 pb-2">
                <span className="sr-only">{t("remove")}</span>
              </TableCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fields.map((field, index) => (
              <StandardRangeRow
                key={field.id}
                form={form}
                index={index}
                levels={parameter?.statuses ?? []}
                options={options}
                previewErrors={analysis.rowErrors[index] ?? []}
                busy={busy}
                onRemove={() => remove(index)}
              />
            ))}
          </TableBody>
        </Table>
      </div>
      {!fields.length && (
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("empty")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => append(emptyRange())}
          className="border-brand-500 text-brand-500 inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium disabled:opacity-50"
        >
          <PlusIcon aria-hidden="true" className="size-4" />
          {t("add")}
        </button>
        <button
          type="button"
          disabled={busy || !missing.length}
          onClick={() => append(missing)}
          className="h-9 rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300"
        >
          {t("addAll")}
        </button>
      </div>
      {formState.errors.root?.ranges?.message && (
        <p
          role="alert"
          data-error
          className="text-error-600 dark:text-error-400 text-sm"
        >
          {formState.errors.root.ranges.message}
        </p>
      )}
      <RangeNumberLine ranges={lineRanges} />
      {analysis.overlaps.map(([first, second]) => (
        <p
          key={`${first}-${second}`}
          role="status"
          className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-lg p-3 text-sm"
        >
          {t("overlap", { first: name(first), second: name(second) })}
        </p>
      ))}
      {analysis.gaps.length > 0 && (
        <p
          role="status"
          className="bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300 rounded-lg p-3 text-sm"
        >
          {t("gaps", {
            list: analysis.gaps
              .map(({ from, to }) =>
                from === to
                  ? formatBound(from)
                  : `${formatBound(from)}–${formatBound(to)}`,
              )
              .join(", "),
          })}
        </p>
      )}
      <RangeTryValue
        ranges={lineRanges}
        unitLabel={
          parameter?.units.find((unit) => unit.code === unitCode)?.label ?? ""
        }
      />
    </StandardCard>
  );
}
