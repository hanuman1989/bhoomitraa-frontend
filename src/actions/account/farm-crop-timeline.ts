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
import type { SoilReport } from "@/types/account/soilReport";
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
  SoilHistoryPage,
  SoilQuestionHistoryRow,
  SoilTestCreateInput,
  SoilTestDeleteData,
  SoilTestDiscardData,
  SoilTestHistoryFilter,
  SoilTestHistoryItem,
  SoilTestOptions,
  SoilTestReportDetail,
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
  | "smartActions.sowingMethod.loadFailed"
  | "smartActions.sowingMethod.saveFailed"
  | "smartActions.fieldLayout.loadFailed"
  | "smartActions.fieldLayout.previewFailed"
  | "smartActions.fieldLayout.saveFailed"
  | "smartActions.soilTest.loadFailed"
  | "smartActions.soilTest.saveFailed"
  | "smartActions.soilTest.deleteFailed"
  | "smartActions.soilReport.loadFailed"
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

/**
 * The crop's Soil Report for a timeline activity. A 404 (the activity has no
 * soil smart action, or is not the farmer's) comes back with
 * `errors.report: ["not_found"]`, so the dialog closes instead of retrying.
 */
export async function getSoilReport(
  activityId: number,
): Promise<ActionResult<SoilReport>> {
  return run(
    activityId,
    async () => {
      try {
        return await accountCropTimelineAPI.soilReport(activityId);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404)
          throw new ApiError(error.message, 404, {
            ...error.errors,
            report: ["not_found"],
          });
        throw error;
      }
    },
    "smartActions.soilReport.loadFailed",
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

/**
 * What the Soil Test dialog needs: its payload and the parameter options of the
 * farm's state. `parts` says which to load; the other is null. One action loads
 * both, because Next.js runs actions called from the browser one after another.
 */
export async function loadSoilTest(
  activityId: number,
  stateId: number | null,
  parts: { payload: boolean; options: boolean },
): Promise<{
  payload: ActionResult<SoilTestSmartAction> | null;
  options: ActionResult<SoilTestOptions> | null;
}> {
  const [payload, options] = await Promise.all([
    parts.payload
      ? run(
          activityId,
          () => accountCropTimelineAPI.soilTest(activityId),
          soilTestLoad,
        )
      : null,
    parts.options
      ? run(
          activityId,
          () => accountCropTimelineAPI.soilTestOptions(stateId),
          soilTestLoad,
        )
      : null,
  ]);
  return { payload, options };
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

export async function getSoilTestHistory(
  activityId: number,
  filter: SoilTestHistoryFilter,
  page: number,
): Promise<ActionResult<SoilHistoryPage<SoilTestHistoryItem>>> {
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

/**
 * Deletes a report completely. `expected_updated_at` is the history item's
 * `updated_at`; `filter` is the history list shown, whose page 1 comes back.
 * A 404 carries `errors.report: ["not_found"]`, so the dialog reloads the list.
 */
export async function deleteSoilTestReport(
  activityId: number,
  reportId: number,
  input: { expected_updated_at: string; filter: SoilTestHistoryFilter },
): Promise<ActionResult<SoilTestDeleteData>> {
  const deleteFailed = "smartActions.soilTest.deleteFailed";
  if (
    !validId(reportId) ||
    typeof input.expected_updated_at !== "string" ||
    input.expected_updated_at === "" ||
    input.expected_updated_at.length > 64 ||
    !["all", "farm", "crop"].includes(input.filter)
  )
    return rejected(deleteFailed);
  return run(
    activityId,
    async () => {
      try {
        return await accountCropTimelineAPI.deleteSoilTest(
          activityId,
          reportId,
          {
            expected_updated_at: input.expected_updated_at,
            filter: input.filter,
          },
        );
      } catch (error) {
        if (error instanceof ApiError && error.status === 404)
          throw new ApiError(error.message, 404, {
            ...error.errors,
            report: ["not_found"],
          });
        throw error;
      }
    },
    deleteFailed,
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

/**
 * Reads the values from a saved report's file. The report comes back with its
 * `extraction`: candidates to check, or why the reading failed. Nothing is saved.
 * When the reading shows a just-saved upload is not a clear soil test report,
 * the backend deletes it (422 with `data.deleted`): that state comes back as
 * `discarded`, so the timeline and the dialog can redraw.
 */
export async function readSoilTestReport(
  activityId: number,
  reportId: number,
): Promise<
  ActionResult<SoilTestReportDetail> & { discarded?: SoilTestDiscardData }
> {
  if (!validId(reportId)) return rejected(soilTestSave);
  let discarded: SoilTestDiscardData | undefined;
  const result = await run(
    activityId,
    async () => {
      try {
        return await accountCropTimelineAPI.readSoilTestReport(
          activityId,
          reportId,
        );
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status === 422 &&
          typeof error.data === "object" &&
          error.data !== null &&
          (error.data as { deleted?: unknown }).deleted === true
        )
          discarded = error.data as SoilTestDiscardData;
        throw error;
      }
    },
    soilTestSave,
  );
  return discarded ? { ...result, discarded } : result;
}
