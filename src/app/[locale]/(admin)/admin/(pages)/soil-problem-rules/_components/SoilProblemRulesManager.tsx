"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import PageBreadcrumb from "@/components/admin/common/PageBreadCrumb";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { MapLayersIcon, PlusIcon } from "@/icons";
import { getSoilProblemRule } from "@/actions/admin/soilProblemRules";
import { cn } from "@/utils";
import type {
  SoilProblemOption,
  SoilProblemType,
} from "@/types/admin/soilProblem";
import type {
  CoverageReport,
  RuleBuilderOptions,
  RuleDraft,
  RuleProblem,
  RuleTab,
  SoilProblemRule,
  SoilProblemRuleListFilters,
  SoilProblemRulesResponse,
} from "@/types/admin/soilProblemRule";
import AssessmentCategories from "./AssessmentCategories";
import SelectedAssessmentOptions from "./SelectedAssessmentOptions";
import SoilProblemRuleCoverage from "./SoilProblemRuleCoverage";
import SoilProblemRuleDialog from "./SoilProblemRuleDialog";
import SoilProblemRuleFilters from "./SoilProblemRuleFilters";
import SoilProblemRuleList from "./SoilProblemRuleList";
import { createDraft, draftFromRule } from "./soilProblemRuleUtils";

export type RulesPanel =
  | {
      tab: "rules";
      response: SoilProblemRulesResponse;
      filters: SoilProblemRuleListFilters;
      problemTypes: SoilProblemOption<SoilProblemType>[];
    }
  | { tab: "build"; problem: RuleProblem | null; optionId: number | null }
  | { tab: "coverage"; report: CoverageReport };

type OpenDialog = { rule: SoilProblemRule | null; draft: RuleDraft };

const tabs: RuleTab[] = ["rules", "build", "coverage"];
const basePath = "/admin/soil-problem-rules";

