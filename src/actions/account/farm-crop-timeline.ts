"use server";
import { getTranslations, getLocale } from "next-intl/server";
import { ApiError } from "@/lib/api/ApiError";
import { withSoilCatalog } from "@/lib/soilAssessment";
import type { SoilConcurrency } from "@/types/soilAssessment";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/userAuth/dal";
import { handleActionError } from "@/lib/api/handleActionError";
import { accountCropTimelineAPI } from "@/lib/apis/account/farm-crop-timeline";
import type { FarmCropPhoto } from "@/types/account/farmCropPhoto";
import type { ActionResult, ApiResponse, PaginatedResponse } from "@/types/api";
import type {
  FarmCropLabour,
  FarmCropLabourInput,
  LabourContact,
} from "@/types/account/farmCropLabour";
import type {
  ActivityMutationData,
  CropDetailsSmartAction,
  CropTimelineData,
  NoteInput,
  RescheduleInput,
  SoilAssessmentDraft,
  SoilAssessmentFinalizeData,
  SoilAssessmentProgressInput,
  SoilAssessmentRecord,
  SoilAssessmentSaved,
  SoilAssessmentSmartAction,
  SoilAssessmentStepInput,
  SoilAssessmentTarget,
  SoilField,
  SoilHealthReportTarget,
  SoilHistoryPage,
  SoilQuestionHistoryRow,
  SoilReport,
  SoilTestCreateInput,
  SoilTestExtractionConfirmData,
  SoilTestExtractionConfirmRequest,
  SoilTestExtractionStart,
  SoilTestExtractionState,
  SoilTestHistoryFilter,
  SoilTestReportDetail,
  SoilTestReportSummary,
  SoilTestResultsInput,
  SoilTestSaveData,
  SoilTestSmartAction,
  SowingMethodSaveData,
  SowingMethodSmartAction,
  FieldLayoutEstimate,
  FieldLayoutInput,
  FieldLayoutSaveData,
  FieldLayoutSaveInput,
  FieldLayoutSmartAction,
} from "@/types/account/cropTimeline";
import type {
  ExpenseCategory,
  FarmCropExpense,
} from "@/types/account/farmCropExpense";

type FallbackKey =
  | "loadFailed"
  | "saveFailed"
  | "generateFailed"
  | "smartActions.cropDetails.loadFailed"
  | "smartActions.soilAssessment.loadFailed"
  | "smartActions.soilAssessment.saveFailed"
  | "smartActions.soilReport.loadFailed"
  | "smartActions.soilReport.createFailed"
  | "smartActions.soilReport.updateFailed"
  | "smartActions.sowingMethod.loadFailed"
  | "smartActions.sowingMethod.saveFailed"
  | "smartActions.fieldLayout.loadFailed"
  | "smartActions.fieldLayout.previewFailed"
  | "smartActions.fieldLayout.saveFailed"
  | "smartActions.soilTest.loadFailed"
  | "smartActions.soilTest.saveFailed"
  | "expenseDialog.categoriesLoadFailed"
  | "expenseDialog.saveFailed"
  | "expenseDialog.deleteFailed"
  | "labourDialog.contactsLoadFailed"
  | "labourDialog.expensesLoadFailed"
  | "labourDialog.saveFailed"
  | "labourDialog.deleteFailed"
  | "photoDialog.saveFailed"
  | "photos.deleteFailed";

const soilLoad = "smartActions.soilAssessment.loadFailed";
const soilSave = "smartActions.soilAssessment.saveFailed";

/** Rejects anything that is not a positive whole-number record id before it reaches a URL. */
function validId(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}

async function rejected<T>(fallbackKey: FallbackKey): Promise<ActionResult<T>> {
  const t = await getTranslations("farmerCropTimeline");
  return { success: false, message: t(fallbackKey) };
}

async function run<T>(
  id: number,
  request: () => Promise<ApiResponse<T>>,
  fallbackKey: FallbackKey,
): Promise<ActionResult<T>> {
  const t = await getTranslations("farmerCropTimeline");
  if (!validId(id)) return { success: false, message: t(fallbackKey) };
  try {
    await requireUser();
    const response = await request();
    return {
      success: response.status,
      data: response.data,
      message: response.status ? response.message : t(fallbackKey),
    };
  } catch (error) {
    return handleActionError<T>(error, t(fallbackKey));
  }
}

