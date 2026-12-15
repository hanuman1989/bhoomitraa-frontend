"use client";

import type { UseFormReturn } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import { Link } from "@/i18n/navigation";
import { InfoIcon } from "@/icons";
import { LIGHT_DOT } from "@/app/[locale]/(admin)/admin/(pages)/soil-test-standards/_components/StandardLevels";
import type {
  FertilizerRecommendationFormValues,
  NutrientSoilTest,
} from "@/types/admin/fertilizerRecommendation";
import type { SoilTestLevel } from "@/types/admin/soilTestStandard";
import { levelName, validQuantity } from "./nutrientLevels";

const ERROR = "text-error-600 dark:text-error-400 mt-1 text-xs";
const HELP = "text-xs leading-5 text-gray-500 dark:text-gray-400";

/** One quantity input: General (no level) or a soil-test level. */
function QuantityInput({
  form,
  index,
  id,
  code,
  level,
  busy,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  index: number;
  id: string;
  code: string;
  level: SoilTestLevel | null;
  busy: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    locale = useLocale();
  const error = form.formState.errors.nutrients?.[index]?.quantities?.[code];
  const inputId = `quantity-${id}-${code}`;
  return (
    <div className="min-w-0">
      <Label htmlFor={inputId} className="mb-0.5">
        {level ? (
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`size-2.5 shrink-0 rounded-full ${LIGHT_DOT[level.light]}`}
            />
            {levelName(level.name, locale)}
          </span>
        ) : (
          t("nutrients.generalQuantity")
        )}
      </Label>
      <p id={`${inputId}-range`} className={`${HELP} mb-1.5 min-h-5`}>
        {level?.range_label}
      </p>
      <Input
        {...form.register(`nutrients.${index}.quantities.${code}`, {
          validate: (value) =>
            value === "" || validQuantity(value) || t("validation.quantity"),
        })}
        id={inputId}
        inputMode="decimal"
        disabled={busy}
        placeholder={t("nutrients.quantityPlaceholder")}
        error={!!error}
        aria-invalid={!!error}
        aria-describedby={`${inputId}-range ${inputId}-error ${level ? `levels-${id}-help` : `general-${id}-help`}`}
      />
      <p id={`${inputId}-error`} role="alert" className={ERROR}>
        {error?.message}
      </p>
    </div>
  );
}

/**
 * General and one input per level of the nutrient's linked standard, in the
 * API's order. Without a usable standard only General shows, with the API's reason.
 */
export default function NutrientLevelInputs({
  form,
  index,
  id,
  soilTest,
  busy,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  index: number;
  id: string;
  soilTest: NutrientSoilTest | null;
  busy: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations");
  const standard = soilTest?.available ? soilTest.standard : null;
  const grid =
    "grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4";
  return (
    <div className="space-y-4">
      <div className={grid}>
        <QuantityInput
          form={form}
          index={index}
          id={id}
          code="general"
          level={null}
          busy={busy}
        />
        <p
          id={`general-${id}-help`}
          className={`${HELP} sm:col-span-1 sm:self-center lg:col-span-2`}
        >
          {t("nutrients.generalHelp")}
        </p>
      </div>
      {soilTest && (
        <div className="space-y-3 border-t border-gray-100 pt-4 dark:border-gray-800">
          <div>
            <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
              {t("nutrients.soilTestBased")}
            </h4>
            {standard && (
              <p className={HELP}>
                {standard.method_label
                  ? t("nutrients.standardLine", {
                      parameter: standard.parameter_label,
                      method: standard.method_label,
                      unit: standard.unit_label,
                    })
                  : t("nutrients.standardLineNoMethod", {
                      parameter: standard.parameter_label,
                      unit: standard.unit_label,
                    })}
              </p>
            )}
          </div>
          {standard ? (
            <>
              <div className={grid}>
                {soilTest.levels.map((level) => (
                  <QuantityInput
                    key={level.status_code}
                    form={form}
                    index={index}
                    id={id}
                    code={level.status_code}
                    level={level}
                    busy={busy}
                  />
                ))}
              </div>
              <p id={`levels-${id}-help`} className={HELP}>
                {t("nutrients.levelsHelp")}
              </p>
            </>
          ) : (
            <div
              role="note"
              className="bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300 flex gap-2 rounded-lg p-3 text-xs leading-5"
            >
              <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <p>
                {soilTest.reason}{" "}
                <Link
                  href="/admin/soil-test-standards"
                  className="font-medium underline underline-offset-2"
                >
                  {t("nutrients.openStandards")}
                </Link>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
