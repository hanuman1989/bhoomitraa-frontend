"use client";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertIcon,
  ArrowRightIcon,
  CalenderIcon,
  ChevronDownIcon,
  InfoIcon,
  RefreshIcon,
  UploadIcon,
} from "@/icons";
import type {
  SoilReportContentText,
  SoilReportText,
  SoilReportTreatment,
  SoilReportTreatmentEntry,
  SoilReportTreatmentReference,
} from "@/types/account/cropTimeline";
import { CropImage, cropButton } from "../../../crops/_components/CropUi";
import { ReportChip } from "./SoilReportChips";
import { useReportText } from "./soilReportText";

function Name({ name }: { name: SoilReportTreatment["name"] }) {
  const text = useReportText();
  return (
    <div className="min-w-0">
      <h6 className="font-bold text-gray-950 dark:text-white">
        {text.main(name)}
      </h6>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {text.other(name)}
      </p>
    </div>
  );
}

function TimingChip({ treatment }: { treatment: SoilReportTreatment }) {
  const text = useReportText();
  return (
    <ReportChip tone="success">
      <CalenderIcon aria-hidden="true" className="size-3.5" />
      {[
        text.main(treatment.timing_label),
        text.main(treatment.timing_date_label),
      ]
        .filter(Boolean)
        .join(" · ")}
    </ReportChip>
  );
}

/** Timing, type and, when asked for, the expert chip. */
function TreatmentChips({ treatment }: { treatment: SoilReportTreatment }) {
  const text = useReportText();
  return (
    <>
      <TimingChip treatment={treatment} />
      <ReportChip>{text.main(treatment.type_label)}</ReportChip>
      {treatment.requires_expert_review && treatment.expert_review_label && (
        <ReportChip tone="warning">
          {text.main(treatment.expert_review_label)}
        </ReportChip>
      )}
    </>
  );
}

/** The problems a treatment helps, when it helps more than one. */
function ForProblems({ treatment }: { treatment: SoilReportTreatment }) {
  const text = useReportText();
  if (treatment.helps_problem_ids.length < 2) return null;
  return (
    <p className="text-theme-xs text-gray-600 dark:text-gray-300">
      {text.main(treatment.for_problems_label)}
    </p>
  );
}

/** One titled block of the details; nothing when the admin left it empty. */
function Detail({
  title,
  value,
  danger = false,
}: {
  title: string;
  value: SoilReportContentText | undefined;
  danger?: boolean;
}) {
  const text = useReportText();
  const body = text.main(value);
  if (!body) return null;
  return (
    <div>
      <p
        className={`text-sm font-bold ${danger ? "text-error-700 dark:text-error-300" : "text-gray-950 dark:text-white"}`}
      >
        {title}
      </p>
      <p className="mt-0.5 text-sm whitespace-pre-line text-gray-700 dark:text-gray-200">
        {body}
      </p>
    </div>
  );
}

/** Whether a treatment has anything to show behind its details toggle. */
function useHasDetails(treatment: SoilReportTreatment, withImages: boolean) {
  const text = useReportText();
  const { content } = treatment;
  return (
    [
      content.description,
      content.benefits,
      content.application_guidance,
      content.precautions,
      content.expected_improvement,
    ].some((value) => text.main(value)) ||
    treatment.fertilizer_options.length > 0 ||
    (withImages && treatment.image_urls.length > 0)
  );
}

/** The toggle that shows or hides a treatment's details. */
function DetailsToggle({
  open,
  controls,
  label,
  onToggle,
}: {
  open: boolean;
  controls: string;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className="text-success-700 hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-300 dark:hover:bg-success-950 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-start text-sm font-semibold focus-visible:outline-2"
    >
      {label}
      <ChevronDownIcon
        aria-hidden="true"
        className={`size-4 shrink-0 transition ${open ? "rotate-180" : ""}`}
      />
    </button>
  );
}

/**
 * What the details toggle shows: description, benefits, how to apply,
 * precautions, expected improvement, the photos (`withImages`) and the
 * product options under `productsTitle`. Never a quantity.
 */
