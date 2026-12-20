import type {
  SoilAssessmentType,
  SoilConcurrency,
} from "@/types/soilAssessment";
import "server-only";
import { apiRequest } from "@/lib/api/request";
import type { ApiResponse, PaginatedResponse } from "@/types/api";
import type { FarmCropPhoto } from "@/types/account/farmCropPhoto";
import type { SoilReport } from "@/types/account/soilReport";
import type {
  FarmCropLabour,
  FarmCropLabourInput,
  LabourContact,
} from "@/types/account/farmCropLabour";
import type {
  ExpenseCategory,
  FarmCropExpense,
} from "@/types/account/farmCropExpense";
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
  SoilQuestionHistoryRow,
  SoilTestDeleteData,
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

const fieldLayout = (activityId: number) =>
  `/account/crop-activities/${activityId}/smart-actions/field-layout-spacing`;

/** Base path of Soil Assessment for a Crop Timeline activity or a whole farm (Farm Manager). */
const soil = (target: SoilAssessmentTarget) =>
  target.type === "farm"
    ? `/account/farms/${target.id}/soil-assessment`
    : `/account/crop-activities/${target.id}/smart-actions/soil-assessment`;
const soilDraft = (target: SoilAssessmentTarget, draftId: number) =>
  `${soil(target)}/drafts/${draftId}`;
const soilTest = (activityId: number) =>
  `/account/crop-activities/${activityId}/smart-actions/soil-test`;