export async function deleteFarmCropPhoto(
  photoId: number,
): Promise<ActionResult<null>> {
  return run(
    photoId,
    () => accountCropTimelineAPI.deletePhoto(photoId),
    "photos.deleteFailed",
  );
}

export async function addFarmCropPhotos(
  cycleId: number,
  activityId: number,
  input: FormData,
): Promise<ActionResult<FarmCropPhoto[]>> {
  if (!validId(activityId)) return rejected("photoDialog.saveFailed");
  const data = new FormData();
  data.set("farm_crop_cycle_id", String(cycleId));
  data.set("activity_id", String(activityId));
  // Keep photo indices intact so Laravel's nested errors identify the same row.
  for (const [key, value] of input.entries()) {
    if (/^photos\[\d+\]\[image\]$/.test(key) && value instanceof File)
      data.append(key, value, value.name);
    else if (
      /^photos\[\d+\]\[(photo_date|notes)\]$/.test(key) &&
      typeof value === "string"
    )
      data.append(key, value);
  }
  return run(
    cycleId,
    () => accountCropTimelineAPI.createPhotos(data),
    "photoDialog.saveFailed",
  );
}

export async function getCropTimeline(
  cycleId: number,
): Promise<ActionResult<CropTimelineData>> {
  return run(cycleId, () => accountCropTimelineAPI.get(cycleId), "loadFailed");
}

export async function getExpenseCategories(): Promise<
  ActionResult<ExpenseCategory[]>
> {
  const t = await getTranslations("farmerCropTimeline");
  try {
    await requireUser();
    const response = await accountCropTimelineAPI.expenseCategories();
    return {
      success: response.status,
      data: response.data,
      message: response.status
        ? response.message
        : t("expenseDialog.categoriesLoadFailed"),
    };
  } catch (error) {
    return handleActionError<ExpenseCategory[]>(
      error,
      t("expenseDialog.categoriesLoadFailed"),
    );
  }
}

export async function getLabourContacts(
  keyword: string,
  page = 1,
): Promise<ActionResult<PaginatedResponse<LabourContact>>> {
  const t = await getTranslations("farmerCropTimeline.labourDialog");
  if (typeof keyword !== "string" || keyword.length > 150 || !validId(page))
    return { success: false, message: t("contactsLoadFailed") };
  try {
    await requireUser();
    const response = await accountCropTimelineAPI.labourContacts(keyword, page);
    return {
      success: response.status,
      data: response,
      message: response.status ? response.message : t("contactsLoadFailed"),
    };
  } catch (error) {
    return handleActionError(error, t("contactsLoadFailed"));
  }
}

export async function getActivityLabours(
  cycleId: number,
  activityId: number,
  page = 1,
): Promise<ActionResult<PaginatedResponse<FarmCropLabour>>> {
  const t = await getTranslations("farmerCropTimeline.labourDialog");
  if (![cycleId, activityId, page].every(validId))
    return { success: false, message: t("expensesLoadFailed") };
  try {
    await requireUser();
    const response = await accountCropTimelineAPI.activityLabours(
      cycleId,
      activityId,
      page,
    );
    return {
      success: response.status,
      data: response,
      message: response.status ? response.message : t("expensesLoadFailed"),
    };
  } catch (error) {
    return handleActionError(error, t("expensesLoadFailed"));
  }
}

