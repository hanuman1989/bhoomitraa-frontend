"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { languages, getLanguage } from "@/i18n/languages";
import ComponentCard from "@/components/admin/common/ComponentCard";
import ImagePreview from "@/components/common/ImagePreview";
import Badge from "@/components/admin/ui/badge/Badge";
import type { ApiValidationErrors } from "@/types/api";
import type {
  SoilTreatment,
  SoilTreatmentConfiguration,
  SoilTreatmentStep,
} from "@/types/admin/soilTreatment";
import TreatmentVerification from "./TreatmentVerification";

export default function TreatmentReview({
  treatment,
  configuration,
  busy,
  viewOnly,
  errors,
  onEdit,
  onFinalize,
  onUpdated,
  onBusyChange,
}: {
  treatment: SoilTreatment;
  configuration: SoilTreatmentConfiguration;
  busy: boolean;
  viewOnly: boolean;
  errors: ApiValidationErrors;
  onEdit: (step: SoilTreatmentStep) => void;
  onFinalize: () => void;
  onUpdated: (record: SoilTreatment) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const t = useTranslations("soilTreatments");
  const [tab, setTab] = useState<"problems" | "fertilizers">("problems");
  const issues = { ...treatment.validation_issues, ...errors };
  const rows = [
    ["slug", treatment.slug],
    ["treatment_type", treatment.treatment_type_label],
    ["application_timing", treatment.formatted_timing_label],
    ["requires_soil_test", t(treatment.requires_soil_test ? "yes" : "no")],
    [
      "requires_expert_review",
      t(treatment.requires_expert_review ? "yes" : "no"),
    ],
    ["sort_order", treatment.sort_order],
    ["verification_status", treatment.verification_status_label],
    ["is_active", treatment.is_active_label],
    ["requested_is_active", t(treatment.requested_is_active ? "yes" : "no")],
    ["setup_status", treatment.setup_status_label],
  ];
  function editButton(step: SoilTreatmentStep) {
    return (
      !viewOnly && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onEdit(step)}
          className="text-brand-600 dark:text-brand-300 mb-3 min-h-9 rounded-lg border border-gray-300 px-3 text-sm font-medium disabled:opacity-50 dark:border-gray-700"
          aria-label={t("review.editSection", {
            section: t(`wizard.step${step}`),
          })}
        >
          {t("edit")}
        </button>
      )
    );
  }
  function issueStep(field: string): SoilTreatmentStep {
    if (field.startsWith("translations")) return 3;
    if (/^(images|image_order|retain_image_ids|remove_image_ids)/.test(field))
      return 2;
    if (/^(problem_mappings|fertilizer_ids)/.test(field)) return 4;
    if (field === "completed_step") return treatment.next_step ?? 1;
    return 1;
  }
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold text-gray-950 dark:text-white">
          {t("review.title")}
        </h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          {t("review.description")}
        </p>
      </div>
      {Object.keys(issues).length > 0 && (
        <section
          role="alert"
          className="bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-400 space-y-2 rounded-xl p-4"
        >
          <h3 className="font-semibold">{t("review.issues")}</h3>
          <ul className="list-disc space-y-2 ps-5">
            {Object.entries(issues).map(([field, messages]) => (
              <li key={field} className="text-sm">
                {messages.join(" ")}
                {!viewOnly && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onEdit(issueStep(field))}
                    className="ms-2 min-h-9 underline"
                  >
                    {t("review.openStep", { step: issueStep(field) })}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <ComponentCard title={t("wizard.step1")}>
          {editButton(1)}
          <dl className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
            {rows.map(([field, value]) => (
              <div key={field} className="grid grid-cols-2 gap-4 py-2">
                <dt className="font-medium text-gray-900 dark:text-gray-200">
                  {t(`fields.${field}`)}
                </dt>
                <dd className="break-words text-gray-600 dark:text-gray-400">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <TreatmentVerification
            treatment={treatment}
            configuration={configuration}
            disabled={busy}
            onUpdated={onUpdated}
            onBusyChange={onBusyChange}
          />
        </ComponentCard>
        <ComponentCard
          title={t("review.images", { count: treatment.image_count })}
        >
          {editButton(2)}
          {!treatment.images.length && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("media.noImages")}
            </p>
          )}
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {treatment.images.map((image, index) => (
              <li key={image.id} className="relative">
                <ImagePreview
                  src={image.image_url}
                  alt={t("media.imageAlt", { number: index + 1 })}
                  width={180}
                  height={140}
                  className="aspect-4/3 w-full rounded-lg object-cover"
                />
                {image.is_primary && (
                  <span className="bg-brand-500 absolute start-2 top-2 rounded-full px-2 py-1 text-xs text-white">
                    {t("media.primary")}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </ComponentCard>
        <ComponentCard title={t("wizard.step3")}>
          {editButton(3)}
          <div className="space-y-5">
            {languages.map(({ id }) => {
              const value = treatment.translations[id],
                language = getLanguage(id);
              return (
                <section
                  key={id}
                  lang={id}
                  dir={language.dir}
                  className="rounded-lg border border-gray-200 p-4 dark:border-gray-700"
                >
                  <h3 className="text-brand-700 dark:text-brand-300 mb-3 font-semibold">
                    {language.name}
                  </h3>
                  {!value ? (
                    <p className="text-sm text-gray-500">{t("unavailable")}</p>
                  ) : (
                    <>
                      <dl className="space-y-3 text-sm">
                        {["name", "short_description", "benefits"].map(
                          (field) => (
                            <div key={field}>
                              <dt className="font-medium text-gray-900 dark:text-gray-200">
                                {t(`fields.${field}`)}
                              </dt>
                              <dd className="mt-1 whitespace-pre-wrap text-gray-600 dark:text-gray-400">
                                {value[field as keyof typeof value] ||
                                  t("none")}
                              </dd>
                            </div>
                          ),
                        )}
                      </dl>
                      <details className="mt-3 text-sm">
                        <summary className="text-brand-600 dark:text-brand-300 cursor-pointer py-2 font-medium">
                          {t("review.allTranslations")}
                        </summary>
                        <dl className="mt-3 space-y-3">
                          {[
                            "description",
                            "application_guidance",
                            "precautions",
                            "expected_improvement",
                          ].map((field) => (
                            <div key={field}>
                              <dt className="font-medium text-gray-900 dark:text-gray-200">
                                {t(`fields.${field}`)}
                              </dt>
                              <dd className="mt-1 whitespace-pre-wrap text-gray-600 dark:text-gray-400">
                                {value[field as keyof typeof value] ||
                                  t("none")}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                    </>
                  )}
                </section>
              );
            })}
          </div>
        </ComponentCard>
        <ComponentCard title={t("wizard.step4")}>
          {editButton(4)}
          <div
            className="mb-4 flex flex-wrap gap-2"
            role="group"
            aria-label={t("relations.title")}
          >
            <button
              type="button"
              aria-pressed={tab === "problems"}
              onClick={() => setTab("problems")}
              className="text-brand-600 dark:text-brand-300 aria-pressed:bg-brand-50 dark:aria-pressed:bg-brand-500/15 min-h-10 rounded-lg border border-gray-200 px-3 text-sm dark:border-gray-700"
            >
              {t("review.problems", {
                count: treatment.problem_mappings.length,
              })}
            </button>
            <button
              type="button"
              aria-pressed={tab === "fertilizers"}
              onClick={() => setTab("fertilizers")}
              className="text-brand-600 dark:text-brand-300 aria-pressed:bg-brand-50 dark:aria-pressed:bg-brand-500/15 min-h-10 rounded-lg border border-gray-200 px-3 text-sm dark:border-gray-700"
            >
              {t("review.fertilizers", { count: treatment.fertilizers.length })}
            </button>
          </div>
          {tab === "problems" ? (
            <ul className="space-y-4">
              {treatment.problem_mappings.map((mapping) => (
                <li
                  key={mapping.id ?? mapping.soil_problem_id}
                  className="space-y-2 rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-700"
                >
                  <h3 className="font-semibold text-gray-900 dark:text-gray-200">
                    {mapping.soil_problem?.name ??
                      mapping.soil_problem?.name_en ??
                      String(mapping.soil_problem_id)}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    {t("relations.recommendation")}:{" "}
                    {mapping.recommendation_type_label}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {mapping.allowed_evidence_labels.map((label) => (
                      <Badge key={label} size="sm" color="info">
                        {label}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-gray-600 dark:text-gray-400">
                    {t("relations.applicability")}:{" "}
                    {mapping.applicability_label ??
                      (mapping.applicability_conditions
                        ? t("relations.savedConditions")
                        : t("none"))}
                  </p>
                  <p className="text-gray-600 dark:text-gray-400">
                    {t("fields.sort_order")}: {mapping.sort_order}
                  </p>
                  <p className="text-gray-600 dark:text-gray-400">
                    {mapping.verification_status_label} ·{" "}
                    {t(mapping.is_active ? "active" : "inactive")}
                  </p>
                  {!mapping.publication_eligible && (
                    <p className="text-warning-600 dark:text-warning-400 text-xs">
                      {t("relations.mappingNotEligible")}
                    </p>
                  )}
                </li>
              ))}
              {!treatment.problem_mappings.length && (
                <li className="text-sm text-gray-500">
                  {t("relations.noMappings")}
                </li>
              )}
            </ul>
          ) : (
            <ul className="space-y-3">
              {treatment.fertilizers.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300"
                >
                  <ImagePreview
                    src={item.image_url ?? ""}
                    alt=""
                    width={48}
                    height={36}
                    className="h-9 w-12 rounded object-cover"
                  />
                  <div>
                    {item.name ?? item.name_en ?? String(item.id)}
                    {!item.is_eligible && (
                      <p className="text-warning-600 dark:text-warning-400 text-xs">
                        {t("relations.savedIneligible")}
                      </p>
                    )}
                  </div>
                </li>
              ))}
              {!treatment.fertilizers.length && (
                <li className="text-sm text-gray-500">{t("none")}</li>
              )}
            </ul>
          )}
          <p className="bg-brand-25 dark:bg-brand-500/10 mt-5 rounded-lg p-3 text-sm text-gray-600 dark:text-gray-300">
            {t("relations.fertilizerHelp")}
          </p>
        </ComponentCard>
      </div>
      <p className="bg-brand-25 dark:bg-brand-500/10 rounded-xl p-4 text-sm text-gray-600 dark:text-gray-300">
        {t("review.notice")}
      </p>
      {!viewOnly && (
        <form
          id="treatment-step-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (
              !busy &&
              treatment.can_finalize &&
              treatment.setup_status !== "completed"
            )
              onFinalize();
          }}
        />
      )}
    </div>
  );
}