export default function SoilProblemRulesManager({
  tab,
  builder,
  panel,
  loadError,
}: {
  tab: RuleTab;
  builder?: RuleBuilderOptions;
  panel?: RulesPanel;
  loadError?: string;
}) {
  const t = useTranslations("soilProblemRules");
  const router = useRouter(),
    pathname = usePathname();
  const build = panel?.tab === "build" ? panel : null;
  const [selection, setSelection] = useState<number[]>(() => {
    const id = build?.optionId;
    return id && selectableOption(builder, id) ? [id] : [];
  });
  const [dialog, setDialog] = useState<OpenDialog | null>(() =>
    build?.problem
      ? { rule: null, draft: createDraft([], build.problem) }
      : null,
  );

  function closeDialog() {
    setDialog(null);
    // Drop the Coverage pre-fill so a refresh does not reopen the dialog.
    if (build?.problem)
      router.replace(`${pathname}?tab=build`, { scroll: false });
  }
  function onSaved(message: string, created: boolean) {
    toast.success(message);
    setDialog(null);
    if (created) setSelection([]);
    if (tab !== "rules") router.push(basePath, { scroll: false });
  }
  async function editRule(rule: SoilProblemRule) {
    if (rule.permissions.can_edit) {
      setDialog({ rule, draft: draftFromRule(rule, "edit") });
      return;
    }
    if (!rule.next_revision_id) return;
    // A verified rule with an open revision is edited through that revision.
    const result = await getSoilProblemRule(rule.next_revision_id);
    if (!result.success || !result.data) {
      toast.error(result.message || t("feedback.loadFailed"));
      return;
    }
    setDialog({ rule: result.data, draft: draftFromRule(result.data, "edit") });
  }
  function duplicateRule(rule: SoilProblemRule) {
    setDialog({ rule, draft: draftFromRule(rule, "duplicate") });
    toast(t("feedback.duplicateHint"));
  }
  function toggleOption(id: number) {
    setSelection((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  return (
    <>
      <div className="relative mb-6">
        <div className="relative [&>header]:mb-0 [&>header]:flex-col-reverse [&>header]:gap-5 [&>header>div]:ps-20 lg:[&>header>div]:pe-64 [&>header>nav]:pt-0">
          <PageBreadcrumb
            pageTitle={t("title")}
            description={t("description")}
            breadcrumbs={[
              { label: t("dashboard"), href: "/admin/dashboard" },
              { label: t("soilManagement") },
              { label: t("title") },
            ]}
          />
          <span className="bg-brand-100 text-brand-600 dark:bg-brand-950 dark:text-brand-300 absolute start-0 bottom-1 flex size-16 items-center justify-center rounded-2xl">
            <MapLayersIcon aria-hidden="true" className="size-9" />
          </span>
        </div>
        {builder && (
          <button
            type="button"
            onClick={() => setDialog({ rule: null, draft: createDraft([]) })}
            className="focus-visible:outline-brand-500 mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-5 text-sm font-semibold text-gray-700 hover:bg-gray-50 focus-visible:outline-2 lg:absolute lg:end-0 lg:bottom-1 lg:mt-0 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            <PlusIcon aria-hidden="true" className="size-5" />
            {t("startFromProblem")}
          </button>
        )}
      </div>

      <nav
        aria-label={t("tabs.label")}
        className="no-scrollbar mb-6 flex gap-1 overflow-x-auto border-b border-gray-200 dark:border-gray-800"
      >
        {tabs.map((item) => (
          <Link
            key={item}
            href={item === "rules" ? basePath : `${basePath}?tab=${item}`}
            aria-current={item === tab ? "page" : undefined}
            className={cn(
              "focus-visible:outline-brand-500 -mb-px inline-flex min-h-11 items-center border-b-2 px-4 text-sm font-medium whitespace-nowrap focus-visible:outline-2",
              item === tab
                ? "border-brand-500 text-brand-600 dark:text-brand-400"
                : "border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200",
            )}
          >
            {t(`tabs.${item}`)}
          </Link>
        ))}
      </nav>

      {!builder || !panel ? (
        <LoadError message={loadError ?? t("feedback.loadFailed")} />
      ) : panel.tab === "rules" ? (
        <>
          <SoilProblemRuleFilters
            initial={panel.filters}
            builder={builder}
            problemTypes={panel.problemTypes}
          />
          <SoilProblemRuleList
            response={panel.response}
            filtered={Object.values(panel.filters).some(Boolean)}
            canVerify={builder.can_verify}
            onEdit={(rule) => void editRule(rule)}
            onDuplicate={duplicateRule}
          />
        </>
      ) : panel.tab === "build" ? (
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
          <AssessmentCategories
            categories={builder.categories}
            selected={selection}
            onToggle={toggleOption}
          />
          <SelectedAssessmentOptions
            categories={builder.categories}
            selected={selection}
            onRemove={toggleOption}
            onClear={() => setSelection([])}
            onCreate={() =>
              setDialog({ rule: null, draft: createDraft(selection) })
            }
          />
        </div>
      ) : (
        <SoilProblemRuleCoverage
          report={panel.report}
          onReview={(rule) => void editRule(rule)}
        />
      )}

      {dialog && builder && (
        <SoilProblemRuleDialog
          rule={dialog.rule}
          initialDraft={dialog.draft}
          builder={builder}
          onClose={closeDialog}
          onSaved={onSaved}
        />
      )}
    </>
  );
}

function selectableOption(builder: RuleBuilderOptions | undefined, id: number) {
  return !!builder?.categories.some((category) =>
    category.options.some(
      (option) => option.id === id && option.is_active && !option.is_special,
    ),
  );
}

function LoadError({ message }: { message: string }) {
  const t = useTranslations("soilProblemRules"),
    router = useRouter(),
    [pending, startTransition] = useTransition();
  return (
    <div
      role="alert"
      className="border-error-200 bg-error-50 text-error-700 dark:border-error-800 dark:bg-error-950 dark:text-error-300 space-y-3 rounded-xl border p-5"
    >
      <p>{message}</p>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => router.refresh())}
        className="min-h-9 font-semibold underline disabled:opacity-50"
      >
        {t(pending ? "loading" : "retry")}
      </button>
    </div>
  );
}