export async function addFarmCropLabour(
  cycleId: number,
  activityId: number,
  input: FarmCropLabourInput,
): Promise<ActionResult<FarmCropLabour>> {
  if (!validId(activityId) || !input)
    return rejected("labourDialog.saveFailed");

  // Only writable record fields cross the API boundary; Laravel validates them.
  const contact =
    input.labour_contact_id !== undefined
      ? { labour_contact_id: input.labour_contact_id }
      : input.labour_contact
        ? {
            labour_contact: {
              name: input.labour_contact.name,
              mobile_number: input.labour_contact.mobile_number,
            },
          }
        : {};
  const payment =
    input.farm_crop_expense_id !== undefined
      ? { farm_crop_expense_id: input.farm_crop_expense_id }
      : { amount: input.amount, payment_date: input.payment_date };
  return run(
    cycleId,
    () =>
      accountCropTimelineAPI.createLabour({
        farm_crop_cycle_id: cycleId,
        activity_id: activityId,
        work_date: input.work_date,
        notes: input.notes,
        ...contact,
        ...payment,
      }),
    "labourDialog.saveFailed",
  );
}

export async function deleteFarmCropLabour(
  labourId: number,
): Promise<ActionResult<null>> {
  return run(
    labourId,
    () => accountCropTimelineAPI.deleteLabour(labourId),
    "labourDialog.deleteFailed",
  );
}

export async function addFarmCropExpense(
  cycleId: number,
  activityId: number,
  input: FormData,
): Promise<ActionResult<FarmCropExpense>> {
  if (!validId(activityId)) return rejected("expenseDialog.saveFailed");

  const data = new FormData();
  data.set("farm_crop_cycle_id", String(cycleId));
  data.set("activity_id", String(activityId));
  for (const field of [
    "expense_category",
    "amount",
    "expense_date",
    "notes",
  ] as const) {
    const value = input.get(field);
    if (typeof value === "string") data.set(field, value);
  }
  for (const attachment of input.getAll("attachments[]")) {
    if (attachment instanceof File)
      data.append("attachments[]", attachment, attachment.name);
  }

  return run(
    cycleId,
    () => accountCropTimelineAPI.createExpense(data),
    "expenseDialog.saveFailed",
  );
}

export async function deleteFarmCropExpense(
  expenseId: number,
): Promise<ActionResult<null>> {
  return run(
    expenseId,
    () => accountCropTimelineAPI.deleteExpense(expenseId),
    "expenseDialog.deleteFailed",
  );
}

export async function generateCropTimeline(
  cycleId: number,
): Promise<ActionResult<CropTimelineData>> {
  const result = await run(
    cycleId,
    () => accountCropTimelineAPI.generate(cycleId),
    "generateFailed",
  );
  // The crop list shows View Timeline once a timeline exists.
  if (result.success) revalidatePath("/account/crops");
  return result;
}

export async function markTimelineAlertSeen(
  cycleId: number,
): Promise<ActionResult<{ alert: { show: boolean } }>> {
  return run(
    cycleId,
    () => accountCropTimelineAPI.alertSeen(cycleId),
    "saveFailed",
  );
}

export async function updateActivityStatus(
  activityId: number,
  action: "complete" | "reopen",
): Promise<ActionResult<ActivityMutationData>> {
  if (action !== "complete" && action !== "reopen") {
    const t = await getTranslations("farmerCropTimeline");
    return { success: false, message: t("saveFailed") };
  }
  return run(
    activityId,
    () => accountCropTimelineAPI.status(activityId, action),
    "saveFailed",
  );
}

export async function rescheduleActivity(
  activityId: number,
  input: RescheduleInput,
): Promise<ActionResult<ActivityMutationData>> {
  const data: RescheduleInput = input.reset
    ? { reset: true }
    : { start_date: input.start_date, end_date: input.end_date };
  return run(
    activityId,
    () => accountCropTimelineAPI.schedule(activityId, data),
    "saveFailed",
  );
}

export async function addActivityNote(
  activityId: number,
  input: NoteInput,
): Promise<ActionResult<ActivityMutationData>> {
  return run(
    activityId,
    () =>
      accountCropTimelineAPI.addNote(activityId, {
        note: input.note,
        note_date: input.note_date,
      }),
    "saveFailed",
  );
}

export async function getCropDetailsSmartAction(
  activityId: number,
): Promise<ActionResult<CropDetailsSmartAction>> {
  return run(
    activityId,
    () => accountCropTimelineAPI.cropDetails(activityId),
    "smartActions.cropDetails.loadFailed",
  );
}

