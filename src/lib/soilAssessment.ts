import type {
  SoilAssessmentSmartAction,
  SoilAssessmentDraft,
  SoilQuestion,
} from "@/types/account/cropTimeline";
import type {
  SoilAssessmentType,
  SoilConcurrency,
} from "@/types/soilAssessment";

/** One catalog load, reused for every question throughout the open dialog. */
export function withSoilCatalog(
  payload: SoilAssessmentSmartAction,
  catalog: SoilAssessmentType[],
  locale: string,
): SoilAssessmentSmartAction {
  const other = locale === "hi" ? "en" : "hi";
  return {
    ...payload,
    questions: payload.questions.map((question) => ({
      ...question,
      options: catalog
        .filter(
          (option) =>
            option.status && option.assessment_type === question.field,
        )
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .map((option) => ({
          ...option,
          code: option.slug,
          image: `${question.field}_${option.slug}`,
          label:
            option.translations[locale]?.title ||
            option.translations.en?.title ||
            option.title ||
            "—",
          other_label:
            option.translations[other]?.title ||
            option.translations.en?.title ||
            option.title ||
            "—",
          short_description:
            option.translations[locale]?.short_description ??
            option.translations.en?.short_description ??
            null,
          description:
            option.translations[locale]?.description ??
            option.translations.en?.description ??
            null,
        })),
    })),
  };
}

/** Echo the exact server token. The numeric token remains compatible during rollout. */
export function soilConcurrency(draft: SoilAssessmentDraft): SoilConcurrency {
  return draft.expected_updated_at
    ? { expected_updated_at: draft.expected_updated_at }
    : { revision: draft.revision };
}

/** Reserved choices use their real catalog IDs too; Laravel normalizes their representation. */
export function soilSelectionIds(
  question: SoilQuestion,
  value: string | string[] | null,
): number[] | null {
  const codes = value === null ? [] : Array.isArray(value) ? value : [value];
  if (!codes.length) return null;
  const options = codes.map((code) =>
    question.options.find((option) => option.code === code),
  );
  if (
    options.some(
      (option) => !option || !Number.isSafeInteger(option.id) || option.id < 1,
    )
  )
    return null;
  return options.map((option) => option!.id);
}
