"use client";
import { useTranslations } from "next-intl";
import { ArrowRightIcon } from "@/icons";
import type { SowingMethodOption } from "@/types/account/cropTimeline";
import { CropImage, cropButton } from "../../../crops/_components/CropUi";

/**
 * Everything the API says about one method, in the dialog body with a Back
 * button. Sections without text are left out; nothing is filled in here.
 */
export default function SowingMethodDetails({
  method,
  onBack,
}: {
  method: SowingMethodOption;
  onBack: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.sowingMethod");
  const tc = useTranslations("farmerCrops");
  const title = method.title ?? tc("unavailable");
  const { details } = method;
  const sections = [
    {
      key: "description",
      label: t("sections.description"),
      text: details.description,
    },
    {
      key: "advantages",
      label: t("sections.advantages"),
      text: details.advantages,
    },
    {
      key: "disadvantages",
      label: t("sections.disadvantages"),
      text: details.disadvantages,
    },
    {
      key: "suitable",
      label: t("sections.suitableConditions"),
      text: details.suitable_conditions,
    },
    {
      key: "resources",
      label: t("sections.resourceRequirements"),
      text: details.resource_requirements,
    },
    {
      key: "economics",
      label: t("sections.economicConsiderations"),
      text: details.economic_considerations,
    },
    {
      key: "important",
      label: t("sections.importantConsiderations"),
      text: details.important_considerations,
    },
  ].filter((section) => section.text?.trim());

  return (
    <section aria-labelledby="sowing-method-details" className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className={`${cropButton} min-h-11`}
      >
        <ArrowRightIcon
          aria-hidden="true"
          className="size-4 rotate-180 rtl:rotate-0"
        />
        {t("back")}
      </button>
      <div>
        <h3
          id="sowing-method-details"
          className="text-xl font-bold text-gray-950 dark:text-white"
        >
          {title}
        </h3>
        {method.other_title && (
          <p className="text-base text-gray-500 dark:text-gray-400">
            {method.other_title}
          </p>
        )}
      </div>
      {details.images.length > 0 && (
        <ul
          aria-label={t("photos", { method: title })}
          className="custom-scrollbar flex gap-3 overflow-x-auto pb-2"
        >
          {details.images.map((src, index) => (
            <li key={src} className="shrink-0">
              <CropImage
                src={src}
                name={`${title} ${index + 1}`}
                className="h-32 w-44 sm:h-40 sm:w-56"
              />
            </li>
          ))}
        </ul>
      )}
      {sections.map((section) => (
        <div key={section.key}>
          <h4 className="font-semibold text-gray-950 dark:text-white">
            {section.label}
          </h4>
          <p className="mt-1 whitespace-pre-line text-gray-700 dark:text-gray-200">
            {section.text}
          </p>
        </div>
      ))}
    </section>
  );
}