export async function getSowingMethodSmartAction(
  activityId: number,
): Promise<ActionResult<SowingMethodSmartAction>> {
  return run(
    activityId,
    () => accountCropTimelineAPI.sowingMethod(activityId),
    "smartActions.sowingMethod.loadFailed",
  );
}

/**
 * Saves the crop's sowing method with the revision the dialog loaded. A 409
 * comes back with `errors.reload`; a method that cannot be chosen is a 422 on
 * `sowing_method`.
 */
export async function saveSowingMethod(
  activityId: number,
  sowingMethod: string,
  revision: string,
): Promise<ActionResult<SowingMethodSaveData>> {
  if (typeof sowingMethod !== "string" || typeof revision !== "string")
    return rejected("smartActions.sowingMethod.saveFailed");
  return run(
    activityId,
    () =>
      accountCropTimelineAPI.saveSowingMethod(activityId, {
        sowing_method: sowingMethod,
        revision,
      }),
    "smartActions.sowingMethod.saveFailed",
  );
}

/*
 * Field Layout & Spacing. Values are sent in metres and counts; the backend
 * checks them with the layout registry (422 keyed `configuration.<key>`).
 */

/** Only the fields the backend accepts, so nothing else reaches the API. */
function fieldLayoutInput(input: FieldLayoutInput): FieldLayoutInput {
  return {
    crop_field_layout_id: input.crop_field_layout_id,
    configuration: input.configuration,
  };
}

export async function getFieldLayoutSmartAction(
  activityId: number,
): Promise<ActionResult<FieldLayoutSmartAction>> {
  return run(
    activityId,
    () => accountCropTimelineAPI.fieldLayout(activityId),
    "smartActions.fieldLayout.loadFailed",
  );
}

/** The estimate for unsaved values; nothing is saved. */
export async function previewFieldLayout(
  activityId: number,
  input: FieldLayoutInput,
): Promise<ActionResult<FieldLayoutEstimate>> {
  if (!validId(input?.crop_field_layout_id))
    return rejected("smartActions.fieldLayout.previewFailed");
  return run(
    activityId,
    () =>
      accountCropTimelineAPI.previewFieldLayout(
        activityId,
        fieldLayoutInput(input),
      ),
    "smartActions.fieldLayout.previewFailed",
  );
}

/** Saves the crop's plan with the revision the dialog loaded (0 for the first plan). */
export async function saveFieldLayout(
  activityId: number,
  input: FieldLayoutSaveInput,
): Promise<ActionResult<FieldLayoutSaveData>> {
  if (
    !validId(input?.crop_field_layout_id) ||
    !Number.isInteger(input.revision)
  )
    return rejected("smartActions.fieldLayout.saveFailed");
  return run(
    activityId,
    () =>
      accountCropTimelineAPI.saveFieldLayout(activityId, {
        ...fieldLayoutInput(input),
        notes: input.notes,
        revision: input.revision,
      }),
    "smartActions.fieldLayout.saveFailed",
  );
}

/*
 * Soil Assessment, for a Crop Timeline activity or a whole farm (Farm Manager).
 * Writes echo the timestamp token. Soil Assessment conflicts use HTTP 409;
 * a local reload marker keeps the existing dialog conflict behavior.
 */

/** Runs a Soil Assessment request once the target is an activity or a farm with a valid id. */
async function soilRun<T>(
  target: SoilAssessmentTarget,
  request: () => Promise<ApiResponse<T>>,
  fallbackKey: FallbackKey,
): Promise<ActionResult<T>> {
  if (target?.type !== "activity" && target?.type !== "farm")
    return rejected(fallbackKey);
  return run(
    target.id,
    async () => {
      try {
        return await request();
      } catch (error) {
        // apiRequest intentionally exposes status and validation only. A Soil Assessment 409
        // always needs a reload; keep that UI marker local to this feature.
        if (error instanceof ApiError && error.status === 409)
          throw new ApiError(error.message, 409, {
            ...error.errors,
            reload: ["conflict"],
          });
        throw error;
      }
    },
    fallbackKey,
  );
}

