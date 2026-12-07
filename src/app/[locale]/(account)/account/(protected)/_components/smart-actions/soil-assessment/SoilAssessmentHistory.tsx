"use client";
import {
  startTransition,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { getSoilAssessmentHistory } from "@/actions/account/farm-crop-timeline";
import { CalenderIcon, ChevronDownIcon } from "@/icons";
import type {
  SoilAnswer,
  SoilAssessmentRecord,
  SoilAssessmentTarget,
  SoilField,
  SoilQuestion,
  SoilQuestionHistoryRow,
} from "@/types/account/cropTimeline";
import TimelineDialogShell from "../../../crop-timeline/_components/TimelineDialogShell";
import { CropNotice, cropButton } from "../../../crops/_components/CropUi";
import { SummaryCountChip } from "../soil-report/SoilReportChips";
import SoilReportSummaryCard from "../soil-report/SoilReportSummaryCard";
import SoilAssessmentImage from "./SoilAssessmentImage";
import { soilPhotoUrl } from "./soilAssessmentImages";
import { firstCode } from "./soilAssessmentWizard";

/** Questions whose old answers describe the field on their own date only. */
const datedFields: SoilField[] = ["soil_moisture", "soil_problems"];

type Row = SoilQuestionHistoryRow | SoilAssessmentRecord;

function AnswerText({ answer }: { answer: SoilAnswer }) {
  return (
    <span className="min-w-0">
      <span className="block font-semibold text-gray-950 dark:text-white">
        {answer.label}
      </span>
      <span className="block text-sm text-gray-600 dark:text-gray-300">
        {answer.other_label}
      </span>
    </span>
  );
}

function Source({ row, latest }: { row: Row; latest: boolean }) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilAssessment");
  return (
    <span className="flex min-w-0 flex-1 items-start gap-2">
      <CalenderIcon
        aria-hidden="true"
        className="text-success-700 dark:text-success-300 mt-0.5 size-5 shrink-0"
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 font-semibold text-gray-950 dark:text-white">
          {row.assessed_on_label}
          {latest && (
            <span className="bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-200 rounded-full px-2 py-0.5 text-xs">
              {t("latest")}
            </span>
          )}
        </span>
        <span className="block text-sm text-gray-600 dark:text-gray-300">
          {row.source_label} · {row.area_label}
        </span>
        {!row.is_applicable && (
          <span className="text-warning-700 dark:text-warning-300 block text-xs">
            {row.applicability_label}
          </span>
        )}
      </span>
    </span>
  );
}

/**
 * Read-only history in a panel over the wizard, loaded when opened. With a
 * field it lists that question's past answers, and the assessment offered for
 * reuse is marked "Latest". With `null` it lists full assessments that open
 * one at a time, the newest marked "Latest", each with its soil report count
 * and View report (or Create report).
 */