export const accountCropTimelineAPI = {
  photoImage: (photoId: number) =>
    apiRequest(`/account/farm-crop-photos/${photoId}/image`, {
      audience: "web",
      responseType: "binary",
    }),
  deletePhoto: (photoId: number) =>
    apiRequest<ApiResponse<null>>(`/account/farm-crop-photos/${photoId}`, {
      audience: "web",
      method: "DELETE",
    }),
  createPhotos: (data: FormData) =>
    apiRequest<ApiResponse<FarmCropPhoto[]>>("/account/farm-crop-photos", {
      audience: "web",
      method: "POST",
      data,
    }),
  labourContacts: (keyword: string, page: number) =>
    apiRequest<PaginatedResponse<LabourContact>>("/account/labour-contacts", {
      audience: "web",
      params: { keyword, page, per_page: 15 },
    }),
  activityLabours: (cycleId: number, activityId: number, page: number) =>
    apiRequest<PaginatedResponse<FarmCropLabour>>(
      "/account/farm-crop-labours",
      {
        audience: "web",
        params: {
          farm_crop_cycle_id: cycleId,
          activity_id: activityId,
          page,
          per_page: 100,
        },
      },
    ),
  createLabour: (
    data: FarmCropLabourInput & {
      farm_crop_cycle_id: number;
      activity_id: number;
    },
  ) =>
    apiRequest<ApiResponse<FarmCropLabour>>("/account/farm-crop-labours", {
      audience: "web",
      method: "POST",
      data,
    }),
  deleteLabour: (labourId: number) =>
    apiRequest<ApiResponse<null>>(`/account/farm-crop-labours/${labourId}`, {
      audience: "web",
      method: "DELETE",
    }),
  get: (cycleId: number) =>
    apiRequest<ApiResponse<CropTimelineData>>(
      `/account/farm-crops/${cycleId}/timeline`,
      { audience: "web" },
    ),
  expenseCategories: () =>
    apiRequest<ApiResponse<ExpenseCategory[]>>("/account/expense-categories", {
      audience: "web",
    }),
  createExpense: (data: FormData) =>
    apiRequest<ApiResponse<FarmCropExpense>>("/account/farm-crop-expenses", {
      audience: "web",
      method: "POST",
      data,
    }),
  deleteExpense: (expenseId: number) =>
    apiRequest<ApiResponse<null>>(`/account/farm-crop-expenses/${expenseId}`, {
      audience: "web",
      method: "DELETE",
    }),
  generate: (cycleId: number) =>
    apiRequest<ApiResponse<CropTimelineData>>(
      `/account/farm-crops/${cycleId}/timeline/generate`,
      { audience: "web", method: "POST" },
    ),
  alertSeen: (cycleId: number) =>
    apiRequest<ApiResponse<{ alert: { show: boolean } }>>(
      `/account/farm-crops/${cycleId}/timeline/alert-seen`,
      { audience: "web", method: "POST" },
    ),
  status: (activityId: number, action: "complete" | "reopen") =>
    apiRequest<ApiResponse<ActivityMutationData>>(
      `/account/crop-activities/${activityId}/status`,
      { audience: "web", method: "PATCH", data: { action } },
    ),
  schedule: (activityId: number, data: RescheduleInput) =>
    apiRequest<ApiResponse<ActivityMutationData>>(
      `/account/crop-activities/${activityId}/schedule`,
      { audience: "web", method: "PATCH", data },
    ),
  addNote: (activityId: number, data: NoteInput) =>
    apiRequest<ApiResponse<ActivityMutationData>>(
      `/account/crop-activities/${activityId}/notes`,
      { audience: "web", method: "POST", data },
    ),
  cropDetails: (activityId: number) =>
    apiRequest<ApiResponse<CropDetailsSmartAction>>(
      `/account/crop-activities/${activityId}/smart-actions/crop-details`,
      { audience: "web" },
    ),
  /** The crop's Soil Report, built live; 404 when the activity has no soil smart action. */
  soilReport: (activityId: number) =>
    apiRequest<ApiResponse<SoilReport>>(
      `/account/crop-activities/${activityId}/soil-report`,
      { audience: "web" },
    ),
  sowingMethod: (activityId: number) =>
    apiRequest<ApiResponse<SowingMethodSmartAction>>(
      `/account/crop-activities/${activityId}/smart-actions/sowing-planting-method`,
      { audience: "web" },
    ),
  saveSowingMethod: (
    activityId: number,
    data: { sowing_method: string; revision: string },
  ) =>
    apiRequest<ApiResponse<SowingMethodSaveData>>(
      `/account/crop-activities/${activityId}/smart-actions/sowing-planting-method`,
      { audience: "web", method: "PUT", data },
    ),
  fieldLayout: (activityId: number) =>
    apiRequest<ApiResponse<FieldLayoutSmartAction>>(fieldLayout(activityId), {
      audience: "web",
    }),
  previewFieldLayout: (activityId: number, data: FieldLayoutInput) =>
    apiRequest<ApiResponse<FieldLayoutEstimate>>(
      `${fieldLayout(activityId)}/preview`,
      { audience: "web", method: "POST", data },
    ),
  saveFieldLayout: (activityId: number, data: FieldLayoutSaveInput) =>
    apiRequest<ApiResponse<FieldLayoutSaveData>>(fieldLayout(activityId), {
      audience: "web",
      method: "PUT",
      data,
    }),
  deleteNote: (noteId: number) =>
    apiRequest<ApiResponse<ActivityMutationData>>(
      `/account/crop-activity-notes/${noteId}`,
      { audience: "web", method: "DELETE" },
    ),
  soilAssessmentTypes: () =>
    apiRequest<ApiResponse<SoilAssessmentType[]>>(
      "/account/soil-assessment-types",
      { audience: "web" },
    ),
  soilAssessment: (target: SoilAssessmentTarget) =>
    apiRequest<ApiResponse<SoilAssessmentSmartAction>>(soil(target), {
      audience: "web",
    }),
  startSoilAssessmentDraft: (target: SoilAssessmentTarget) =>
    apiRequest<ApiResponse<SoilAssessmentDraft>>(`${soil(target)}/drafts`, {
      audience: "web",
      method: "POST",
    }),
  saveSoilAssessmentStep: (
    target: SoilAssessmentTarget,
    draftId: number,
    step: number,
    data: SoilAssessmentStepInput,
  ) =>
    apiRequest<ApiResponse<SoilAssessmentDraft>>(
      `${soilDraft(target, draftId)}/steps/${step}`,
      { audience: "web", method: "PUT", data },
    ),
  saveSoilAssessmentProgress: (
    target: SoilAssessmentTarget,
    draftId: number,
    data: SoilAssessmentProgressInput,
  ) =>
    apiRequest<ApiResponse<SoilAssessmentDraft>>(
      `${soilDraft(target, draftId)}/progress`,
      { audience: "web", method: "PATCH", data },
    ),
  uploadSoilAssessmentPhoto: (
    target: SoilAssessmentTarget,
    draftId: number,
    data: FormData,
  ) =>
    apiRequest<ApiResponse<SoilAssessmentDraft>>(
      `${soilDraft(target, draftId)}/photos`,
      { audience: "web", method: "POST", data },
    ),
  removeSoilAssessmentPhoto: (
    target: SoilAssessmentTarget,
    draftId: number,
    photoId: string,
  ) =>
    apiRequest<ApiResponse<SoilAssessmentDraft>>(
      `${soilDraft(target, draftId)}/photos/${photoId}`,
      { audience: "web", method: "DELETE" },
    ),
  finalizeSoilAssessment: (
    target: SoilAssessmentTarget,
    draftId: number,
    concurrency: SoilConcurrency,
  ) =>
    apiRequest<ApiResponse<SoilAssessmentFinalizeData | SoilAssessmentSaved>>(
      `${soilDraft(target, draftId)}/finalize`,
      { audience: "web", method: "POST", data: concurrency },
    ),
  discardSoilAssessmentDraft: (target: SoilAssessmentTarget, draftId: number) =>
    apiRequest<ApiResponse<SoilAssessmentSmartAction>>(
      soilDraft(target, draftId),
      { audience: "web", method: "DELETE" },
    ),
  soilAssessmentHistory: (
    target: SoilAssessmentTarget,
    params: { question?: SoilField; page: number },
  ) =>
    apiRequest<
      PaginatedResponse<SoilAssessmentRecord | SoilQuestionHistoryRow>
    >(`${soil(target)}/history`, { audience: "web", params }),
  soilAssessmentHistoryItem: (
    target: SoilAssessmentTarget,
    assessmentId: number,
  ) =>
    apiRequest<ApiResponse<SoilAssessmentRecord>>(
      `${soil(target)}/history/${assessmentId}`,
      { audience: "web" },
    ),
  soilTest: (activityId: number) =>
    apiRequest<ApiResponse<SoilTestSmartAction>>(soilTest(activityId), {
      audience: "web",
    }),
  /** The parameters with their units, bases and methods; without a state, the All India ones. */
  soilTestOptions: (stateId: number | null) =>
    apiRequest<ApiResponse<SoilTestOptions>>("/account/soil-test/options", {
      audience: "web",
      params: { state_id: stateId ?? undefined },
    }),
  /** A new report (multipart `files[]` and/or `results`); the key makes a repeat save once. */
  createSoilTest: (
    activityId: number,
    data: FormData,
    idempotencyKey: string,
  ) =>
    apiRequest<ApiResponse<SoilTestSaveData>>(
      `${soilTest(activityId)}/reports`,
      { audience: "web", method: "POST", data, idempotencyKey },
    ),
  soilTestHistory: (
    activityId: number,
    params: { filter: SoilTestHistoryFilter; page: number },
  ) =>
    apiRequest<PaginatedResponse<SoilTestHistoryItem>>(
      `${soilTest(activityId)}/history`,
      { audience: "web", params },
    ),
  /**
   * Deletes a report completely. A DELETE carries no body, so the version and
   * the history filter go in the query; page 1 of that filter comes back.
   */
  deleteSoilTest: (
    activityId: number,
    reportId: number,
    params: { expected_updated_at: string; filter: SoilTestHistoryFilter },
  ) =>
    apiRequest<ApiResponse<SoilTestDeleteData>>(
      `${soilTest(activityId)}/reports/${reportId}`,
      { audience: "web", method: "DELETE", params },
    ),
  soilTestReport: (activityId: number, reportId: number) =>
    apiRequest<ApiResponse<SoilTestReportDetail>>(
      `${soilTest(activityId)}/reports/${reportId}`,
      { audience: "web" },
    ),
  saveSoilTestResults: (
    activityId: number,
    reportId: number,
    data: SoilTestResultsInput,
  ) =>
    apiRequest<ApiResponse<SoilTestSaveData>>(
      `${soilTest(activityId)}/reports/${reportId}/results`,
      { audience: "web", method: "PATCH", data },
    ),
  addSoilTestFiles: (
    activityId: number,
    reportId: number,
    data: FormData,
    idempotencyKey: string,
  ) =>
    apiRequest<ApiResponse<SoilTestSaveData>>(
      `${soilTest(activityId)}/reports/${reportId}/files`,
      { audience: "web", method: "POST", data, idempotencyKey },
    ),
  /** Reads the report's file (Tesseract, up to 90 s on the backend) and returns the report. */
  readSoilTestReport: (activityId: number, reportId: number) =>
    apiRequest<ApiResponse<SoilTestReportDetail>>(
      `${soilTest(activityId)}/reports/${reportId}/extraction`,
      { audience: "web", method: "POST", timeoutMs: 100_000 },
    ),
  /** A private report file, streamed for the authenticated file route. */
  soilTestFile: (activityId: number, reportId: number, fileId: string) =>
    apiRequest(`${soilTest(activityId)}/reports/${reportId}/files/${fileId}`, {
      audience: "web",
      responseType: "binary",
    }),
  /** A private expense attachment, streamed for the authenticated attachment route. */
  expenseAttachment: (expenseId: number, attachmentId: number) =>
    apiRequest(
      `/account/farm-crop-expenses/${expenseId}/attachments/${attachmentId}`,
      { audience: "web", responseType: "binary" },
    ),
  /** A private photo, streamed for the authenticated photo route. */
  soilAssessmentPhoto: (
    target: SoilAssessmentTarget,
    source: "drafts" | "history",
    recordId: number,
    photoId: string,
  ) =>
    apiRequest(`${soil(target)}/${source}/${recordId}/photos/${photoId}`, {
      audience: "web",
      responseType: "binary",
    }),
};