export async function getSoilAssessmentSmartAction(
  target: SoilAssessmentTarget,
  includeCatalog = true,
): Promise<ActionResult<SoilAssessmentSmartAction>> {
  return soilRun(
    target,
    async () => {
      if (!includeCatalog) return accountCropTimelineAPI.soilAssessment(target);
      const [response, catalog, locale] = await Promise.all([
        accountCropTimelineAPI.soilAssessment(target),
        accountCropTimelineAPI.soilAssessmentTypes(),
        getLocale(),
      ]);
      if (!response.status || !catalog.status || !Array.isArray(catalog.data))
        throw new ApiError("Invalid soil catalog response", 502);
      return {
        ...response,
        data: withSoilCatalog(response.data, catalog.data, locale),
      };
    },
    soilLoad,
  );
}

export async function startSoilAssessmentDraft(
  target: SoilAssessmentTarget,
): Promise<ActionResult<SoilAssessmentDraft>> {
  return soilRun(
    target,
    () => accountCropTimelineAPI.startSoilAssessmentDraft(target),
    soilSave,
  );
}

export async function saveSoilAssessmentStep(
  target: SoilAssessmentTarget,
  draftId: number,
  step: number,
  input: SoilAssessmentStepInput,
): Promise<ActionResult<SoilAssessmentDraft>> {
  if (!validId(draftId) || !Number.isInteger(step) || step < 1 || step > 6)
    return rejected(soilSave);
  const data: SoilAssessmentStepInput = {
    ...(input.expected_updated_at
      ? { expected_updated_at: input.expected_updated_at }
      : { revision: input.revision! }),
  };
  for (const key of [
    "status",
    "selected_option_ids",
    "other_type",
    "skip",
    "reused_previous",
    "condition_confirmed",
    "next_step",
    "answer",
  ] as const) {
    if (input[key] !== undefined) Object.assign(data, { [key]: input[key] });
  }
  return soilRun(
    target,
    () =>
      accountCropTimelineAPI.saveSoilAssessmentStep(
        target,
        draftId,
        step,
        data,
      ),
    soilSave,
  );
}

export async function saveSoilAssessmentProgress(
  target: SoilAssessmentTarget,
  draftId: number,
  input: SoilAssessmentProgressInput,
): Promise<ActionResult<SoilAssessmentDraft>> {
  if (!validId(draftId)) return rejected(soilSave);
  const data: SoilAssessmentProgressInput = {
    ...(input.expected_updated_at
      ? { expected_updated_at: input.expected_updated_at }
      : { revision: input.revision! }),
    current_step: input.current_step,
  };
  if (input.notes !== undefined) data.notes = input.notes;
  return soilRun(
    target,
    () =>
      accountCropTimelineAPI.saveSoilAssessmentProgress(target, draftId, data),
    soilSave,
  );
}

export async function uploadSoilAssessmentPhoto(
  target: SoilAssessmentTarget,
  draftId: number,
  form: FormData,
): Promise<ActionResult<SoilAssessmentDraft>> {
  const photo = form.get("photo");
  const revision = Number(form.get("revision"));
  const timestamp = form.get("expected_updated_at");
  if (
    !validId(draftId) ||
    !(photo instanceof File) ||
    (!(
      typeof timestamp === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(timestamp)
    ) &&
      !validId(revision))
  )
    return rejected(soilSave);
  const data = new FormData();
  if (typeof timestamp === "string")
    data.append("expected_updated_at", timestamp);
  else data.append("revision", String(revision));
  data.append("photo", photo);
  return soilRun(
    target,
    () =>
      accountCropTimelineAPI.uploadSoilAssessmentPhoto(target, draftId, data),
    soilSave,
  );
}

const photoIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function removeSoilAssessmentPhoto(
  target: SoilAssessmentTarget,
  draftId: number,
  photoId: string,
): Promise<ActionResult<SoilAssessmentDraft>> {
  if (!validId(draftId) || !photoIdPattern.test(photoId))
    return rejected(soilSave);
  return soilRun(
    target,
    () =>
      accountCropTimelineAPI.removeSoilAssessmentPhoto(
        target,
        draftId,
        photoId,
      ),
    soilSave,
  );
}

