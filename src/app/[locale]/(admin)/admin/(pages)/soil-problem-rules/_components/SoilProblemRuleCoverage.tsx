"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import ImagePreview from "@/components/common/ImagePreview";
import { cn } from "@/utils";
import type {
  CoverageReport,
  RuleProblem,
  SoilProblemRule,
} from "@/types/admin/soilProblemRule";

const basePath = "/admin/soil-problem-rules";
const unusedPreview = 15;
const fixClass =
  "focus-visible:outline-brand-500 inline-flex h-9 shrink-0 items-center rounded-lg border border-brand-300 bg-white px-3 text-sm font-medium text-brand-600 hover:bg-brand-50 focus-visible:outline-2 dark:border-brand-800 dark:bg-gray-900 dark:text-brand-400 dark:hover:bg-brand-500/10";

export default function SoilProblemRuleCoverage({
  report,
  onReview,
}: {
  report: CoverageReport;
  onReview: (rule: SoilProblemRule) => void;
}) {
  const t = useTranslations("soilProblemRules.coverage");
  const [showAllUnused, setShowAllUnused] = useState(false);
  const { counts } = report;
  const unused = showAllUnused
    ? report.unused_options
    : report.unused_options.slice(0, unusedPreview);

  return (
    <section aria-label={t("label")} className="space-y-5">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        {t("intro", { count: report.total_gaps })}
      </p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CoverageTile
          target="coverage-problems"
          count={counts.problems_without_active_rule}
          tone="text-warning-600 dark:text-warning-400"
          label={t("tiles.problems")}
        />
        <CoverageTile
          target="coverage-findings"
          count={counts.findings_without_action}
          tone="text-warning-600 dark:text-warning-400"
          label={t("tiles.findings")}
        />
        <CoverageTile
          target="coverage-waiting"
          count={counts.waiting_verification}
          tone="text-blue-light-600 dark:text-blue-light-400"
          label={t("tiles.waiting")}
        />
        <CoverageTile
          target="coverage-broken"
          count={counts.broken_references}
          tone="text-error-600 dark:text-error-400"
          label={t("tiles.broken")}
        />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <CoveragePanel
          id="coverage-problems"
          title={t("problems.title")}
          help={t("problems.help")}
          empty={t("problems.empty")}
        >
          {report.problems_without_active_rule.map((problem) => (
            <CoverageRow
              key={problem.id}
              problem={problem}
              title={problem.name ?? t("unnamed")}
              detail={
                problem.pending_rule_count > 0
                  ? t("problems.pending", { count: problem.pending_rule_count })
                  : t("problems.noActiveRule")
              }
            >
              {problem.pending_rule_count > 0 ? (
                <Link
                  href={`${basePath}?${new URLSearchParams({ verification_status: "pending", search: problem.name ?? "" })}`}
                  className={fixClass}
                >
                  {t("problems.review")}
                </Link>
              ) : (
                <Link
                  href={`${basePath}?tab=build&problem=${problem.id}`}
                  className={fixClass}
                >
                  {t("problems.create")}
                </Link>
              )}
            </CoverageRow>
          ))}
        </CoveragePanel>

        <div className="space-y-5">
          <CoveragePanel
            id="coverage-findings"
            title={t("findings.title")}
            help={t("findings.help")}
            empty={
              report.findings_without_action.available
                ? t("findings.empty")
                : t("findings.notAvailable")
            }
          >
            {report.findings_without_action.items.map((problem) => (
              <CoverageRow
                key={problem.id}
                problem={problem}
                title={problem.name ?? t("unnamed")}
                detail={problem.type_label}
              >
                <Link href="/admin/soil-treatments" className={fixClass}>
                  {t("findings.map")}
                </Link>
              </CoverageRow>
            ))}
          </CoveragePanel>

          <CoveragePanel
            id="coverage-waiting"
            title={t("waiting.title")}
            help={t("waiting.help")}
            empty={t("waiting.empty")}
          >
            {report.waiting_verification.map((rule) => (
              <CoverageRow
                key={rule.id}
                title={rule.soil_problem.name ?? t("unnamed")}
                detail={rule.expression.en}
              >
                {rule.permissions.can_edit && (
                  <button
                    type="button"
                    onClick={() => onReview(rule)}
                    className={fixClass}
                  >
                    {t("waiting.review")}
                  </button>
                )}
              </CoverageRow>
            ))}
          </CoveragePanel>
        </div>

        <CoveragePanel
          id="coverage-unused"
          title={t("unused.title")}
          help={t("unused.help", { count: counts.unused_options })}
          empty={t("unused.empty")}
        >
          {report.unused_options.length > 0 && (
            <li className="flex flex-wrap items-center gap-2 py-3">
              {unused.map((option) => (
                <Link
                  key={option.id}
                  href={`${basePath}?tab=build&option=${option.id}`}
                  aria-label={t("unused.start", {
                    name: option.name ?? option.key,
                  })}
                  className="focus-visible:outline-brand-500 hover:border-brand-300 hover:bg-brand-25 dark:hover:border-brand-800 inline-flex min-h-9 items-center gap-2 rounded-lg border border-gray-200 px-3 text-sm text-gray-800 focus-visible:outline-2 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  {option.name ?? option.key}
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {option.category_label}
                  </span>
                </Link>
              ))}
              {report.unused_options.length > unusedPreview && (
                <button
                  type="button"
                  aria-expanded={showAllUnused}
                  onClick={() => setShowAllUnused(!showAllUnused)}
                  className="text-brand-600 dark:text-brand-400 min-h-9 px-2 text-sm font-medium hover:underline"
                >
                  {showAllUnused
                    ? t("unused.showLess")
                    : t("unused.showMore", {
                        count: report.unused_options.length - unusedPreview,
                      })}
                </button>
              )}
            </li>
          )}
        </CoveragePanel>

        <CoveragePanel
          id="coverage-broken"
          title={t("broken.title")}
          help={t("broken.help")}
          empty={t("broken.empty")}
          danger
        >
          {report.broken_references.map((rule) => (
            <CoverageRow
              key={rule.id}
              title={t("brokenTitle", {
                name: rule.soil_problem.name ?? t("unnamed"),
                status: rule.verification_label,
              })}
              detail={rule.warnings.join(" ")}
            >
              {rule.permissions.can_edit && (
                <button
                  type="button"
                  onClick={() => onReview(rule)}
                  className="focus-visible:outline-error-500 border-error-300 text-error-600 hover:bg-error-50 dark:border-error-800 dark:text-error-400 dark:hover:bg-error-500/10 inline-flex h-9 shrink-0 items-center rounded-lg border bg-white px-3 text-sm font-medium focus-visible:outline-2 dark:bg-gray-900"
                >
                  {t("broken.edit")}
                </button>
              )}
            </CoverageRow>
          ))}
        </CoveragePanel>
      </div>
    </section>
  );
}