export default function SoilAssessmentHistory({
  target,
  field,
  questions,
  referenceId,
  refreshKey,
  onOpenReport,
  onClose,
  children,
}: {
  target: SoilAssessmentTarget;
  field: SoilField | null;
  questions: SoilQuestion[];
  referenceId: number | null;
  /** Changes when a report was created; the rows shown are loaded again. */
  refreshKey?: number;
  /** View report, or Create report (`create`), of one assessment. */
  onOpenReport?: (assessmentId: number, create: boolean) => void;
  onClose: () => void;
  /** A screen opened over this one, e.g. a soil report. */
  children?: ReactNode;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions");
  const tt = useTranslations("farmerCropTimeline");
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);
  // The refreshKey the rows on screen were loaded with.
  const loadedKey = useRef(refreshKey);
  const failed = t("soilAssessment.historyFailed");
  const { type, id } = target;

  // Loads `page` (Load more raises it; Retry loads it again) and appends it.
  // A new refreshKey loads every page shown so far again, in place.
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      setLoading(true);
      setError("");
      try {
        const pages =
          loadedKey.current === refreshKey
            ? [page]
            : Array.from({ length: page }, (_, index) => index + 1);
        const results = await Promise.all(
          pages.map((number) =>
            getSoilAssessmentHistory({ type, id }, field, number),
          ),
        );
        if (!active) return;
        const failure = results.find(
          (result) => !result.success || !result.data,
        );
        if (failure) {
          setError(failure.message || failed);
          return;
        }
        const items = results.flatMap((result) => result.data?.items ?? []);
        setRows((current) => (pages[0] === 1 ? items : [...current, ...items]));
        setLastPage(results[results.length - 1].data?.last_page ?? page);
        loadedKey.current = refreshKey;
      } catch {
        if (active) setError(failed);
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [type, id, field, page, attempt, failed, refreshKey]);

  const question = questions.find((item) => item.field === field);
  const openId = expanded ?? rows[0]?.id ?? null;
  return (
    <TimelineDialogShell
      title={
        question
          ? t("soilAssessment.historyTitle", { question: question.title })
          : t("soilAssessment.allHistoryTitle")
      }
      subtitle={question?.other_title}
      size="lg"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className={`${cropButton} min-h-11 w-full sm:w-auto`}
        >
          {t("soilAssessment.closeHistory")}
        </button>
      }
    >
      <div className="space-y-3">
        {rows.length === 0 && !loading && !error && (
          <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
            {t("soilAssessment.historyEmpty")}
          </p>
        )}
        <ul className="space-y-2">
          {rows.map((row, index) =>
            "answer" in row ? (
              <li
                key={row.id}
                className={`flex flex-col gap-2 rounded-2xl border p-3 sm:flex-row sm:items-center ${row.id === referenceId ? "border-success-300 bg-success-25 dark:border-success-800 dark:bg-success-950" : "border-gray-200 dark:border-gray-700"}`}
              >
                <Source row={row} latest={row.id === referenceId} />
                <span className="flex items-center gap-3 sm:w-1/2">
                  {firstCode(row.answer.value) && (
                    <SoilAssessmentImage
                      imageKey={`${row.question}_${firstCode(row.answer.value)}`}
                      imageUrl={
                        row.answer.options?.find(
                          (option) =>
                            option.slug === firstCode(row.answer.value),
                        )?.image_url
                      }
                      className="size-10"
                    />
                  )}
                  <AnswerText answer={row.answer} />
                </span>
              </li>
            ) : (
              <li
                key={row.id}
                className="rounded-2xl border border-gray-200 dark:border-gray-700"
              >
                <button
                  type="button"
                  aria-expanded={openId === row.id}
                  onClick={() => setExpanded(openId === row.id ? -1 : row.id)}
                  className="focus-visible:outline-success-600 flex min-h-12 w-full items-center gap-3 rounded-2xl p-3 text-start focus-visible:outline-2"
                >
                  <Source
                    row={row}
                    latest={
                      field === null ? index === 0 : row.id === referenceId
                    }
                  />
                  {row.report && <SummaryCountChip summary={row.report} />}
                  <ChevronDownIcon
                    aria-hidden="true"
                    className={`size-5 shrink-0 transition ${openId === row.id ? "rotate-180" : ""}`}
                  />
                </button>
                {openId === row.id && (
                  <div className="space-y-3 border-t border-gray-200 p-3 dark:border-gray-700">
                    <dl className="divide-y divide-gray-100 dark:divide-gray-800">
                      {questions.map((question) => (
                        <div
                          key={question.field}
                          className="grid gap-1 py-2 sm:grid-cols-2 sm:gap-4"
                        >
                          <dt className="text-sm text-gray-600 dark:text-gray-300">
                            {question.title}
                            <span className="block text-xs">
                              {question.other_title}
                            </span>
                          </dt>
                          <dd>
                            <AnswerText answer={row.answers[question.field]} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {row.notes && (
                      <p className="text-sm whitespace-pre-line text-gray-700 dark:text-gray-200">
                        {row.notes}
                      </p>
                    )}
                    {row.photos.length > 0 && (
                      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {row.photos.map((photo) => (
                          <li key={photo.id}>
                            <Image
                              src={soilPhotoUrl(
                                target,
                                "history",
                                row.id,
                                photo.id,
                              )}
                              alt={t("soilAssessment.photoAlt")}
                              width={160}
                              height={160}
                              unoptimized
                              className="aspect-square w-full rounded-xl object-cover"
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                {row.report && (
                  <SoilReportSummaryCard
                    variant="history"
                    summary={row.report}
                    onView={onOpenReport && (() => onOpenReport(row.id, false))}
                    onCreate={
                      onOpenReport && (() => onOpenReport(row.id, true))
                    }
                  />
                )}
              </li>
            ),
          )}
        </ul>
        {loading && (
          <p
            role="status"
            className="py-3 text-center text-sm text-gray-500 dark:text-gray-400"
          >
            {t("loading")}
          </p>
        )}
        {error && (
          <CropNotice error>
            {error}{" "}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => setAttempt((count) => count + 1)}
            >
              {tt("retry")}
            </button>
          </CropNotice>
        )}
        {page < lastPage && !loading && !error && (
          <button
            type="button"
            onClick={() => setPage(page + 1)}
            className="text-success-700 dark:text-success-300 min-h-11 w-full rounded-xl text-sm font-semibold underline"
          >
            {t("soilAssessment.loadMore")}
          </button>
        )}
        {(field === null || datedFields.includes(field)) && rows.length > 0 && (
          <p className="bg-warning-50 text-warning-800 dark:bg-warning-950 dark:text-warning-200 rounded-xl p-3 text-sm">
            {t("soilAssessment.historyFootnote")}
          </p>
        )}
      </div>
      {children}
    </TimelineDialogShell>
  );
}