export async function finalizeSoilAssessment(
  target: SoilAssessmentTarget,
  draftId: number,
  concurrency: SoilConcurrency,
): Promise<ActionResult<SoilAssessmentFinalizeData | SoilAssessmentSaved>> {
  if (!validId(draftId)) return rejected(soilSave);
  return soilRun(
    target,
    () =>
      accountCropTimelineAPI.finalizeSoilAssessment(
        target,
        draftId,
        concurrency,
      ),
    soilSave,
  );
}

export async function discardSoilAssessmentDraft(
  target: SoilAssessmentTarget,
  draftId: number,
): Promise<ActionResult<SoilAssessmentSmartAction>> {
  if (!validId(draftId)) return rejected(soilSave);
  return soilRun(
    target,
    () => accountCropTimelineAPI.discardSoilAssessmentDraft(target, draftId),
    soilSave,
  );
}

/** One history page: one question's answers, or full assessments when `question` is null. */
export async function getSoilAssessmentHistory(
  target: SoilAssessmentTarget,
  question: SoilField | null,
  page: number,
): Promise<
  ActionResult<SoilHistoryPage<SoilAssessmentRecord | SoilQuestionHistoryRow>>
> {
  if (!validId(page) || (question !== null && !/^[a-z_]+$/.test(question)))
    return rejected(soilLoad);
  return soilRun(
    target,
    async () => {
      const response = await accountCropTimelineAPI.soilAssessmentHistory(
        target,
        { page, ...(question ? { question } : {}) },
      );
      return {
        status: response.status,
        message: response.message,
        data: {
          items: response.data,
          current_page: response.pagination.current_page,
          last_page: response.pagination.last_page,
          total: response.pagination.total,
        },
      };
    },
    soilLoad,
  );
}

export async function getSoilAssessmentHistoryItem(
  target: SoilAssessmentTarget,
  assessmentId: number,
): Promise<ActionResult<SoilAssessmentRecord>> {
  if (!validId(assessmentId)) return rejected(soilLoad);
  return soilRun(
    target,
    () =>
      accountCropTimelineAPI.soilAssessmentHistoryItem(target, assessmentId),
    soilLoad,
  );
}

/**
 * The soil report of a saved assessment, for an activity or a whole farm.
 * `missing`: the assessment has no report yet (404), so the screen offers
 * Create report instead of Retry.
 */
export async function getSoilReport(
  target: SoilAssessmentTarget,
  assessmentId: number,
): Promise<ActionResult<SoilReport> & { missing?: boolean }> {
  const fallback = "smartActions.soilReport.loadFailed";
  if (!validId(assessmentId)) return rejected(fallback);
  let missing = false;
  const result = await soilRun(
    target,
    async () => {
      try {
        return await accountCropTimelineAPI.soilReport(target, assessmentId);
      } catch (error) {
        missing = error instanceof ApiError && error.status === 404;
        throw error;
      }
    },
    fallback,
  );
  return missing ? { ...result, missing } : result;
}

/**
 * Creates the missing report of a saved assessment (Create report, Try
 * again). The backend returns the existing report when there already is one.
 */
export async function generateSoilReport(
  target: SoilAssessmentTarget,
  assessmentId: number,
): Promise<ActionResult<SoilReport>> {
  const fallback = "smartActions.soilReport.createFailed";
  if (!validId(assessmentId)) return rejected(fallback);
  return soilRun(
    target,
    () => accountCropTimelineAPI.generateSoilReport(target, assessmentId),
    fallback,
  );
}

/**
 * Sends an Update report request through `send`. The message says whether
 * the report changed. Too many updates (429) get their own message: wait a
 * minute and try again.
 */
