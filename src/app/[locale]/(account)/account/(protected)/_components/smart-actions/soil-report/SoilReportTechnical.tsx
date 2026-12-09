"use client";
import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@/icons";
import type { SoilReportTechnicalSection } from "@/types/account/cropTimeline";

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
 * Section 8, technical details, closed until asked for: the soil-test values
 * as the report used them, the standards, the matched rules, the fertilizer
 * recommendation rows and the engine versions, as the API recorded them.
 */
export default function SoilReportTechnical({
  section,
}: {
  section: SoilReportTechnicalSection;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const panelId = useId();
  const [open, setOpen] = useState(!section.collapsed);
  return (
    <div className="space-y-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((shown) => !shown)}
        className="text-success-700 hover:bg-success-50 focus-visible:outline-success-600 dark:text-success-300 dark:hover:bg-success-950 inline-flex min-h-12 items-center gap-2 rounded-lg px-2 font-semibold focus-visible:outline-2"
      >
        {t(open ? "hideDetails" : "showTechnical")}
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-4 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          id={panelId}
          className="space-y-4 text-sm break-words text-gray-700 dark:text-gray-200"
        >
          <Part
            title={t("technical.measurements")}
            show={section.measurements.length > 0}
          >
            <ul className="space-y-1">
              {section.measurements.map((value) => (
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
                    value.reason,
                  )}
                </li>
              ))}
            </ul>
          </Part>
          <Part
            title={t("technical.standards")}
            show={section.standards.length > 0}
          >
            <ul className="space-y-1">
              {section.standards.map((standard) => (
                <li key={standard.code}>
                  {join(
                    standard.code,
                    standard.source,
                    standard.source_reference,
                  )}
                </li>
              ))}
            </ul>
          </Part>
          <Part
            title={t("technical.matchedRules")}
            show={section.matched_rules.length > 0}
          >
            <ul className="space-y-1">
              {section.matched_rules.map((match) => (
                <li key={match.soil_problem_id}>
                  {t("technical.problemRules", {
                    problem: match.soil_problem_id,
                    evidence: match.evidence,
                    rules: match.rules
                      .map((rule) => `#${rule.id} v${rule.version}`)
                      .join(", "),
                  })}
                </li>
              ))}
            </ul>
          </Part>
          <Part
            title={t("technical.recommendation")}
            show={section.recommendation !== null}
          >
            {section.recommendation && (
              <p>
                {t("technical.recommendationRows", {
                  id: section.recommendation.id,
                  rows:
                    section.recommendation.rows_used
                      .map(
                        (row) =>
                          `${row.nutrient_code} = ${join(row.soil_status, row.standard_code)} (#${row.row_id})`,
                      )
                      .join(", ") || "—",
                })}
              </p>
            )}
          </Part>
          <Part title={t("technical.versions")} show>
            <p>
              {t("technical.versionLine", {
                engine: section.engine_version,
                snapshot: section.snapshot_version,
                generated: section.generated_at,
              })}
            </p>
          </Part>
        </div>
      )}
    </div>
  );
}
