"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import ImagePreview from "@/components/common/ImagePreview";
import Badge from "@/components/admin/ui/badge/Badge";
import Checkbox from "@/components/admin/form/input/Checkbox";
import UrlPagination from "@/components/admin/common/UrlPagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/admin/ui/table";
import { MapLayersIcon } from "@/icons";
import type {
  SoilProblemRule,
  SoilProblemRulesResponse,
} from "@/types/admin/soilProblemRule";
import SoilProblemRuleActions from "./SoilProblemRuleActions";
import SoilProblemRuleActiveSwitch from "./SoilProblemRuleActiveSwitch";
import SoilProblemRuleBulkBar from "./SoilProblemRuleBulkBar";
import SoilProblemRuleExpression from "./SoilProblemRuleExpression";
import { evidenceColor, verificationColor } from "./soilProblemRuleUtils";

const columns = [
  "problem",
  "condition",
  "evidence",
  "version",
  "verification",
  "active",
  "actions",
];
const cell =
  "px-4 py-4 text-start align-top text-sm text-gray-700 dark:text-gray-300";

export default function SoilProblemRuleList({
  response,
  filtered,
  canVerify,
  onEdit,
  onDuplicate,
}: {
  response: SoilProblemRulesResponse;
  filtered: boolean;
  canVerify: boolean;
  onEdit: (rule: SoilProblemRule) => void;
  onDuplicate: (rule: SoilProblemRule) => void;
}) {
  const t = useTranslations("soilProblemRules.list");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const pageIds = response.data.map((rule) => rule.id);
  const allSelected =
    pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const toggle = (id: number, checked: boolean) =>
    setSelected((current) =>
      checked ? [...current, id] : current.filter((item) => item !== id),
    );

  return (
    <section aria-label={t("label")}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {t("results", {
            from: response.pagination.from ?? 0,
            to: response.pagination.to ?? 0,
            total: response.pagination.total,
          })}
        </p>
        {canVerify && (
          <button
            type="button"
            aria-pressed={selecting}
            onClick={() => {
              setSelecting(!selecting);
              setSelected([]);
            }}
            className="min-h-10 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            {t(selecting ? "stopSelecting" : "select")}
          </button>
        )}
      </div>
      {selecting && (
        <SoilProblemRuleBulkBar
          selected={selected}
          onFinished={() => setSelected([])}
        />
      )}

      <div className="shadow-theme-xs rounded-xl border border-gray-200 bg-white p-3 sm:p-4 dark:border-gray-800 dark:bg-gray-900">
        <div className="custom-scrollbar overflow-x-auto">
          <Table>
            <caption className="sr-only">{t("caption")}</caption>
            <TableHeader className="bg-brand-25 border-b border-gray-200 dark:border-gray-700 dark:bg-gray-800">
              <TableRow>
                {selecting && (
                  <TableCell isHeader scope="col" className="w-12 px-4 py-3">
                    <Checkbox
                      id="rule-select-all"
                      checked={allSelected}
                      onChange={(checked) =>
                        setSelected((current) =>
                          checked
                            ? [...new Set([...current, ...pageIds])]
                            : current.filter((id) => !pageIds.includes(id)),
                        )
                      }
                    />
                    <label htmlFor="rule-select-all" className="sr-only">
                      {t("selectAll")}
                    </label>
                  </TableCell>
                )}
                {columns.map((key) => (
                  <TableCell
                    key={key}
                    isHeader
                    scope="col"
                    className="px-4 py-3 text-start text-sm font-semibold whitespace-nowrap text-gray-950 dark:text-white"
                  >
                    {t(`columns.${key}`)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
              {response.data.map((rule) => (
                <TableRow
                  key={rule.id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800/40"
                >
                  {selecting && (
                    <TableCell className={cell}>
                      <Checkbox
                        id={`rule-select-${rule.id}`}
                        checked={selected.includes(rule.id)}
                        onChange={(checked) => toggle(rule.id, checked)}
                      />
                      <label
                        htmlFor={`rule-select-${rule.id}`}
                        className="sr-only"
                      >
                        {t("selectRule", { id: rule.id })}
                      </label>
                    </TableCell>
                  )}
                  <TableCell className={`${cell} min-w-60`}>
                    <div className="flex items-start gap-3">
                      <ImagePreview
                        src={rule.soil_problem.image_url ?? ""}
                        alt=""
                        width={48}
                        height={48}
                        className="size-12 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0">
                        <p
                          lang="en"
                          className="font-semibold text-gray-950 dark:text-white"
                        >
                          {rule.soil_problem.name ?? t("unnamed")}
                        </p>
                        {rule.soil_problem.name_hi && (
                          <p
                            lang="hi"
                            className="text-gray-500 dark:text-gray-400"
                          >
                            {rule.soil_problem.name_hi}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {t("ruleMeta", {
                            id: rule.id,
                            type: rule.soil_problem.type_label,
                          })}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className={`${cell} min-w-72`}>
                    <SoilProblemRuleExpression
                      tokens={rule.expression.tokens}
                    />
                    {rule.warnings.map((warning) => (
                      <p
                        key={warning}
                        className="text-error-600 dark:text-error-400 mt-1.5 text-xs"
                      >
                        {warning}
                      </p>
                    ))}
                    {rule.previous_rule_id && (
                      <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                        {t("revisionOf", { id: rule.previous_rule_id })}
                      </p>
                    )}
                    {rule.next_revision_id && (
                      <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                        {t("hasRevision", { id: rule.next_revision_id })}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className={cell}>
                    <Badge
                      size="sm"
                      color={evidenceColor(rule.evidence_status)}
                    >
                      {rule.evidence_label}
                    </Badge>
                  </TableCell>
                  <TableCell className={`${cell} whitespace-nowrap`}>
                    {t("version", { version: rule.version })}
                  </TableCell>
                  <TableCell className={cell}>
                    <Badge
                      size="sm"
                      color={verificationColor(rule.verification_status)}
                    >
                      {rule.verification_label}
                    </Badge>
                  </TableCell>
                  <TableCell className={cell}>
                    <SoilProblemRuleActiveSwitch rule={rule} />
                  </TableCell>
                  <TableCell className={cell}>
                    <SoilProblemRuleActions
                      rule={rule}
                      onEdit={onEdit}
                      onDuplicate={onDuplicate}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!response.data.length && (
          <div className="px-5 py-12 text-center">
            <MapLayersIcon
              aria-hidden="true"
              className="mx-auto mb-3 size-10 text-gray-400"
            />
            <p className="font-medium text-gray-800 dark:text-gray-200">
              {t(filtered ? "emptyFiltered" : "empty")}
            </p>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              {t(filtered ? "emptyFilteredHelp" : "emptyHelp")}
            </p>
          </div>
        )}
        <div className="mt-4 flex justify-end px-2 pb-2">
          <UrlPagination
            currentPage={response.pagination.current_page}
            totalPages={response.pagination.last_page}
          />
        </div>
      </div>
      <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
        {t("revisionHelp")}
      </p>
    </section>
  );
}
