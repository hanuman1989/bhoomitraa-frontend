"use client";

import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import SearchableSelect, {
  type SearchResult,
} from "@/components/admin/common/SearchableSelect";
import Label from "@/components/admin/form/Label";
import TextArea from "@/components/admin/form/input/TextArea";
import type {
  SoilTestStandardFormValues,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";
import StandardCard from "./StandardCard";

type Source = SoilTestStandardOptions["knowledge_sources"][number];

export default function StandardSourceFields({
  form,
  options,
  busy,
}: {
  form: UseFormReturn<SoilTestStandardFormValues>;
  options: SoilTestStandardOptions;
  busy: boolean;
}) {
  const t = useTranslations("soilTestStandards.source");
  const {
    control,
    formState: { errors },
  } = form;
  /** The options already hold every source; search them locally. */
  async function search(text: string): Promise<SearchResult<Source>> {
    const query = text.trim().toLowerCase();
    return {
      items: options.knowledge_sources.filter((source) =>
        source.title.toLowerCase().includes(query),
      ),
      lastPage: 1,
    };
  }
  return (
    <StandardCard number={5} title={t("title")} help={t("help")}>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Controller
          name="knowledge_source"
          control={control}
          render={({ field }) => (
            <SearchableSelect
              id="standard-source"
              label={t("source")}
              value={field.value}
              onChange={field.onChange}
              search={search}
              itemKey={(item) => item.id}
              itemLabel={(item) => item.title}
              placeholder={t("placeholder")}
              error={errors.knowledge_source?.message}
              clearable
              disabled={busy}
            />
          )}
        />
        <Controller
          name="review_notes"
          control={control}
          render={({ field }) => (
            <div>
              <Label htmlFor="standard-notes">{t("notes")}</Label>
              <TextArea
                id="standard-notes"
                rows={3}
                maxLength={5000}
                value={field.value}
                onChange={field.onChange}
                disabled={busy}
                placeholder={t("notesPlaceholder")}
                error={!!errors.review_notes}
                hint={errors.review_notes?.message}
              />
            </div>
          )}
        />
      </div>
    </StandardCard>
  );
}
