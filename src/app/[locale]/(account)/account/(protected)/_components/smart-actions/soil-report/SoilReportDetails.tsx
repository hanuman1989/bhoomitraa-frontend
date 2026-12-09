"use client";
import { useTranslations } from "next-intl";
import type { SoilReportHeaderSection } from "@/types/account/cropTimeline";
import { useReportText } from "./soilReportText";

/** One label and value; nothing when the API has no value. */
function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
      <dt className="text-sm text-gray-600 dark:text-gray-300">{label}</dt>
      <dd className="font-semibold text-gray-950 dark:text-white">{value}</dd>
    </div>
  );
}

/**
 * Section 1, the report header: farm, crop, variety, season, district, the
 * area, the report and evidence dates, and the area of the soil test.
 */
export default function SoilReportDetails({
  section,
}: {
  section: SoilReportHeaderSection;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const test = section.soil_test;
  const join = (...parts: string[]) => parts.filter(Boolean).join(" · ");
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      <Row label={t("details.farm")} value={section.farm.name} />
      <Row label={t("details.crop")} value={text.main(section.crop?.name)} />
      <Row label={t("details.variety")} value={text.main(section.variety)} />
      <Row label={t("details.season")} value={text.main(section.season)} />
      <Row label={t("details.district")} value={text.main(section.district)} />
      <Row
        label={t("details.area")}
        value={join(
          text.main(section.area.text),
          text.main(section.area.label),
        )}
      />
      <Row
        label={t("details.reportDate")}
        value={text.main(section.generated_at_label)}
      />
      <Row
        label={t("details.assessmentDate")}
        value={text.main(section.assessed_at_label)}
      />
      <Row
        label={t("details.soilTestDate")}
        value={join(
          text.main(section.soil_test_date_label),
          text.main(test?.age_label),
        )}
      />
      {test && (
        <Row
          label={t("details.soilTestArea")}
          value={text.main(test.area_label)}
        />
      )}
    </dl>
  );
}
