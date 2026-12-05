import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import { requireAdmin } from "@/lib/auth/dal";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";
import { soilProblemRulesAPI } from "@/lib/apis/admin/soilProblemRules";
import { soilProblemsAPI } from "@/lib/apis/admin/soilProblems";
import type { PageProps } from "@/types/api";
import type {
  RuleBuilderOptions,
  RuleTab,
  SoilProblemRuleListFilters,
} from "@/types/admin/soilProblemRule";
import SoilProblemRulesManager, {
  type RulesPanel,
} from "./_components/SoilProblemRulesManager";
import { toRuleProblem } from "./_components/soilProblemRuleUtils";

export const instant = false;
export default async function Page({
  params,
  searchParams,
}: PageProps & { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("soilProblemRules");
  return (
    <Suspense
      fallback={<SuspenseFallback variant="page" title={t("loading")} />}
    >
      <SoilProblemRulesData searchParams={searchParams} />
    </Suspense>
  );
}

const tabs: RuleTab[] = ["rules", "build", "coverage"];
type Read = (key: string) => string;

async function SoilProblemRulesData({ searchParams }: PageProps) {
  const params = await searchParams;
  const read: Read = (key) => {
    const item = params[key];
    return Array.isArray(item) ? (item[0] ?? "") : (item ?? "");
  };
  const tab = tabs.find((item) => item === read("tab")) ?? "rules";
  const data = await loadPage(tab, read);
  // A Coverage link that pre-fills the Build tab starts a fresh manager.
  return (
    <SoilProblemRulesManager
      key={`${read("problem")}:${read("option")}`}
      tab={tab}
      {...data}
    />
  );
}

type PageData =
  { builder: RuleBuilderOptions; panel: RulesPanel } | { loadError: string };

async function loadPage(tab: RuleTab, read: Read): Promise<PageData> {
  try {
    await requireAdmin();
    const builder = await soilProblemRulesAPI.builderOptions();
    if (!builder.status || !Array.isArray(builder.data?.categories))
      throw new ApiError("Invalid soil problem rule options", 502);
    const panel =
      tab === "coverage"
        ? await loadCoverage()
        : tab === "build"
          ? await loadBuild(read)
          : await loadRules(read, builder.data);
    return { builder: builder.data, panel };
  } catch (error) {
    const t = await getTranslations("soilProblemRules");
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return { loadError: failure.message };
  }
}

function positiveId(value: string) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function loadCoverage(): Promise<RulesPanel> {
  const response = await soilProblemRulesAPI.coverage();
  if (!response.status || !response.data?.counts)
    throw new ApiError("Invalid soil problem rule coverage", 502);
  return { tab: "coverage", report: response.data };
}

/** `?problem=` opens the dialog with that problem; `?option=` pre-selects a card. */
async function loadBuild(read: Read): Promise<RulesPanel> {
  const problemId = positiveId(read("problem"));
  // A missing or deleted problem only means nothing is pre-selected.
  const problem = problemId
    ? await soilProblemsAPI.show(problemId).catch(() => null)
    : null;
  return {
    tab: "build",
    problem:
      problem?.status && problem.data ? toRuleProblem(problem.data) : null,
    optionId: positiveId(read("option")),
  };
}

async function loadRules(
  read: Read,
  builder: RuleBuilderOptions,
): Promise<RulesPanel> {
  const options = await soilProblemsAPI.options();
  if (!options.status || !options.data)
    throw new ApiError("Invalid soil problem configuration", 502);
  const pick = (key: string, values: { value: string }[]) =>
    values.find((item) => item.value === read(key))?.value ?? "";
  const filters: SoilProblemRuleListFilters = {
    search: read("search").slice(0, 255),
    problem_type: pick("problem_type", options.data.problem_types),
    evidence_status: pick("evidence_status", builder.evidence_statuses),
    verification_status: pick(
      "verification_status",
      builder.verification_statuses,
    ),
    is_active:
      read("is_active") === "0" ? "0" : read("is_active") === "1" ? "1" : "",
    uses_option_id: String(positiveId(read("uses_option_id")) ?? ""),
    needs_attention: read("needs_attention") === "1" ? "1" : "",
  };
  const response = await soilProblemRulesAPI.list({
    ...filters,
    page: positiveId(read("page")) ?? 1,
    per_page: 15,
  });
  if (!response.status || !Array.isArray(response.data) || !response.pagination)
    throw new ApiError("Invalid soil problem rule list", 502);
  return {
    tab: "rules",
    response,
    filters,
    problemTypes: options.data.problem_types,
  };
}
