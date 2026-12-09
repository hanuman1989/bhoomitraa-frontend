"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CalenderIcon, RefreshIcon } from "@/icons";
import type {
  SoilReportFertilizerSection,
  SoilReportFertilizerState,
} from "@/types/account/cropTimeline";
import { CropImage, cropButton } from "../../../crops/_components/CropUi";
import { ReportChip, type ReportChipTone } from "./SoilReportChips";
import SoilReportNutrients from "./SoilReportNutrients";
import { useReportText } from "./soilReportText";

const stateTones: Record<SoilReportFertilizerState, ReportChipTone> = {
  approved_quantity_available: "success",
  product_info_only: "info",
  quantity_unavailable: "gray",
  timing_unavailable: "gray",
  lab_confirmation_required: "warning",
  expert_review_required: "warning",
  conflicting: "error",
};

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="font-bold text-gray-950 dark:text-white">{title}</h4>
      {children}
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-sm text-gray-600 dark:text-gray-300">{children}</p>;
}

/** Products that contain a needed nutrient: alternatives, use any one, never an amount. */
function NutrientProducts({
  section,
}: {
  section: SoilReportFertilizerSection;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  if (section.nutrient_products.length === 0) return null;
  return (
    <Part title={t("anyOneOfThese")}>
      <ul className="grid gap-2 sm:grid-cols-2">
        {section.nutrient_products.map((product) => (
          <li
            key={product.id}
            className="flex items-start gap-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700"
          >
            <CropImage name={text.main(product.name)} className="size-12" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-bold text-gray-950 dark:text-white">
                {text.main(product.name)}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-200">
                {text.main(product.supplies_label)}
              </p>
              <p className="text-theme-xs text-gray-500 dark:text-gray-400">
                {text.main(product.composition_label)}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {section.nutrient_products_note && (
        <Note>{text.main(section.nutrient_products_note)}</Note>
      )}
    </Part>
  );
}

/** The crop timeline's fertilizer activities, or "timing requires confirmation". */
function Timing({ timing }: { timing: SoilReportFertilizerSection["timing"] }) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  if (!timing) return null;
  return (
    <Part title={t("timingTitle")}>
      {timing.activities.length > 0 && (
        <ul className="space-y-2">
          {timing.activities.map((activity) => (
            <li
              key={activity.activity_id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-gray-50 p-3 dark:bg-gray-800"
            >
              <span className="min-w-0 flex-1 basis-40">
                <span className="block font-semibold text-gray-950 dark:text-white">
                  {text.main(activity.title)}
                </span>
                {activity.stage && (
                  <span className="block text-sm text-gray-600 dark:text-gray-300">
                    {text.main(activity.stage)}
                  </span>
                )}
              </span>
              {activity.window_label && (
                <ReportChip tone="success">
                  <CalenderIcon aria-hidden="true" className="size-3.5" />
                  {text.main(activity.window_label)}
                </ReportChip>
              )}
            </li>
          ))}
        </ul>
      )}
      {timing.state === "requires_confirmation" ? (
        <p className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950 dark:text-warning-200 rounded-xl border p-3 text-sm">
          {text.main(timing.note)}
        </p>
      ) : (
        <Note>{text.main(timing.note)}</Note>
      )}
    </Part>
  );
}

/** Fertilizer already planned for the crop; never subtracted. */
function ExistingPlans({
  plans,
}: {
  plans: SoilReportFertilizerSection["existing_plans"];
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  if (!plans) return null;
  return (
    <Part title={t("alreadyPlanned")}>
      {plans.items.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {plans.items.map((plan) => (
            <li key={plan.id}>
              <ReportChip>{text.main(plan.name)}</ReportChip>
            </li>
          ))}
        </ul>
      )}
      <Note>{text.main(plans.note)}</Note>
    </Part>
  );
}

/** Products linked to the treatments, apart from the crop's needs; one already listed above says so. */
function TreatmentProducts({
  section,
}: {
  section: SoilReportFertilizerSection;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  if (section.products.length === 0) return null;
  const listedAbove = new Set(
    section.nutrient_products.map((product) => product.id),
  );
  return (
    <Part title={t("treatmentProductsTitle")}>
      <ul className="space-y-2">
        {section.products.map((product) => (
          <li
            key={product.id}
            className="flex items-center gap-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700"
          >
            <CropImage
              src={product.image_url}
              name={text.main(product.name)}
              className="size-10"
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-gray-950 dark:text-white">
                {text.main(product.name)}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {text.main(product.for_label)}
                {listedAbove.has(product.id) && (
                  <>
                    {" · "}
                    <span className="font-semibold">
                      {t("alsoListedAbove")}
                    </span>
                  </>
                )}
              </p>
            </div>
            <ReportChip tone={product.conditional ? "warning" : "success"}>
              {text.main(product.conditional_label)}
            </ReportChip>
          </li>
        ))}
      </ul>
    </Part>
  );
}

/**
 * Section 6, fertilizer guidance, in this order: what is available at a
 * glance, the nutrient needs (General advice with its warning), the products
 * (any one), the amount note, when to apply, what is already planned and the
 * treatments' products. Every block comes from the API and is left out when
 * it sends nothing; no cost is shown.
 */
export default function SoilReportFertilizer({
  section,
  onUpdateReport,
}: {
  section: SoilReportFertilizerSection;
  /** A report built before fertilizer guidance: Update report shows it. */
  onUpdateReport?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  return (
    <div className="space-y-5">
      {section.states.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {section.states.map((state) => (
            <li key={state}>
              <ReportChip tone={stateTones[state] ?? "gray"}>
                {t(`fertilizerStates.${state}`)}
              </ReportChip>
            </li>
          ))}
        </ul>
      )}
      <SoilReportNutrients section={section} />
      <NutrientProducts section={section} />
      {section.state === "available" && (
        <Note>{text.main(section.product_amount_note)}</Note>
      )}
      <Timing timing={section.timing} />
      <ExistingPlans plans={section.existing_plans} />
      <TreatmentProducts section={section} />
      {section.update_report && onUpdateReport && (
        <button
          type="button"
          onClick={onUpdateReport}
          className={`${cropButton} min-h-12`}
        >
          <RefreshIcon aria-hidden="true" className="size-4" />
          {t("updateReport")}
        </button>
      )}
    </div>
  );
}
