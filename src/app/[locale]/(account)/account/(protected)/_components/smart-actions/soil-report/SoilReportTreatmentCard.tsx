"use client";
import { useTranslations } from "next-intl";
import {
  AlertIcon,
  ArrowRightIcon,
  CalenderIcon,
  InfoIcon,
  RefreshIcon,
  UploadIcon,
} from "@/icons";
import type {
  SoilReportProduct,
  SoilReportText,
  SoilReportTreatment,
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

export function TimingChip({ treatment }: { treatment: SoilReportTreatment }) {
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

/** "Do not use this without a soil test…": always shown, icon and text. */
export function SoilTestWarning({
  warning,
}: {
  warning: SoilReportText | null;
}) {
  const text = useReportText();
  if (!warning) return null;
  return (
    <div className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 flex items-start gap-2 rounded-xl border p-3">
      <AlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <p className="text-sm font-semibold">{text.main(warning)}</p>
    </div>
  );
}

/** "Do this only after a soil test confirms it.": never a task to do now. */
export function ConditionalLine({
  treatment,
}: {
  treatment: SoilReportTreatment;
}) {
  const text = useReportText();
  if (!treatment.conditional || !treatment.conditional_label) return null;
  return (
    <p className="text-warning-800 dark:text-warning-200 flex items-start gap-2 text-sm font-bold">
      <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {text.main(treatment.conditional_label)}
    </p>
  );
}

/** The products a treatment can use, by name only; quantities belong to the fertilizer section. */
export function ProductNames({
  title,
  products,
}: {
  title: string;
  products: SoilReportProduct[];
}) {
  const text = useReportText();
  if (products.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-gray-950 dark:text-white">{title}</p>
      <ul className="flex flex-wrap gap-2">
        {products.map((product) => (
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
      className={`${cropButton} min-h-12`}
    >
      <UploadIcon aria-hidden="true" className="size-4" />
      {t("uploadSoilTest")}
    </button>
  );
}

/**
 * A treatment described in full: its name, timing, the short description and
 * the product names, with How to do it for the steps. Information only
 * (needs a soil test first) adds its warning and prerequisite; a card kept
 * from a report built before v2 has only the short description and offers
 * Update report instead.
 */
function Card({
  treatment,
  onHowTo,
  onOpenSoilTest,
  onUpdateReport,
}: {
  treatment: SoilReportTreatment;
  onHowTo: (treatmentId: number) => void;
  onOpenSoilTest?: () => void;
  onUpdateReport?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const informationOnly = treatment.advisory === "information_only";
  const photos = treatment.image_urls.length;
  const hasImage =
    !informationOnly && (photos > 0 || treatment.missing_images_count > 0);
  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
      {informationOnly && <SoilTestWarning warning={treatment.warning} />}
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
            {informationOnly && (
              <ReportChip tone="warning">
                <InfoIcon aria-hidden="true" className="size-3.5" />
                {text.main(treatment.advisory_label)}
              </ReportChip>
            )}
            <TreatmentChips treatment={treatment} />
          </div>
          <ConditionalLine treatment={treatment} />
          <ForProblems treatment={treatment} />
          <p className="text-sm text-gray-700 dark:text-gray-200">
            {text.main(treatment.content.short_description)}
          </p>
          <ProductNames
            title={text.main(treatment.fertilizer_title) || t("anyOneOfThese")}
            products={treatment.fertilizer_options}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {treatment.details_unavailable ? (
          <>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {t("detailsInUpdatedReport")}
            </p>
            {onUpdateReport && (
              <button
                type="button"
                onClick={onUpdateReport}
                className={`${cropButton} min-h-12`}
              >
                <RefreshIcon aria-hidden="true" className="size-4" />
                {t("updateReport")}
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => onHowTo(treatment.treatment_id)}
            className={`${cropButton} min-h-12`}
          >
            {t("howToDo")}
          </button>
        )}
        {informationOnly && onOpenSoilTest && (
          <UploadSoilTest onClick={onOpenSoilTest} />
        )}
      </div>
    </div>
  );
}

/** Described under another problem: one row that moves there. */
function ReferenceRow({
  treatment,
  owner,
  onShowProblem,
}: {
  treatment: SoilReportTreatment;
  owner: SoilReportText;
  onShowProblem: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  return (
    <button
      type="button"
      onClick={onShowProblem}
      className="focus-visible:outline-success-600 flex min-h-12 w-full items-center gap-3 rounded-2xl border border-gray-200 px-3 py-2 text-start transition hover:bg-gray-50 focus-visible:outline-2 dark:border-gray-700 dark:hover:bg-gray-800"
    >
      <span className="min-w-0 flex-1 text-sm text-gray-800 dark:text-gray-100">
        {t("referenceRow", {
          name: text.main(treatment.name),
          problem: text.main(owner),
        })}
      </span>
      <ReportChip tone="success">
        {text.main(treatment.timing_label)}
      </ReportChip>
      <ArrowRightIcon
        aria-hidden="true"
        className="size-4 shrink-0 text-gray-400 rtl:rotate-180"
      />
    </button>
  );
}

/**
 * One treatment under a problem: the card, or, when another problem
 * describes it (`describedUnder`), a reference row (never a second card).
 */
export default function SoilReportTreatmentCard({
  treatment,
  describedUnder,
  onShowProblem,
  onHowTo,
  onOpenSoilTest,
  onUpdateReport,
}: {
  treatment: SoilReportTreatment;
  /** The name of the problem whose card describes it, when that is another one. */
  describedUnder?: SoilReportText;
  /** Moves to the problem that describes it. */
  onShowProblem: () => void;
  onHowTo: (treatmentId: number) => void;
  /** Opens the Soil Test smart action; the button is hidden without it. */
  onOpenSoilTest?: () => void;
  /** Update report, offered by a card from an older report version. */
  onUpdateReport?: () => void;
}) {
  if (describedUnder)
    return (
      <ReferenceRow
        treatment={treatment}
        owner={describedUnder}
        onShowProblem={onShowProblem}
      />
    );
  return (
    <Card
      treatment={treatment}
      onHowTo={onHowTo}
      onOpenSoilTest={onOpenSoilTest}
      onUpdateReport={onUpdateReport}
    />
  );
}
