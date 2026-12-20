"use client";
import { useTranslations } from "next-intl";
import { InfoIcon, PlusIcon } from "@/icons";
import type { SoilTestParameter } from "@/types/account/cropTimeline";
import { CropNotice, cropButton } from "../../../crops/_components/CropUi";
import SoilTestParameterField from "./SoilTestParameterField";
import SoilTestReadAlert from "./SoilTestReadAlert";
import type { ResultDraft, ResultDrafts } from "./soilTestForm";

/**
 * A note at the top: values were read from the report (`read`), or the red
 * alert saying why the report could not be read (`error`).
 */
export interface ResultsBanner {
  tone: "read" | "error";
  text: string;
  otherText?: string;
}

/**
 * Enter or correct test results: the six main parameters, and the other six
 * under More Parameters. Collapsing keeps what was typed. Every field may
 * stay blank; blank fields are never saved.
 */
export default function SoilTestResultsForm({
  parameters,
  drafts,
  errors,
  warnings = {},
  banner = null,
  formError,
  moreOpen,
  shared,
  disabled,
  onChange,
  onToggleMore,
}: {
  parameters: SoilTestParameter[];
  drafts: ResultDrafts;
  errors: Record<string, string>;
  /** The API's message for each value read from the report that needs a check. */
  warnings?: Record<string, string>;
  banner?: ResultsBanner | null;
  formError: string;
  moreOpen: boolean;
  /** Correcting a farm or other crop's report: its change applies there too. */
  shared: boolean;
  disabled: boolean;
  onChange: (code: string, draft: ResultDraft) => void;
  onToggleMore: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilTest");
  const field = (parameter: SoilTestParameter) => (
    <SoilTestParameterField
      key={parameter.code}
      parameter={parameter}
      draft={drafts[parameter.code]}
      error={errors[parameter.code]}
      warning={warnings[parameter.code]}
      disabled={disabled}
      onChange={(draft) => onChange(parameter.code, draft)}
    />
  );
  return (
    <div className="space-y-4">
      {banner?.tone === "error" && (
        <SoilTestReadAlert
          message={banner.text}
          otherMessage={banner.otherText}
        />
      )}
      {banner?.tone === "read" && (
        <CropNotice warning>
          <span className="block font-semibold">{banner.text}</span>
          {banner.otherText && (
            <span className="block">{banner.otherText}</span>
          )}
        </CropNotice>
      )}
      {shared && <CropNotice>{t("sharedNotice")}</CropNotice>}
      <p className="border-success-300 bg-success-25 dark:border-success-700 dark:bg-success-950 flex items-start gap-3 rounded-2xl border-2 border-dashed p-4">
        <InfoIcon
          aria-hidden="true"
          className="text-success-700 dark:text-success-300 mt-0.5 size-6 shrink-0"
        />
        <span>
          <span className="text-success-800 dark:text-success-200 block font-semibold">
            {t("manualNotice")}
          </span>
          <span className="block text-gray-700 dark:text-gray-200">
            {t("manualNoticeOther")}
          </span>
        </span>
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {parameters
          .filter((parameter) => parameter.group === "primary")
          .map(field)}
      </div>
      {moreOpen && (
        <div id="soil-test-more" className="grid gap-3 md:grid-cols-2">
          {parameters
            .filter((parameter) => parameter.group === "more")
            .map(field)}
        </div>
      )}
      <div className="flex justify-center">
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-controls={moreOpen ? "soil-test-more" : undefined}
          disabled={disabled}
          onClick={onToggleMore}
          className={`${cropButton} min-h-11`}
        >
          <PlusIcon
            aria-hidden="true"
            className={`size-4 transition ${moreOpen ? "rotate-45" : ""}`}
          />
          {moreOpen
            ? t("fewerParameters")
            : `${t("moreParameters")} / ${t("moreParametersOther")}`}
        </button>
      </div>
      {formError && <CropNotice error>{formError}</CropNotice>}
      <p className="flex items-start gap-3 rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800">
        <InfoIcon
          aria-hidden="true"
          className="text-success-700 dark:text-success-300 mt-0.5 size-5 shrink-0"
        />
        <span>
          <span className="block text-gray-950 dark:text-white">
            {t("manualFooterNotice")}
          </span>
          <span className="block text-gray-600 dark:text-gray-300">
            {t("manualFooterNoticeOther")}
          </span>
        </span>
      </p>
    </div>
  );
}
