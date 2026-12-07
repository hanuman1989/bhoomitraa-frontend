"use client";
import type { ReactNode } from "react";
import { useTranslations, useFormatter } from "next-intl";
import type {
  SoilAssessmentTarget,
  SoilField,
} from "@/types/account/cropTimeline";
import SoilAssessmentAttachments from "./SoilAssessmentAttachments";
import SoilAssessmentQuestion from "./SoilAssessmentQuestion";
import SoilAssessmentReview from "./SoilAssessmentReview";
import SoilAssessmentStepper from "./SoilAssessmentStepper";
import { soilPhotoUrl } from "./soilAssessmentImages";
import {
  answerOn,
  hasAnswer,
  canVisit,
  previousAnswer,
  stepStates,
  type WizardState,
} from "./soilAssessmentWizard";
import type { SoilAssessmentActions } from "./useSoilAssessment";

/**
 * The dialog body for the current view: one question, Review & Save, or the
 * saved summary.
 */
export default function SoilAssessmentContent({
  wizard,
  actions,
  target,
  disabled,
  onHistory,
  reportBanner,
}: {
  wizard: WizardState;
  actions: SoilAssessmentActions;
  target: SoilAssessmentTarget;
  disabled: boolean;
  /** One question's history, or every assessment with `null`. */
  onHistory: (field: SoilField | null) => void;
  /** The saved assessment's soil report, above its answers. */
  reportBanner?: ReactNode;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  const format = useFormatter();
  const { payload, draft } = wizard;
  const historyAvailable = payload.history.available;
  const sourceOf = (record: {
    assessed_on_label: string;
    source_label: string;
    area_label: string;
  }) =>
    t("sourceMeta", {
      date: record.assessed_on_label,
      source: record.source_label,
      area: record.area_label,
    });

  if (wizard.view === "summary") {
    const saved = payload.saved;
    if (!saved)
      return (
        <p className="rounded-2xl bg-gray-50 p-6 text-center text-gray-600 dark:bg-gray-800 dark:text-gray-300">
          {t("noneSaved")}
        </p>
      );
    return (
      <SoilAssessmentReview
        questions={payload.questions}
        answers={saved.answers}
        heading={t("savedTitle")}
        meta={sourceOf(saved)}
        banner={reportBanner}
        historyAvailable={historyAvailable}
        onAllHistory={() => onHistory(null)}
      >
        <SoilAssessmentAttachments
          notes={saved.notes ?? ""}
          photos={saved.photos}
          rules={payload.photo_rules}
          notesMaxLength={payload.notes_max_length}
          photoUrl={(photo) =>
            soilPhotoUrl(target, "history", saved.id, photo.id)
          }
          readOnly
          disabled
        />
      </SoilAssessmentReview>
    );
  }

  const stepper = (
    <SoilAssessmentStepper
      questions={payload.questions}
      reviewTitle={payload.review_title}
      current={wizard.step}
      total={payload.steps_total}
      states={stepStates(wizard)}
      canVisit={(step) => canVisit(wizard, step)}
      disabled={disabled}
      onSelect={(step) => void actions.goTo(step)}
    />
  );

  if (wizard.view === "review")
    return (
      <>
        {stepper}
        <SoilAssessmentReview
          questions={payload.questions}
          answers={Object.fromEntries(
            (draft?.steps ?? []).map((step) => [step.field, step.answer]),
          )}
          reuse={Object.fromEntries(
            payload.questions.map((question) => [
              question.field,
              answerOn(wizard, question.step).reuse,
            ]),
          )}
          heading={t("stepHeading", {
            step: payload.steps_total,
            title: payload.review_title,
          })}
          subheading={t("reviewIntro")}
          meta={t("reviewMeta", {
            farm: payload.context.farm.name,
            area: payload.context.area.label,
          })}
          historyAvailable={historyAvailable}
          onAllHistory={() => onHistory(null)}
          onEdit={
            disabled ? undefined : (step) => void actions.goTo(step, true)
          }
        >
          <SoilAssessmentAttachments
            notes={wizard.notes}
            photos={draft?.photos ?? []}
            rules={payload.photo_rules}
            notesMaxLength={payload.notes_max_length}
            photoUrl={(photo) =>
              soilPhotoUrl(target, "drafts", draft?.id ?? 0, photo.id)
            }
            readOnly={false}
            disabled={disabled}
            onNotesChange={actions.setNotes}
            onUpload={actions.uploadPhoto}
            onRemove={(photo) => void actions.removePhoto(photo)}
          />
        </SoilAssessmentReview>
      </>
    );

  const question = payload.questions[wizard.step - 1];
  const answer = answerOn(wizard, wizard.step);
  const reference = payload.previous;
  const reusable = previousAnswer(wizard, question);
  const priorAnswer = reference?.answers[question.field];
  const previousUnavailable = !reusable && hasAnswer(priorAnswer?.value);
  const source = reference?.answers[question.field]?.source;
  const previousSource = source
    ? t("sourceMeta", {
        date: format.dateTime(new Date(source.assessed_at), {
          dateStyle: "medium",
          timeZone: "Asia/Kolkata",
        }),
        source: t(source.area_scope === "farm" ? "sourceFarm" : "sourceCrop"),
        area: t(source.area_scope === "farm" ? "areaFarm" : "areaCrop"),
      })
    : reference
      ? sourceOf(reference)
      : "";
  return (
    <>
      {stepper}
      <SoilAssessmentQuestion
        question={question}
        selection={answer.value}
        reuse={answer.reuse}
        previous={
          reusable ?? (previousUnavailable ? (priorAnswer ?? null) : null)
        }
        previousUnavailable={previousUnavailable}
        previousSource={previousSource}
        confirming={wizard.confirming}
        disabled={disabled}
        historyAvailable={historyAvailable}
        onSelect={actions.select}
        onUsePrevious={actions.usePrevious}
        onConfirmSame={() => actions.confirm(true)}
        onConfirmChanged={() => actions.confirm(false)}
        onHistory={() => onHistory(question.field)}
      />
    </>
  );
}