function TreatmentDetails({
  id,
  treatment,
  productsTitle,
  withImages = false,
}: {
  id: string;
  treatment: SoilReportTreatment;
  productsTitle: string;
  withImages?: boolean;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const { content } = treatment;
  return (
    <div
      id={id}
      className="space-y-3 border-t border-gray-200 pt-3 dark:border-gray-700"
    >
      {text.main(content.description) && (
        <p className="text-sm whitespace-pre-line text-gray-700 dark:text-gray-200">
          {text.main(content.description)}
        </p>
      )}
      <Detail title={t("benefits")} value={content.benefits} />
      <Detail title={t("howToApply")} value={content.application_guidance} />
      <Detail title={t("precautions")} value={content.precautions} danger />
      <Detail
        title={t("expectedImprovement")}
        value={content.expected_improvement}
      />
      {withImages && treatment.image_urls.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {treatment.image_urls.map((src) => (
            <li key={src}>
              <CropImage
                src={src}
                name={text.main(treatment.name)}
                className="aspect-video w-36"
              />
            </li>
          ))}
        </ul>
      )}
      {treatment.fertilizer_options.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-bold text-gray-950 dark:text-white">
            {productsTitle}
          </p>
          <ul className="flex flex-wrap gap-2">
            {treatment.fertilizer_options.map((product) => (
              <li
                key={product.id}
                className="flex items-center gap-2 rounded-xl border border-gray-200 py-1 ps-1 pe-3 dark:border-gray-700"
              >
                <CropImage
                  src={product.image_url}
                  name={text.main(product.name)}
                  className="size-9"
                />
                <span className="text-sm font-semibold text-gray-900 dark:text-white">
                  {text.main(product.name)}
                </span>
              </li>
            ))}
          </ul>
          {treatment.products_note && (
            <p className="text-theme-xs text-gray-600 dark:text-gray-300">
              {text.main(treatment.products_note)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Opens the Soil Test smart action. */
export function UploadSoilTest({ onClick }: { onClick: () => void }) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${cropButton} min-h-11`}
    >
      <UploadIcon aria-hidden="true" className="size-4" />
      {t("uploadSoilTest")}
    </button>
  );
}

/** "Do not use this without a soil test…": always shown, icon and text. */
function SoilTestWarning({ warning }: { warning: SoilReportText | null }) {
  const text = useReportText();
  if (!warning) return null;
  return (
    <div className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 flex items-start gap-2 rounded-xl border p-3">
      <AlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <p className="text-sm font-semibold">{text.main(warning)}</p>
    </div>
  );
}

/**
 * Needs a soil test first: everything about the treatment, under a warning
 * not to use it without one. The details stay closed until asked for. A
 * report built before v2 kept only the short description: it offers Update
 * report instead of the details.
 */
function InformationCard({
  treatment,
  onUploadSoilTest,
  onUpdateReport,
}: {
  treatment: SoilReportTreatment;
  onUploadSoilTest?: () => void;
  onUpdateReport?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const detailsId = useId();
  const [open, setOpen] = useState(false);
  const hasDetails = useHasDetails(treatment, true);
  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
      <SoilTestWarning warning={treatment.warning} />
      <Name name={treatment.name} />
      <div className="flex flex-wrap gap-1.5">
        <ReportChip tone="warning">
          <InfoIcon aria-hidden="true" className="size-3.5" />
          {text.main(treatment.advisory_label)}
        </ReportChip>
        <TreatmentChips treatment={treatment} />
      </div>
      <ForProblems treatment={treatment} />
      <p className="text-sm text-gray-700 dark:text-gray-200">
        {text.main(treatment.content.short_description)}
      </p>
      {treatment.details_unavailable ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t("detailsInUpdatedReport")}
          </p>
          {onUpdateReport && (
            <button
              type="button"
              onClick={onUpdateReport}
              className="text-success-700 hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-300 dark:hover:bg-success-950 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold underline focus-visible:outline-2"
            >
              <RefreshIcon aria-hidden="true" className="size-4" />
              {t("updateReport")}
            </button>
          )}
        </div>
      ) : (
        <>
          {hasDetails && (
            <DetailsToggle
              open={open}
              controls={detailsId}
              label={
                open
                  ? t("hideDetails")
                  : text.main(treatment.details_title) || t("showDetails")
              }
              onToggle={() => setOpen((shown) => !shown)}
            />
          )}
          {open && (
            <TreatmentDetails
              id={detailsId}
              treatment={treatment}
              productsTitle={
                text.main(treatment.fertilizer_title) || t("productOptions")
              }
              withImages
            />
          )}
          {onUploadSoilTest && <UploadSoilTest onClick={onUploadSoilTest} />}
        </>
      )}
    </div>
  );
}

/** A treatment described in full, with its details behind a toggle. */
function FullCard({ treatment }: { treatment: SoilReportTreatment }) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const detailsId = useId();
  const [open, setOpen] = useState(false);
  const photos = treatment.image_urls.length;
  const hasImage = photos > 0 || treatment.missing_images_count > 0;
  const hasDetails = useHasDetails(treatment, false);
  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        {hasImage && (
          <figure className="shrink-0 sm:w-28">
            <CropImage
              src={treatment.image_urls[0]}
              name={text.main(treatment.name)}
              className="aspect-video w-full sm:aspect-square"
            />
            {photos > 1 && (
              <figcaption className="text-theme-xs mt-1 text-center text-gray-500 dark:text-gray-400">
                {t("photos", { count: photos })}
              </figcaption>
            )}
          </figure>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <Name name={treatment.name} />
          <div className="flex flex-wrap gap-1.5">
            <TreatmentChips treatment={treatment} />
          </div>
          <ForProblems treatment={treatment} />
          <p className="text-sm text-gray-700 dark:text-gray-200">
            {text.main(treatment.content.short_description)}
          </p>
        </div>
      </div>
      {hasDetails && (
        <DetailsToggle
          open={open}
          controls={detailsId}
          label={t(open ? "hideDetails" : "showDetails")}
          onToggle={() => setOpen((shown) => !shown)}
        />
      )}
      {open && (
        <TreatmentDetails
          id={detailsId}
          treatment={treatment}
          productsTitle={t("productOptions")}
        />
      )}
    </div>
  );
}

/** Described under another problem: one row that moves there. */
function ReferenceRow({
  reference,
  onShowProblem,
}: {
  reference: SoilReportTreatmentReference;
  onShowProblem: (index: number) => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  return (
    <button
      type="button"
      onClick={() => onShowProblem(reference.owner_index)}
      className="focus-visible:outline-success-600 flex min-h-12 w-full items-center gap-3 rounded-2xl border border-gray-200 px-3 py-2 text-start transition hover:bg-gray-50 focus-visible:outline-2 dark:border-gray-700 dark:hover:bg-gray-800"
    >
      <span className="min-w-0 flex-1 text-sm text-gray-800 dark:text-gray-100">
        {t("referenceRow", {
          name: text.main(reference.name),
          problem: text.main(reference.owner_name),
        })}
      </span>
      <ReportChip tone="success">
        {text.main(reference.timing_label)}
      </ReportChip>
      <ArrowRightIcon
        aria-hidden="true"
        className="size-4 shrink-0 text-gray-400 rtl:rotate-180"
      />
    </button>
  );
}

/**
 * One treatment under a problem, by its `advisory`: the full card
 * (recommended), the information-only card (needs a soil test first) or,
 * when another problem already describes it, a reference row.
 */
export default function SoilReportTreatmentCard({
  entry,
  onShowProblem,
  onUploadSoilTest,
  onUpdateReport,
}: {
  entry: SoilReportTreatmentEntry;
  onShowProblem: (index: number) => void;
  /** Opens the Soil Test smart action; the button is hidden without it. */
  onUploadSoilTest?: () => void;
  /** Update report, offered by a card from an older report version. */
  onUpdateReport?: () => void;
}) {
  if (entry.reference)
    return <ReferenceRow reference={entry} onShowProblem={onShowProblem} />;
  if (entry.advisory === "information_only")
    return (
      <InformationCard
        treatment={entry}
        onUploadSoilTest={onUploadSoilTest}
        onUpdateReport={onUpdateReport}
      />
    );
  return <FullCard treatment={entry} />;
}