async function updateReport(
  send: (
    request: () => Promise<ApiResponse<SoilReport>>,
  ) => Promise<ActionResult<SoilReport>>,
  request: () => Promise<ApiResponse<SoilReport>>,
): Promise<ActionResult<SoilReport>> {
  let throttled = false;
  const result = await send(async () => {
    try {
      return await request();
    } catch (error) {
      throttled = error instanceof ApiError && error.status === 429;
      throw error;
    }
  });
  if (!throttled) return result;
  const t = await getTranslations("farmerCropTimeline");
  return {
    success: false,
    message: t("smartActions.soilReport.updateThrottled"),
  };
}

/** Update report: rebuilds a saved assessment's report from the same answers. */
export async function regenerateSoilReport(
  target: SoilAssessmentTarget,
  assessmentId: number,
): Promise<ActionResult<SoilReport>> {
  const fallback = "smartActions.soilReport.updateFailed";
  if (!validId(assessmentId)) return rejected(fallback);
  return updateReport(
    (request) => soilRun(target, request, fallback),
    () => accountCropTimelineAPI.regenerateSoilReport(target, assessmentId),
  );
}

/** Runs a soil health report request once the target is a crop or a farm with a valid id. */
function healthRun<T>(
  target: SoilHealthReportTarget,
  request: () => Promise<ApiResponse<T>>,
  fallbackKey: FallbackKey,
): Promise<ActionResult<T>> {
  if (target?.type !== "crop" && target?.type !== "farm")
    return rejected(fallbackKey);
  return run(target.id, request, fallbackKey);
}

/**
 * A crop's or farm's current soil health report: saved (its own latest
 * assessment's) or built now from the latest information (`live`).
 */
export async function getSoilHealthReport(
  target: SoilHealthReportTarget,
): Promise<ActionResult<SoilReport>> {
  return healthRun(
    target,
    () => accountCropTimelineAPI.soilHealthReport(target),
    "smartActions.soilReport.loadFailed",
  );
}

/** Update report on a crop's or farm's current report (a saved one; a live one never changes). */
export async function updateSoilHealthReport(
  target: SoilHealthReportTarget,
): Promise<ActionResult<SoilReport>> {
  const fallback = "smartActions.soilReport.updateFailed";
  return updateReport(
    (request) => healthRun(target, request, fallback),
    () => accountCropTimelineAPI.updateSoilHealthReport(target),
  );
}

export async function deleteActivityNote(
  noteId: number,
): Promise<ActionResult<ActivityMutationData>> {
  return run(
    noteId,
    () => accountCropTimelineAPI.deleteNote(noteId),
    "saveFailed",
  );
}

const soilTestLoad = "smartActions.soilTest.loadFailed";
const soilTestSave = "smartActions.soilTest.saveFailed";
const parameterCode = /^[a-z_]+$/;
const resultFields = [
  "reported_value",
  "unit_code",
  "reporting_basis",
  "test_method",
] as const;

/** The report files of a form as `files[]`; anything that is not a file is dropped. */
function soilTestFiles(form: FormData): FormData {
  const data = new FormData();
  for (const file of form.getAll("files"))
    if (file instanceof File) data.append("files[]", file);
  return data;
}

export async function getSoilTestSmartAction(
  activityId: number,
): Promise<ActionResult<SoilTestSmartAction>> {
  return run(
    activityId,
    () => accountCropTimelineAPI.soilTest(activityId),
    soilTestLoad,
  );
}

/**
 * Saves a new report from report files (`files` in the form) and/or results,
 * sent as multipart. The Idempotency-Key makes a repeated submit save once.
 */
export async function createSoilTestReport(
  activityId: number,
  input: SoilTestCreateInput,
  form: FormData,
  idempotencyKey: string,
): Promise<ActionResult<SoilTestSaveData>> {
  if (!photoIdPattern.test(idempotencyKey)) return rejected(soilTestSave);
  const data = soilTestFiles(form);
  if (input.test_date) data.append("test_date", input.test_date);
  if (input.laboratory_name)
    data.append("laboratory_name", input.laboratory_name);
  for (const [code, result] of Object.entries(input.results ?? {})) {
    if (!parameterCode.test(code)) return rejected(soilTestSave);
    for (const field of resultFields) {
      const value = result[field];
      if (value) data.append(`results[${code}][${field}]`, value);
    }
  }
  return run(
    activityId,
    () =>
      accountCropTimelineAPI.createSoilTest(activityId, data, idempotencyKey),
    soilTestSave,
  );
}

