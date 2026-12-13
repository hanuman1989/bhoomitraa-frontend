"use client";
import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@/icons";
import type {
  SoilReportLabTile,
  SoilReportTechnical as Technical,
} from "@/types/account/cropTimeline";
import { useReportText } from "./soilReportText";

/** A part's heading and content; nothing when it is empty. */
function Part({
  title,
  show,
  children,
}: {
  title: string;
  show: boolean;
  children: ReactNode;
}) {
  if (!show) return null;
  return (
    <div className="space-y-1">
      <h4 className="font-bold text-gray-950 dark:text-white">{title}</h4>
      {children}
    </div>
  );
}

const join = (...parts: (string | number | null | undefined)[]) =>
  parts
    .filter((part) => part !== null && part !== undefined && part !== "")
    .join(" · ") || "—";

/**
 * Technical details, closed until asked for: the measurements with their
 * reasons, the standards, the matched rules, the recommendation rows with
 * their reasons and the engine versions, as the API recorded them.
 */
export default function SoilReportTechnical({
  technical,
  lab,
}: {
  technical: Technical;
  /** The farmer tiles, whose reason is shown only here. */
  lab: SoilReportLabTile[];
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const recommendation = technical.recommendation;
  const tileReason = (code: string) =>
    text.main(lab.find((tile) => tile.parameter_code === code)?.reason);
  return (
    <section className="space-y-3 border-t border-gray-200 pt-4 dark:border-gray-700">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((shown) => !shown)}
        className="focus-visible:outline-success-600 flex min-h-12 w-full items-center gap-2 rounded-lg px-2 text-start font-semibold text-gray-700 hover:bg-gray-50 focus-visible:outline-2 dark:text-gray-200 dark:hover:bg-gray-800"
      >
        <span className="flex-1">{t("technicalDetails")}</span>
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-4 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          id={panelId}
          className="space-y-4 text-sm wrap-break-word text-gray-700 dark:text-gray-200"
        >
          <Part
            title={t("technical.measurements")}
            show={technical.measurements.length > 0}
          >
            <ul className="space-y-1">
              {technical.measurements.map((value) => (
                <li key={value.parameter_code}>
                  <span className="font-semibold text-gray-950 dark:text-white">
                    {value.parameter_code}
                  </span>
                  {": "}
                  {join(
                    value.qualifier,
                    value.reported_value,
                    value.unit_code,
                    value.reporting_basis,
                    value.test_method,
                    t(
                      value.confirmed
                        ? "technical.confirmed"
                        : "technical.notConfirmed",
                    ),
                    value.state,
                    value.status,
                    value.standard_code,
                    text.main(value.reason) || tileReason(value.parameter_code),
                  )}
                </li>
              ))}
            </ul>
          </Part>
          <Part
            title={t("technical.standards")}
            show={technical.standards.length > 0}
          >
            <ul className="space-y-1">
              {technical.standards.map((standard) => (
                <li key={standard.code}>
                  {join(
                    standard.code,
                    standard.source,
                    standard.source_reference,
                    standard.unit_code,
                    standard.reporting_basis,
                    standard.test_method,
                  )}
                </li>
              ))}
            </ul>
          </Part>
          <Part
            title={t("technical.matchedRules")}
            show={technical.matched_rules.length > 0}
          >
            <ul className="space-y-1">
              {technical.matched_rules.map((match) => (
                <li key={match.soil_problem_id}>
                  {t("technical.problemRules", {
                    problem: match.soil_problem_id,
                    evidence: match.evidence,
                    rules: match.rules
                      .map((rule) =>
                        rule.version === null
                          ? `#${rule.id}`
                          : `#${rule.id} v${rule.version}`,
                      )
                      .join(", "),
                  })}
                </li>
              ))}
            </ul>
          </Part>
          <Part
            title={t("technical.recommendation")}
            show={recommendation !== null}
          >
            {recommendation && (
              <>
                <p>
                  {t("technical.recommendationRows", {
                    id: recommendation.id ?? "—",
                  })}
                </p>
                <ul className="space-y-1">
                  {recommendation.nutrients.map((row) => (
                    <li key={row.nutrient_code}>
                      <span className="font-semibold text-gray-950 dark:text-white">
                        {row.nutrient_code}
                      </span>
                      {": "}
                      {join(
                        row.basis,
                        row.row_id === null ? null : `#${row.row_id}`,
                        row.soil_status,
                        row.standard_code,
                        row.recommended_quantity &&
                          `${row.recommended_quantity} ${row.unit_code ?? ""}/${row.area_unit_code ?? ""}`,
                        text.main(row.reason_label) || row.reason,
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Part>
          <Part title={t("technical.versions")} show>
            <p>
              {t("technical.versionLine", {
                engine: technical.engine_version,
                snapshot: technical.snapshot_version,
              })}
            </p>
          </Part>
        </div>
      )}
    </section>
  );
}
