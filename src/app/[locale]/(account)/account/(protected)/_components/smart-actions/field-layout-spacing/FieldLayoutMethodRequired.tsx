"use client";
import type { ComponentType, SVGProps } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowRightIcon,
  ClipboardListIcon,
  CrosshairIcon,
  EyeIcon,
  InfoIcon,
  ListIcon,
  LockIcon,
  MapLayersIcon,
  RulerIcon,
  SowingIcon,
} from "@/icons";
import { cropButton, cropPrimary } from "../../../crops/_components/CropUi";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

/** One benefit: an icon and the same line in both languages. */
function Benefit({
  icon: Icon,
  text,
  other,
}: {
  icon: Icon;
  text: string;
  other: string;
}) {
  return (
    <li className="flex items-start gap-3">
      <span className="bg-success-100 text-success-700 dark:bg-success-900 dark:text-success-300 flex size-10 shrink-0 items-center justify-center rounded-full">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span>
        <span className="block font-semibold text-gray-950 dark:text-white">
          {text}
        </span>
        <span className="block text-sm text-gray-600 dark:text-gray-300">
          {other}
        </span>
      </span>
    </li>
  );
}

/** A locked preview of what the planner shows once a method is saved. Icons and labels only. */
function NextTile({ icon: Icon, label }: { icon: Icon; label: string }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-gray-200 px-3 py-3 dark:border-gray-700">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
        {label}
      </span>
    </li>
  );
}

/**
 * Shown while the crop has no saved sowing method: why the method comes first
 * and a button that opens Sowing / Planting Method. Without that action on
 * this crop's timeline the button is replaced by a note.
 */
export default function FieldLayoutMethodRequired({
  onSowingMethod,
  onClose,
}: {
  onSowingMethod?: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const tc = useTranslations("farmerCropTimeline");
  return (
    <div className="space-y-5">
      <section
        aria-labelledby="field-layout-method-required"
        className="border-success-200 bg-success-25 dark:border-success-800 dark:bg-success-950 flex flex-col gap-5 rounded-2xl border p-5 sm:flex-row"
      >
        <span className="bg-success-100 text-success-700 dark:bg-success-900 dark:text-success-300 flex size-24 shrink-0 items-center justify-center self-center rounded-full sm:self-start">
          <SowingIcon aria-hidden="true" className="size-12" />
        </span>
        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <h3
              id="field-layout-method-required"
              className="text-xl font-bold text-gray-950 dark:text-white"
            >
              {t("requiredTitle")}
            </h3>
            <p className="text-success-800 dark:text-success-200 text-lg font-semibold">
              {t("requiredTitleOther")}
            </p>
            <p className="mt-2 text-gray-700 dark:text-gray-200">
              {t("requiredText")}
            </p>
          </div>
          <ul className="space-y-3">
            <Benefit
              icon={MapLayersIcon}
              text={t("benefits.filtered")}
              other={t("benefits.filteredOther")}
            />
            <Benefit
              icon={RulerIcon}
              text={t("benefits.spacing")}
              other={t("benefits.spacingOther")}
            />
            <Benefit
              icon={CrosshairIcon}
              text={t("benefits.accurate")}
              other={t("benefits.accurateOther")}
            />
          </ul>
          {onSowingMethod ? (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onSowingMethod}
                className={`${cropPrimary} min-h-11 flex-1 sm:flex-none`}
              >
                <SowingIcon aria-hidden="true" className="size-4" />
                {t("openSowingMethod")}
                <ArrowRightIcon
                  aria-hidden="true"
                  className="size-4 rtl:rotate-180"
                />
              </button>
              <button
                type="button"
                onClick={onClose}
                className={`${cropButton} min-h-11 flex-1 sm:flex-none`}
              >
                {tc("close")}
              </button>
            </div>
          ) : (
            <p className="text-warning-800 dark:text-warning-200 text-sm font-semibold">
              {t("noSowingAction")}
            </p>
          )}
          {onSowingMethod && (
            <p className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300">
              <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                {t("afterSaving")}
                <span className="block">{t("afterSavingOther")}</span>
              </span>
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="field-layout-next" className="space-y-3">
        <h4
          id="field-layout-next"
          className="font-semibold text-gray-950 dark:text-white"
        >
          {t("nextTitle")}
        </h4>
        <ul className="grid gap-3 sm:grid-cols-3">
          <NextTile icon={ListIcon} label={t("nextLayouts")} />
          <NextTile icon={EyeIcon} label={t("nextPreview")} />
          <NextTile icon={ClipboardListIcon} label={t("nextSummary")} />
        </ul>
        <p className="flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <LockIcon aria-hidden="true" className="size-4" />
          {t("nextLocked")}
        </p>
      </section>
    </div>
  );
}
