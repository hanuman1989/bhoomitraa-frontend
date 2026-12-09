"use client";
import { useTranslations } from "next-intl";
import { ChevronDownIcon, FlaskConicalIcon } from "@/icons";
import type {
  SoilReportContentText,
  SoilReportFinding,
  SoilReportLabValue,
} from "@/types/account/cropTimeline";
import { CropNotice } from "../../../crops/_components/CropUi";
import SoilAssessmentImage from "../soil-assessment/SoilAssessmentImage";
import { EvidenceChip, LightDot, PriorityChip } from "./SoilReportChips";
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

/** "Nitrogen: Low" for each soil-test value that supports or disagrees with the problem. */
function LabValues({ values }: { values: SoilReportLabValue[] }) {
  const text = useReportText();
  return (
    <ul className="flex flex-wrap gap-2">
      {values.map((value) => (
        <li
          key={value.parameter_code}
          className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-1.5 text-sm dark:border-gray-700"
        >
          <FlaskConicalIcon
            aria-hidden="true"
            className="text-success-700 dark:text-success-300 size-4 shrink-0"
          />
          <span className="text-gray-600 dark:text-gray-300">
            {text.main(value.label)}:
          </span>
          <span className="font-semibold text-gray-950 dark:text-white">
            {text.main(value.status_label)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * One problem, collapsible: its light, name, priority and evidence; open, the
 * short explanation, what the soil test says (the API's note), why it is
 * shown and the facts about it. Its treatments are listed in their own
 * section; a problem without any shows the API's note here.
 */
export default function SoilReportProblemSection({
  finding,
  headingId,
  open,
  onToggle,
}: {
  finding: Omit<SoilReportFinding, "treatment_groups">;
  headingId: string;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const panelId = `${headingId}-panel`;
  const { content } = finding;
  const labValues = [...finding.supporting_lab, ...finding.contradicting_lab];
  return (
    <section className="scroll-mt-4 rounded-2xl border border-gray-200 dark:border-gray-700">
      <h4>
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
            <span className="flex items-center gap-2">
              <LightDot light={finding.light} />
              <span className="text-lg font-bold text-gray-950 dark:text-white">
                {text.main(finding.name)}
              </span>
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
      </h4>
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
          {finding.lab_note && (
            <CropNotice warning={finding.evidence === "requires_confirmation"}>
              {text.main(finding.lab_note)}
            </CropNotice>
          )}
          {finding.no_treatments_notice && (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {text.main(finding.no_treatments_notice)}
            </p>
          )}
          {labValues.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-bold text-gray-950 dark:text-white">
                {t("soilTestShows")}
              </p>
              <LabValues values={labValues} />
            </div>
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
        </div>
      )}
    </section>
  );
}
