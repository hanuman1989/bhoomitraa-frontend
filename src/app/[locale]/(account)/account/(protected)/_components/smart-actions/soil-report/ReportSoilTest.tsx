"use client";
import { useTranslations } from "next-intl";
import type {
  SoilReportEvidenceItem,
  SoilReportParameter,
  SoilReportSoilTest,
} from "@/types/account/soilReport";
import SoilLevelBadge from "./SoilLevelBadge";
import { ReportEmpty } from "./ReportSection";

/**
 * One value: a rated one has its level badge and range; any other state shows
 * the API's state label and, when given, its reason.
 */
function ParameterTile({ parameter }: { parameter: SoilReportParameter }) {
  const level = parameter.level;
  const note = level ? level.range_label : parameter.reason_label;
  return (
    <li
      data-state={parameter.state}
      className="flex flex-col gap-1.5 rounded-2xl border border-gray-200 p-3 dark:border-gray-700"
    >
      <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
        {parameter.short_label}
      </span>
      <span className="text-xl font-bold break-all text-gray-950 dark:text-white">
        {parameter.value ?? "—"}
        {parameter.value !== null && parameter.unit_label && (
          <span className="ms-1 text-sm font-medium text-gray-600 dark:text-gray-300">
            {parameter.unit_label}
          </span>
        )}
      </span>
      <span>
        {level ? (
          <SoilLevelBadge light={level.light} label={level.label} />
        ) : (
          <SoilLevelBadge light={null} label={parameter.state_label} />
        )}
      </span>
      {note && (
        <span className="text-xs text-gray-500 dark:text-gray-400">{note}</span>
      )}
    </li>
  );
}

/** The soil test's values as tiles, or an empty state that opens Soil Test. */
export default function ReportSoilTest({
  soilTest,
  evidence,
  onAdd,
}: {
  soilTest: SoilReportSoilTest | null;
  evidence: SoilReportEvidenceItem;
  onAdd?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  if (!soilTest)
    return (
      <ReportEmpty actionLabel={t("addSoilTest")} onAction={onAdd}>
        {t("noSoilTest")}
      </ReportEmpty>
    );
  const dated = soilTest.date_label
    ? t("testedOn", { date: soilTest.date_label })
    : evidence.label
      ? t("uploadedOn", { date: evidence.label })
      : null;
  const line = [dated, soilTest.laboratory_name].filter(Boolean);
  return (
    <div className="space-y-2">
      {line.length > 0 && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {line.join(" · ")}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {soilTest.parameters.map((parameter) => (
          <ParameterTile key={parameter.code} parameter={parameter} />
        ))}
      </ul>
    </div>
  );
}
