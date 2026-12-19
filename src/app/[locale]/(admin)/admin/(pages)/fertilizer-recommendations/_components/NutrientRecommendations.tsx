"use client";

import { useEffect, useRef, useState } from "react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import { PlusIcon } from "@/icons";
import type {
  FertilizerRecommendationFormValues,
  FertilizerRecommendationOptions,
} from "@/types/admin/fertilizerRecommendation";
import AddNutrientDialog from "./AddNutrientDialog";
import NutrientCard from "./NutrientCard";
import NutrientChips from "./NutrientChips";
import { newNutrient, unitSuffix } from "./recommendationForm";

/** Scrolls to a nutrient card and puts the cursor in its General quantity. */
function goTo(code: string) {
  const card = document.getElementById(`nutrient-card-${code}`);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  card?.scrollIntoView({
    behavior: reduce ? "auto" : "smooth",
    block: "start",
  });
  document.getElementById(`general-${code}`)?.focus({ preventScroll: true });
}

export default function NutrientRecommendations({
  form,
  options,
  busy,
}: {
  form: UseFormReturn<FertilizerRecommendationFormValues>;
  options: FertilizerRecommendationOptions;
  busy: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations.form");
  const [adding, setAdding] = useState(false);
  const focusNext = useRef<string | null>(null);
  const addTop = useRef<HTMLButtonElement>(null);
  const {
    control,
    getValues,
    formState: { errors },
  } = form;
  const { fields, replace, remove } = useFieldArray({
    control,
    name: "nutrients",
    rules: {
      validate: (rows) => rows.length > 0 || t("nutrientsRequired"),
    },
  });
  const added = fields.map((field) => field.nutrient_code);
  const left = options.nutrients.length - added.length;
  const suffix = unitSuffix(options);
  const order = options.nutrients.map((nutrient) => nutrient.code);

  useEffect(() => {
    if (!focusNext.current) return;
    goTo(focusNext.current);
    focusNext.current = null;
  }, [fields]);

  /** New cards go in the API's group order; the first new one gets the cursor. */
  function add(codes: string[]) {
    setAdding(false);
    const current = getValues("nutrients");
    const fresh = order.filter(
      (code) =>
        codes.includes(code) &&
        !current.some((nutrient) => nutrient.nutrient_code === code),
    );
    if (!fresh.length) return;
    focusNext.current = fresh[0];
    replace(
      [...current, ...fresh.map(newNutrient)].sort(
        (a, b) =>
          order.indexOf(a.nutrient_code) - order.indexOf(b.nutrient_code),
      ),
    );
  }
  const addButton = (
    <button
      ref={addTop}
      type="button"
      disabled={busy}
      onClick={() => setAdding(true)}
      className="border-brand-500 text-brand-500 dark:text-brand-400 inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-semibold disabled:opacity-50"
    >
      <PlusIcon aria-hidden="true" className="size-4" />
      {t("addNutrient")}
    </button>
  );

  return (
    <section
      aria-labelledby="nutrients-heading"
      className="shadow-theme-xs rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 px-6 py-5 dark:border-gray-800">
        <div>
          <h3
            id="nutrients-heading"
            className="text-lg font-semibold text-gray-800 dark:text-white/90"
          >
            {t("nutrients")}
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("nutrientsHelp", { unit: suffix })}
          </p>
        </div>
        {left > 0 && addButton}
      </div>
      <div className="space-y-5 p-4 sm:p-6">
        <NutrientChips
          nutrients={options.nutrients}
          added={added}
          busy={busy}
          onAdd={(code) => add([code])}
          onGo={goTo}
        />
        <p
          role="alert"
          data-error={errors.nutrients?.root ? true : undefined}
          className="text-error-600 dark:text-error-400 text-sm"
        >
          {errors.nutrients?.root?.message}
        </p>
        {fields.map((field, index) => (
          <NutrientCard
            key={field.id}
            form={form}
            index={index}
            option={options.nutrients.find(
              (nutrient) => nutrient.code === field.nutrient_code,
            )}
            suffix={suffix}
            busy={busy}
            onRemove={() => {
              remove(index);
              addTop.current?.focus();
            }}
          />
        ))}
        {!fields.length && (
          <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
            {t("noNutrients")}
          </p>
        )}
        {left > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setAdding(true)}
            className="group hover:border-brand-400 hover:bg-brand-25 focus-visible:border-brand-400 focus-visible:ring-brand-500/20 dark:hover:border-brand-500 dark:hover:bg-brand-500/10 bg-gray-25 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl border border-dashed border-gray-400 px-4 py-3 transition-colors focus-visible:ring-3 focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800/40"
          >
            <span className="bg-brand-50 text-brand-500 group-hover:bg-brand-500 dark:bg-brand-500/15 dark:text-brand-400 flex size-7 shrink-0 items-center justify-center rounded-full transition-colors group-hover:text-white dark:group-hover:text-white">
              <PlusIcon aria-hidden="true" className="size-4" />
            </span>
            <span className="text-theme-sm text-start">
              <span className="group-hover:text-brand-600 dark:group-hover:text-brand-400 font-semibold text-gray-800 dark:text-white/90">
                {t("addNutrient")}
              </span>{" "}
              <span className="text-gray-500 dark:text-gray-400">
                {t("moreAvailable", { count: left })}
              </span>
            </span>
          </button>
        )}
      </div>
      {adding && (
        <AddNutrientDialog
          nutrients={options.nutrients}
          added={added}
          onAdd={add}
          onClose={() => setAdding(false)}
        />
      )}
    </section>
  );
}
