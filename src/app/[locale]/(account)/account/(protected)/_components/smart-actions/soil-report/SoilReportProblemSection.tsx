"use client";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@/icons";
import type {
  SoilReportContentText,
  SoilReportFinding,
} from "@/types/account/cropTimeline";
import { CropNotice } from "../../../crops/_components/CropUi";
import SoilAssessmentImage from "../soil-assessment/SoilAssessmentImage";
import { EvidenceChip, PriorityChip } from "./SoilReportChips";
import SoilReportTreatmentCard from "./SoilReportTreatmentCard";
import { useReportText } from "./soilReportText";

/** A titled fact about the problem; nothing when the admin left it empty. */
function Fact({
  title,
  value,
}: {
  title: string;
  value: SoilReportContentText;
}) {
  const text = useReportText();
  const body = text.main(value);
  if (!body) return null;
  return (
    <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
      <dt className="text-sm font-bold text-gray-950 dark:text-white">
        {title}
      </dt>
      <dd className="mt-0.5 text-sm whitespace-pre-line text-gray-700 dark:text-gray-200">
        {body}
      </dd>
    </div>
  );
}

/**
 * One finding, collapsible: why it is shown (the farmer's own answers), what
 * it is, and its treatments in the API's groups and order.
 */
export default function SoilReportProblemSection({
  finding,
  headingId,
  open,
  onToggle,
  onShowProblem,
  onUploadSoilTest,
  onUpdateReport,
}: {
  finding: SoilReportFinding;
  /** The toggle's id: the overview and reference rows focus it. */
  headingId: string;
  open: boolean;
  onToggle: () => void;
  onShowProblem: (index: number) => void;
  onUploadSoilTest?: () => void;
  onUpdateReport?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const panelId = `${headingId}-panel`;
  const { content } = finding;
  return (
    <section className="scroll-mt-4 rounded-2xl border border-gray-200 dark:border-gray-700">
      <h3>
        <button
          id={headingId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="focus-visible:outline-success-600 flex min-h-14 w-full items-center gap-3 rounded-2xl p-3 text-start focus-visible:outline-2"
        >
          <SoilAssessmentImage
            imageKey="soil_problem"
            imageUrl={finding.image_url}
            className="size-12"
          />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold text-gray-950 dark:text-white">
              {text.main(finding.name)}
            </span>
            <span className="block text-sm text-gray-500 dark:text-gray-400">
              {text.other(finding.name)}
            </span>
            <span className="mt-1 flex flex-wrap gap-1.5">
              <PriorityChip finding={finding} />
              <EvidenceChip finding={finding} />
            </span>
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className={`size-5 shrink-0 transition ${open ? "rotate-180" : ""}`}
          />
        </button>
      </h3>
      {open && (
        <div
          id={panelId}
          className="space-y-4 border-t border-gray-200 p-3 dark:border-gray-700"
        >
          {text.main(content.short_description) && (
            <p className="text-gray-800 dark:text-gray-100">
              {text.main(content.short_description)}
            </p>
          )}
          {finding.supporting_options.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-bold text-gray-950 dark:text-white">
                {t("whyTitle")}
              </p>
              <ul className="flex flex-wrap gap-2">
                {finding.supporting_options.map((option) => (
                  <li
                    key={option.id}
                    className="flex items-center gap-2 rounded-xl border border-gray-200 py-1 ps-1 pe-3 dark:border-gray-700"
                  >
                    <SoilAssessmentImage
                      imageKey={option.category}
                      imageUrl={option.image_url}
                      className="size-8"
                      sizes="32px"
                    />
                    <span className="text-sm">
                      <span className="text-gray-500 dark:text-gray-400">
                        {text.main(option.category_label)}:
                      </span>{" "}
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {text.main(option.name)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <dl className="grid gap-3 sm:grid-cols-2">
            <Fact title={t("causes")} value={content.possible_causes} />
            <Fact title={t("cropImpact")} value={content.crop_impact} />
            <Fact title={t("signs")} value={content.identification_signs} />
            <Fact title={t("confirm")} value={content.confirmation_guidance} />
          </dl>
          <div className="space-y-3">
            <h4 className="font-bold text-gray-950 dark:text-white">
              {t("treatmentsFor", { problem: text.main(finding.name) })}
            </h4>
            {finding.treatment_groups.length === 0 &&
              finding.no_treatments_notice && (
                <CropNotice>
                  {text.main(finding.no_treatments_notice)}
                </CropNotice>
              )}
            {finding.treatment_groups.map((group) => (
              <div key={group.recommendation_type} className="space-y-2">
                <div>
                  <h5 className="text-sm font-bold text-gray-950 dark:text-white">
                    {text.main(group.label)}
                  </h5>
                  <p className="text-theme-xs text-gray-500 dark:text-gray-400">
                    {text.main(group.help)}
                  </p>
                </div>
                <ul className="space-y-2">
                  {group.items.map((entry) => (
                    <li key={entry.treatment_id}>
                      <SoilReportTreatmentCard
                        entry={entry}
                        onShowProblem={onShowProblem}
                        onUploadSoilTest={onUploadSoilTest}
                        onUpdateReport={onUpdateReport}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
