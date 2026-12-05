"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/admin/ui/table";
import Badge from "@/components/admin/ui/badge/Badge";
import Tooltip from "@/components/common/Tooltip";
import { PencilIcon, TrashBinIcon, PlusIcon } from "@/icons";
import type { ActionResult } from "@/types/api";
import type {
  SoilTreatment,
  SoilTreatmentConfiguration,
  TreatmentMapping,
  TreatmentFertilizer,
  TreatmentRelationsInput,
} from "@/types/admin/soilTreatment";
import TreatmentMappingDialog from "./TreatmentMappingDialog";
import TreatmentFertilizerPicker from "./TreatmentFertilizerPicker";

type RelationsValues = {
  mappings: TreatmentMapping[];
  fertilizers: TreatmentFertilizer[];
};
export default function TreatmentRelationsStep({
  treatment,
  configuration,
  busy,
  onDirty,
  onSave,
}: {
  treatment: SoilTreatment;
  configuration: SoilTreatmentConfiguration;
  busy: boolean;
  onDirty: (value: boolean) => void;
  onSave: (
    value: TreatmentRelationsInput,
  ) => Promise<ActionResult<SoilTreatment>>;
}) {
  const t = useTranslations("soilTreatments");
  const [editor, setEditor] = useState<{
      mapping: TreatmentMapping | null;
    } | null>(null),
    [removing, setRemoving] = useState<TreatmentMapping | null>(null);
  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<RelationsValues>({
    defaultValues: {
      mappings: treatment.problem_mappings,
      fertilizers: treatment.fertilizers,
    },
  });
  const mappings = useWatch({ control, name: "mappings" }),
    fertilizers = useWatch({ control, name: "fertilizers" });
  useEffect(() => onDirty(isDirty), [isDirty, onDirty]);
  function changeMappings(items: TreatmentMapping[]) {
    if (!busy) {
      setValue("mappings", items, { shouldDirty: true });
      clearErrors("mappings");
    }
  }
  async function submit(values: RelationsValues) {
    if (busy || editor || removing) return;
    const result = await onSave({
      problem_mappings: values.mappings,
      fertilizer_ids: values.fertilizers.map((item) => item.id),
    });
    const mappingMessages: string[] = [], fertilizerMessages: string[] = [];
    for (const [field, messages] of Object.entries(result.errors ?? {})) {
      if (field.startsWith("fertilizer_ids")) fertilizerMessages.push(...messages);
      else mappingMessages.push(...messages);
    }
    if (mappingMessages.length) setError("mappings", { type: "server", message: mappingMessages.join(" ") });
    if (fertilizerMessages.length) setError("fertilizers", { type: "server", message: fertilizerMessages.join(" ") });
  }
  const cell = "px-3 py-3 text-start text-sm text-gray-700 dark:text-gray-300";
  return (
    <form
      id="treatment-step-4"
      noValidate
      onSubmit={(event) => void handleSubmit(submit)(event)}
      aria-busy={busy}
    >
      <ComponentCard
        title={t("relations.title")}
        desc={t("relations.description")}
      >
        <div className="grid items-start gap-5 xl:grid-cols-3">
          <section
            className="min-w-0 space-y-4 xl:col-span-2"
            aria-labelledby="treatment-mappings-heading"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  id="treatment-mappings-heading"
                  className="text-lg font-semibold text-gray-900 dark:text-white"
                >
                  {t("relations.problemsTitle")}
                </h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {t("relations.mappingHelp")}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditor({ mapping: null })}
                className="bg-brand-500 hover:bg-brand-600 inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium text-white disabled:opacity-50"
              >
                <PlusIcon aria-hidden="true" className="size-4" />
                {t("relations.addMapping")}
              </button>
            </div>
            <div className="custom-scrollbar overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
              <Table>
                <TableHeader className="bg-brand-25 dark:bg-gray-800">
                  <TableRow>
                    {[
                      "problem",
                      "recommendation",
                      "evidence",
                      "applicability",
                      "sort",
                      "publication",
                      "actions",
                    ].map((key) => (
                      <TableCell
                        key={key}
                        scope="col"
                        isHeader
                        className={`${cell} font-semibold`}
                      >
                        {t(`relations.${key}`)}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {mappings.map((mapping) => {
                    const name =
                      mapping.soil_problem?.name ??
                      mapping.soil_problem?.name_en ??
                      String(mapping.soil_problem_id);
                    const canRemove =
                      !mapping.id ||
                      (!mapping.is_active &&
                        mapping.verification_status === "pending");
                    return (
                      <TableRow key={mapping.soil_problem_id}>
                        <TableCell className={`${cell} min-w-40`}>
                          <p className="font-medium">{name}</p>
                          {mapping.soil_problem &&
                            !mapping.soil_problem.is_eligible && (
                              <p className="text-warning-600 dark:text-warning-400 mt-1 text-xs">
                                {t("relations.ineligible")}
                              </p>
                            )}
                        </TableCell>
                        <TableCell className={cell}>
                          {mapping.recommendation_type_label}
                        </TableCell>
                        <TableCell className={cell}>
                          <div className="flex flex-wrap gap-1">
                            {mapping.allowed_evidence_labels.map((label) => (
                              <Badge key={label} size="sm" color="info">
                                {label}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className={cell}>
                          {mapping.applicability_label ??
                            (mapping.applicability_conditions
                              ? t("relations.savedConditions")
                              : t("none"))}
                        </TableCell>
                        <TableCell className={cell}>
                          {mapping.sort_order}
                        </TableCell>
                        <TableCell className={cell}>
                          <p>{mapping.verification_status_label}</p>
                          <p className="mt-1 text-xs">
                            {t(mapping.is_active ? "active" : "inactive")}
                          </p>
                        </TableCell>
                        <TableCell className={cell}>
                          <div className="flex gap-1">
                            <Tooltip content={t("relations.editFor", { name })}>
                              <button
                                type="button"
                                disabled={busy}
                                aria-label={t("relations.editFor", { name })}
                                onClick={() => setEditor({ mapping })}
                                className="text-brand-600 focus-visible:outline-brand-500 dark:text-brand-300 flex size-9 items-center justify-center rounded-lg focus-visible:outline-2 disabled:opacity-40"
                              >
                                <PencilIcon
                                  aria-hidden="true"
                                  className="size-4"
                                />
                              </button>
                            </Tooltip>
                            <Tooltip
                              content={t(
                                canRemove
                                  ? "relations.removeFor"
                                  : "relations.removeBlocked",
                                { name },
                              )}
                              id={`mapping-remove-${mapping.soil_problem_id}`}
                            >
                              <button
                                type="button"
                                aria-disabled={busy || !canRemove}
                                aria-describedby={`mapping-remove-${mapping.soil_problem_id}`}
                                aria-label={t("relations.removeFor", { name })}
                                onClick={() => {
                                  if (!busy && canRemove) {
                                    if (mapping.id) setRemoving(mapping);
                                    else
                                      changeMappings(
                                        mappings.filter(
                                          (item) =>
                                            item.soil_problem_id !==
                                            mapping.soil_problem_id,
                                        ),
                                      );
                                  }
                                }}
                                className="text-error-600 focus-visible:outline-brand-500 dark:text-error-400 flex size-9 items-center justify-center rounded-lg focus-visible:outline-2 aria-disabled:opacity-40"
                              >
                                <TrashBinIcon
                                  aria-hidden="true"
                                  className="size-4"
                                />
                              </button>
                            </Tooltip>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            {!mappings.length && (
              <p className="py-5 text-center text-sm text-gray-500 dark:text-gray-400">
                {t("relations.noMappings")}
              </p>
            )}
            {errors.mappings?.message && (
              <p
                role="alert"
                className="text-error-600 dark:text-error-400 text-sm"
              >
                {errors.mappings.message}
              </p>
            )}
            <div className="bg-brand-25 dark:bg-brand-500/10 space-y-2 rounded-lg p-4 text-sm text-gray-600 dark:text-gray-300">
              <h4 className="font-semibold text-gray-900 dark:text-gray-200">
                {t("relations.fieldDescriptions")}
              </h4>
              <p>{t("relations.recommendationHelp")}</p>
              <p>{t("relations.evidenceHelp")}</p>
              <p>{configuration.applicability_notice}</p>
              <p>{t("relations.sortHelp")}</p>
              <p>{t("relations.stagedHelp")}</p>
            </div>
          </section>
          <section
            aria-labelledby="treatment-fertilizers-heading"
            className="min-w-0 rounded-xl border border-gray-200 p-4 dark:border-gray-700"
          >
            <h3
              id="treatment-fertilizers-heading"
              className="mb-4 text-lg font-semibold text-gray-900 dark:text-white"
            >
              {t("relations.fertilizersTitle")}
            </h3>
            <TreatmentFertilizerPicker
              value={fertilizers}
              disabled={busy}
              onChange={(items) => {
                setValue("fertilizers", items, { shouldDirty: true });
                clearErrors("fertilizers");
              }}
            />
            {errors.fertilizers?.message && (
              <p
                role="alert"
                className="text-error-600 dark:text-error-400 mt-2 text-sm"
              >
                {errors.fertilizers.message}
              </p>
            )}
          </section>
        </div>
      </ComponentCard>
      {editor && (
        <TreatmentMappingDialog
          mapping={editor.mapping}
          excluded={mappings
            .filter(
              (item) =>
                item.soil_problem_id !== editor.mapping?.soil_problem_id,
            )
            .map((item) => item.soil_problem_id)}
          configuration={configuration}
          onClose={() => setEditor(null)}
          onSave={(mapping) => {
            changeMappings(
              editor.mapping
                ? mappings.map((item) =>
                    item.soil_problem_id === editor.mapping!.soil_problem_id
                      ? mapping
                      : item,
                  )
                : [...mappings, mapping],
            );
            setEditor(null);
          }}
        />
      )}
      {removing && (
        <ProductConfirmDialog
          title={t("confirm.mappingTitle")}
          description={t("confirm.mapping", {
            name:
              removing.soil_problem?.name ?? String(removing.soil_problem_id),
          })}
          confirmLabel={t("remove")}
          destructive
          busy={busy}
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            changeMappings(
              mappings.filter(
                (item) => item.soil_problem_id !== removing.soil_problem_id,
              ),
            );
            setRemoving(null);
          }}
        />
      )}
    </form>
  );
}