/** A count that jumps to its panel. */
function CoverageTile({
  target,
  count,
  tone,
  label,
}: {
  target: string;
  count: number;
  tone: string;
  label: string;
}) {
  return (
    <a
      href={`#${target}`}
      className="shadow-theme-xs focus-visible:outline-brand-500 hover:border-brand-300 dark:hover:border-brand-800 block rounded-xl border border-gray-200 bg-white p-5 focus-visible:outline-2 dark:border-gray-800 dark:bg-gray-900"
    >
      <span className={cn("text-title-sm block font-bold", tone)}>{count}</span>
      <span className="mt-1 block text-sm text-gray-600 dark:text-gray-400">
        {label}
      </span>
    </a>
  );
}

function CoveragePanel({
  id,
  title,
  help,
  empty,
  danger = false,
  children,
}: {
  id: string;
  title: string;
  help: string;
  empty: string;
  danger?: boolean;
  children: ReactNode;
}) {
  const hasItems = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "shadow-theme-xs scroll-mt-24 rounded-xl border bg-white p-5 dark:bg-gray-900",
        danger
          ? "border-error-200 dark:border-error-900"
          : "border-gray-200 dark:border-gray-800",
      )}
    >
      <h2
        id={`${id}-title`}
        className={cn(
          "text-lg font-semibold",
          danger
            ? "text-error-700 dark:text-error-400"
            : "text-gray-900 dark:text-white",
        )}
      >
        {title}
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{help}</p>
      {hasItems ? (
        <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100 dark:divide-gray-800 dark:border-gray-800">
          {children}
        </ul>
      ) : (
        <p className="mt-3 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-400">
          {empty}
        </p>
      )}
    </section>
  );
}

function CoverageRow({
  problem,
  title,
  detail,
  children,
}: {
  problem?: RuleProblem;
  title: string;
  detail: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      {problem && (
        <ImagePreview
          src={problem.image_url ?? ""}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-lg object-cover"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-medium text-gray-900 dark:text-white">{title}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{detail}</p>
      </div>
      {children}
    </li>
  );
}
