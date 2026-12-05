"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Description,
} from "@headlessui/react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import FilterSelect from "@/components/admin/common/FilterSelect";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import Switch from "@/components/admin/form/switch/Switch";
import type {
  SoilTreatmentConfiguration,
  TreatmentMapping,
  TreatmentProblemReference,
} from "@/types/admin/soilTreatment";
import TreatmentProblemPicker from "./TreatmentProblemPicker";

type MappingValues = {
  problem: TreatmentProblemReference | null;
  recommendation_type: string;
  allowed_evidence: string[];
  sort_order: string;
  verification_status: TreatmentMapping["verification_status"];
  is_active: boolean;
};
const errorClass = "mt-1 text-xs text-error-600 dark:text-error-400";

export default function TreatmentMappingDialog({
  mapping,
  excluded,
  configuration,
  onSave,
  onClose,
}: {
  mapping: TreatmentMapping | null;
  excluded: number[];
  configuration: SoilTreatmentConfiguration;
  onSave: (value: TreatmentMapping) => void;
  onClose: () => void;
}) {
  const t = useTranslations("soilTreatments");
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<MappingValues>({
    defaultValues: {
      problem: mapping?.soil_problem ?? null,
      recommendation_type: mapping?.recommendation_type ?? "supportive",
      allowed_evidence: mapping?.allowed_evidence ?? [],
      sort_order: String(mapping?.sort_order ?? 0),
      verification_status: mapping?.verification_status ?? "pending",
      is_active: mapping?.is_active ?? false,
    },
  });
  const problem = useWatch({ control, name: "problem" }),
    status = useWatch({ control, name: "verification_status" });
  function submit(values: MappingValues) {
    if (!values.problem) return;
    onSave({
      ...mapping,
      soil_problem_id: values.problem.id,
      soil_problem: values.problem,
      recommendation_type: values.recommendation_type,
      recommendation_type_label:
        configuration.recommendation_types.find(
          (option) => option.value === values.recommendation_type,
        )?.label ?? values.recommendation_type,
      allowed_evidence: values.allowed_evidence,
      allowed_evidence_labels: configuration.evidence_statuses
        .filter((option) => values.allowed_evidence.includes(option.value))
        .map((option) => option.label),
      applicability_conditions: mapping?.applicability_conditions ?? null,
      applicability_label: mapping?.applicability_label ?? null,
      sort_order: Number(values.sort_order),
      verification_status: values.verification_status,
      verification_status_label:
        configuration.verification_statuses.find(
          (option) => option.value === values.verification_status,
        )?.label ?? values.verification_status,
      is_active: values.is_active,
      publication_eligible: mapping?.publication_eligible ?? false,
    });
  }
  return (
    <Dialog open onClose={onClose} className="relative z-99999">
      <DialogBackdrop className="fixed inset-0 bg-gray-950/50 backdrop-blur-sm" />
      <div className="fixed inset-0 overflow-y-auto p-4">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="shadow-theme-xl w-full max-w-2xl rounded-2xl bg-white p-6 dark:bg-gray-900">
            <DialogTitle className="text-xl font-semibold text-gray-900 dark:text-white">
              {t(mapping ? "relations.editMapping" : "relations.addMapping")}
            </DialogTitle>
            <Description className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              {t("relations.mappingHelp")}
            </Description>
            <form
              noValidate
              className="mt-5 space-y-5"
              onSubmit={(event) => {
                event.stopPropagation();
                void handleSubmit(submit)(event);
              }}
            >
              <Controller
                name="problem"
                control={control}
                rules={{
                  validate: (value) =>
                    (!!value && !excluded.includes(value.id)) ||
                    t("validation.problem"),
                }}
                render={({ field }) => (
                  <TreatmentProblemPicker
                    value={field.value}
                    excluded={excluded}
                    disabled={!!mapping?.id}
                    onChange={field.onChange}
                  />
                )}
              />
              <p role="alert" className={errorClass}>
                {errors.problem?.message}
              </p>
              <div>
                <FilterSelect
                  id="mapping-recommendation"
                  label={`${t("relations.recommendation")} *`}
                  {...register("recommendation_type", {
                    required: t("validation.required"),
                  })}
                >
                  {configuration.recommendation_types.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </FilterSelect>
                <p role="alert" className={errorClass}>
                  {errors.recommendation_type?.message}
                </p>
              </div>
              <fieldset aria-describedby="mapping-evidence-error">
                <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("relations.evidence")} *
                </legend>
                <div className="flex flex-wrap gap-4">
                  {configuration.evidence_statuses.map((option) => (
                    <label
                      key={option.value}
                      className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                    >
                      <input
                        type="checkbox"
                        value={option.value}
                        {...register("allowed_evidence", {
                          validate: (value) =>
                            value.length > 0 || t("validation.evidence"),
                        })}
                        className="text-brand-500 focus:ring-brand-500 rounded"
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
                <p
                  id="mapping-evidence-error"
                  role="alert"
                  className={errorClass}
                >
                  {errors.allowed_evidence?.message}
                </p>
              </fieldset>
              <div className="bg-brand-25 dark:bg-brand-500/10 space-y-2 rounded-lg p-3 text-sm text-gray-600 dark:text-gray-300">
                <p>{configuration.applicability_notice}</p>
                {mapping?.applicability_conditions && (
                  <p>
                    {mapping.applicability_label ??
                      t("relations.savedConditions")}
                  </p>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="mapping-sort">{t("fields.sort_order")}</Label>
                  <Input
                    id="mapping-sort"
                    type="number"
                    min={0}
                    max={65535}
                    step={1}
                    {...register("sort_order", {
                      validate: (value) =>
                        (/^\d+$/.test(value) && Number(value) <= 65535) ||
                        t("validation.sort"),
                    })}
                    aria-invalid={!!errors.sort_order}
                    aria-describedby="mapping-sort-error"
                  />
                  <p
                    id="mapping-sort-error"
                    role="alert"
                    className={errorClass}
                  >
                    {errors.sort_order?.message}
                  </p>
                </div>
                <FilterSelect
                  id="mapping-verification"
                  label={t("fields.verification_status")}
                  disabled={!configuration.can_verify}
                  {...register("verification_status")}
                >
                  {configuration.verification_statuses.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </FilterSelect>
              </div>
              <Controller
                name="is_active"
                control={control}
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={
                      !field.value &&
                      (status !== "verified" || !problem?.is_eligible)
                    }
                    label={t("relations.mappingActive")}
                  />
                )}
              />
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("relations.mappingPublicationHelp")}
              </p>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 rounded-lg border border-gray-300 px-4 text-sm text-gray-700 dark:border-gray-700 dark:text-gray-200"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  className="bg-brand-500 hover:bg-brand-600 h-10 rounded-lg px-4 text-sm font-medium text-white"
                >
                  {t("relations.applyMapping")}
                </button>
              </div>
            </form>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
