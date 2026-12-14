"use client";

import type { UseFormReturn } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { TableCell, TableRow } from "@/components/admin/ui/table";
import { TrashBinIcon } from "@/icons";
import type {
  SoilTestStandardFormValues,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";
import type { RangeRowError } from "./standardRanges";
import { statusName } from "./standardForm";

const control =
  "h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-800 aria-invalid:border-error-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** One range: level, bounds and colour, with its preview and API errors below. */
export default function StandardRangeRow({
  form,
  index,
  levels,
  options,
  previewErrors,
  busy,
  onRemove,
}: {
  form: UseFormReturn<SoilTestStandardFormValues>;
  index: number;
  /** The parameter's status codes, in order. */
  levels: string[];
  options: SoilTestStandardOptions;
  previewErrors: RangeRowError[];
  busy: boolean;
  onRemove: () => void;
}) {
  const t = useTranslations("soilTestStandards.ranges"),
    tl = useTranslations("soilTestStandards.lights"),
    locale = useLocale();
  const { register, getValues } = form;
  const apiErrors = form.formState.errors.ranges?.[index];
  const row = t("row", { row: index + 1 });
  const errorId = `standard-range-${index}-errors`;
  const defaultLight =
    options.statuses.find(
      (status) => status.code === getValues(`ranges.${index}.status_code`),
    )?.light ?? "grey";
  const messages = [
    ...previewErrors.map((code) => t(`errors.${code}`)),
    ...[
      apiErrors?.status_code,
      apiErrors?.min_operator,
      apiErrors?.min_value,
      apiErrors?.max_operator,
      apiErrors?.max_value,
      apiErrors?.light_override,
    ].flatMap((error) => (error?.message ? [error.message] : [])),
  ];
  const field = (name: keyof NonNullable<typeof apiErrors>) => ({
    "aria-invalid": !!apiErrors?.[name],
    "aria-describedby": errorId,
    disabled: busy,
  });

  return (
    <>
      <TableRow>
        <TableCell className="min-w-44 px-1.5 py-1.5">
          <select
            {...register(`ranges.${index}.status_code`)}
            {...field("status_code")}
            aria-label={`${row}: ${t("level")}`}
            className={control}
          >
            <option value="">{t("selectLevel")}</option>
            {levels.map((code) => (
              <option key={code} value={code}>
                {statusName(code, options.statuses, locale)}
              </option>
            ))}
          </select>
        </TableCell>
        <TableCell className="min-w-20 px-1.5 py-1.5">
          <select
            {...register(`ranges.${index}.min_operator`)}
            {...field("min_operator")}
            aria-label={`${row}: ${t("minOperator")}`}
            className={`${control} min-w-16`}
          >
            <option value="">—</option>
            <option value=">=">≥</option>
            <option value=">">&gt;</option>
          </select>
        </TableCell>
        <TableCell className="min-w-24 px-1.5 py-1.5">
          <input
            {...register(`ranges.${index}.min_value`)}
            {...field("min_value")}
            type="number"
            step="any"
            min={0}
            inputMode="decimal"
            placeholder={t("noLimit")}
            aria-label={`${row}: ${t("minValue")}`}
            className={control}
          />
        </TableCell>
        <TableCell className="min-w-20 px-1.5 py-1.5">
          <select
            {...register(`ranges.${index}.max_operator`)}
            {...field("max_operator")}
            aria-label={`${row}: ${t("maxOperator")}`}
            className={`${control} min-w-16`}
          >
            <option value="">—</option>
            <option value="<">&lt;</option>
            <option value="<=">≤</option>
          </select>
        </TableCell>
        <TableCell className="min-w-24 px-1.5 py-1.5">
          <input
            {...register(`ranges.${index}.max_value`)}
            {...field("max_value")}
            type="number"
            step="any"
            min={0}
            inputMode="decimal"
            placeholder={t("noLimit")}
            aria-label={`${row}: ${t("maxValue")}`}
            className={control}
          />
        </TableCell>
        <TableCell className="min-w-40 px-1.5 py-1.5">
          <select
            {...register(`ranges.${index}.light_override`)}
            {...field("light_override")}
            aria-label={`${row}: ${t("colour")}`}
            className={control}
          >
            <option value="">
              {t("defaultLight", { light: tl(defaultLight) })}
            </option>
            {options.lights.map((light) => (
              <option key={light} value={light}>
                {tl(light)}
              </option>
            ))}
          </select>
        </TableCell>
        <TableCell className="w-12 px-1.5 py-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={onRemove}
            aria-label={t("removeRow", { row: index + 1 })}
            className="text-error-600 dark:text-error-400 flex size-9 items-center justify-center rounded-lg border border-gray-300 disabled:opacity-50 dark:border-gray-700"
          >
            <TrashBinIcon aria-hidden="true" className="size-4" />
          </button>
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell colSpan={7} className="px-1.5 pb-2">
          <p
            id={errorId}
            className="text-error-600 dark:text-error-400 text-xs empty:hidden"
          >
            {messages.join(" ")}
          </p>
        </TableCell>
      </TableRow>
    </>
  );
}
