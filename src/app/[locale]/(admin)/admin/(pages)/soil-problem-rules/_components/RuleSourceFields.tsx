"use client";

import { useTranslations } from "next-intl";
import SearchableSelect, {
  type SearchResult,
} from "@/components/admin/common/SearchableSelect";
import Input from "@/components/admin/form/input/InputField";
import Label from "@/components/admin/form/Label";
import { searchKnowledgeSourceOptions } from "@/actions/admin/soilProblemRules";
import type { RuleSource } from "@/types/admin/soilProblemRule";

async function searchSources(
  text: string,
  page: number,
): Promise<SearchResult<RuleSource>> {
  const result = await searchKnowledgeSourceOptions(text, page);
  return result.success && result.data
    ? {
        items: result.data.data.map(
          ({ id, title, verification_status, is_active }) => ({
            id,
            title,
            verification_status,
            is_active,
          }),
        ),
        lastPage: result.data.pagination.last_page,
      }
    : { error: result.message };
}

export default function RuleSourceFields({
  source,
  reference,
  errors,
  disabled,
  onSourceChange,
  onReferenceChange,
}: {
  source: RuleSource | null;
  reference: string;
  errors: string[];
  disabled: boolean;
  onSourceChange: (source: RuleSource | null) => void;
  onReferenceChange: (value: string) => void;
}) {
  const t = useTranslations("soilProblemRules.dialog.source");
  return (
    <section aria-labelledby="rule-source-title">
      <h3
        id="rule-source-title"
        className="font-semibold text-gray-900 dark:text-white"
      >
        {t("title")}{" "}
        <span className="text-sm font-normal text-gray-500 dark:text-gray-400">
          {t("help")}
        </span>
      </h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <SearchableSelect
          id="rule-source"
          label={t("source")}
          value={source}
          onChange={onSourceChange}
          search={searchSources}
          itemKey={(item) => item.id}
          itemLabel={(item) => item.title}
          placeholder={t("sourcePlaceholder")}
          clearable
          disabled={disabled}
        />
        <div>
          <Label htmlFor="rule-source-reference">{t("reference")}</Label>
          <Input
            id="rule-source-reference"
            value={reference}
            maxLength={500}
            disabled={disabled}
            placeholder={t("referencePlaceholder")}
            onChange={(event) => onReferenceChange(event.target.value)}
          />
        </div>
      </div>
      {source &&
        (!source.is_active || source.verification_status !== "verified") && (
          <p
            role="status"
            className="text-warning-700 dark:text-warning-400 mt-2 text-xs"
          >
            {t("sourceNotReady")}
          </p>
        )}
      {errors.map((message) => (
        <p
          key={message}
          role="alert"
          className="text-error-600 dark:text-error-400 mt-2 text-xs"
        >
          {message}
        </p>
      ))}
    </section>
  );
}