/** Adds, corrects or removes results of a saved report; unlisted results stay. */
export async function saveSoilTestResults(
  activityId: number,
  reportId: number,
  input: SoilTestResultsInput,
): Promise<ActionResult<SoilTestSaveData>> {
  const codes = Object.keys(input.results);
  if (!validId(reportId) || !codes.every((code) => parameterCode.test(code)))
    return rejected(soilTestSave);
  return run(
    activityId,
    () =>
      accountCropTimelineAPI.saveSoilTestResults(activityId, reportId, input),
    soilTestSave,
  );
}

/** Adds report pages or files (`files` in the form) to a saved report. */
export async function addSoilTestFiles(
  activityId: number,
  reportId: number,
  form: FormData,
  confirmShared: boolean,
  idempotencyKey: string,
): Promise<ActionResult<SoilTestSaveData>> {
  if (!validId(reportId) || !photoIdPattern.test(idempotencyKey))
    return rejected(soilTestSave);
  const data = soilTestFiles(form);
  if (confirmShared) data.append("confirm_shared_correction", "1");
  return run(
    activityId,
    () =>
      accountCropTimelineAPI.addSoilTestFiles(
        activityId,
        reportId,
        data,
        idempotencyKey,
      ),
    soilTestSave,
  );
}

/** The reading of a report, for the loader's polling and for resuming. It never starts a reading. */
export async function getSoilTestExtraction(
  activityId: number,
  reportId: number,
): Promise<ActionResult<SoilTestExtractionState>> {
  if (!validId(reportId)) return rejected(soilTestLoad);
  return run(
    activityId,
    () => accountCropTimelineAPI.soilTestExtraction(activityId, reportId),
    soilTestLoad,
  );
}

/** Reads a saved report on the farmer's request, or tries again after a failure. */
export async function startSoilTestExtraction(
  activityId: number,
  reportId: number,
): Promise<ActionResult<SoilTestExtractionStart>> {
  if (!validId(reportId)) return rejected(soilTestSave);
  return run(
    activityId,
    () => accountCropTimelineAPI.startSoilTestExtraction(activityId, reportId),
    soilTestSave,
  );
}

/** Verify & Save: the values the farmer checked become the report's results. */
export async function confirmSoilTestExtraction(
  activityId: number,
  reportId: number,
  input: SoilTestExtractionConfirmRequest,
): Promise<ActionResult<SoilTestExtractionConfirmData>> {
  const codes = Object.keys(input.results);
  if (
    !validId(reportId) ||
    !photoIdPattern.test(input.attempt_id) ||
    !codes.every((code) => parameterCode.test(code))
  )
    return rejected(soilTestSave);
  return run(
    activityId,
    () =>
      accountCropTimelineAPI.confirmSoilTestExtraction(
        activityId,
        reportId,
        input,
      ),
    soilTestSave,
  );
}

export async function getSoilTestHistory(
  activityId: number,
  filter: SoilTestHistoryFilter,
  page: number,
): Promise<ActionResult<SoilHistoryPage<SoilTestReportSummary>>> {
  if (!validId(page) || !["all", "farm", "crop"].includes(filter))
    return rejected(soilTestLoad);
  return run(
    activityId,
    async () => {
      const response = await accountCropTimelineAPI.soilTestHistory(
        activityId,
        { filter, page },
      );
      return {
        status: response.status,
        message: response.message,
        data: {
          items: response.data,
          current_page: response.pagination.current_page,
          last_page: response.pagination.last_page,
          total: response.pagination.total,
        },
      };
    },
    soilTestLoad,
  );
}

export async function getSoilTestReport(
  activityId: number,
  reportId: number,
): Promise<ActionResult<SoilTestReportDetail>> {
  if (!validId(reportId)) return rejected(soilTestLoad);
  return run(
    activityId,
    () => accountCropTimelineAPI.soilTestReport(activityId, reportId),
    soilTestLoad,
  );
}
