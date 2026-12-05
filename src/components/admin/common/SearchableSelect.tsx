"use client";

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import {
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
} from "@headlessui/react";
import { useTranslations } from "next-intl";
import { CheckLineIcon, ChevronDownIcon } from "@/icons";
import Label from "@/components/admin/form/Label";

export type SearchResult<T> =
  { items: T[]; lastPage: number } | { error: string };

/**
 * One-value combobox whose options come from `search` (server or local).
 * `search` is called with the typed text and page, debounced; return
 * `{ error }` to show a retryable message.
 */
export default function SearchableSelect<T>({
  id,
  label,
  value,
  onChange,
  search,
  itemKey,
  itemLabel,
  renderItem,
  placeholder,
  hint,
  error,
  required = false,
  clearable = false,
  disabled = false,
  autoFocus = false,
}: {
  id: string;
  label: string;
  value: T | null;
  onChange: (value: T | null) => void;
  search: (text: string, page: number) => Promise<SearchResult<T>>;
  itemKey: (item: T) => number | string;
  itemLabel: (item: T) => string;
  renderItem?: (item: T) => ReactNode;
  placeholder?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const t = useTranslations("ui.searchableSelect");
  const [query, setQuery] = useState({ text: "", page: 1, attempt: 0 });
  const requestKey = JSON.stringify(query);
  const [result, setResult] = useState<{ key: string; data?: SearchResult<T> }>(
    {
      key: "",
    },
  );
  const current = result.key === requestKey ? result.data : undefined;
  const items = current && "items" in current ? current.items : [];
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(" ");

  useEffect(() => {
    if (disabled || result.key === requestKey) return;
    let active = true;
    const timer = setTimeout(async () => {
      let data: SearchResult<T>;
      try {
        data = await search(query.text, query.page);
      } catch {
        data = { error: t("loadFailed") };
      }
      if (active) setResult({ key: requestKey, data });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [disabled, requestKey, result.key, search, query.text, query.page, t]);

  function turnPage(event: MouseEvent, page: number) {
    // Keep the list open: the click must not reach the combobox.
    event.preventDefault();
    event.stopPropagation();
    setQuery((previous) => ({ ...previous, page }));
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {required && (
          <span aria-hidden="true" className="text-error-600">
            {" "}
            *
          </span>
        )}
      </Label>
      <Combobox
        value={value}
        by={(a: T | null, b: T | null) =>
          a !== null && b !== null ? itemKey(a) === itemKey(b) : a === b
        }
        disabled={disabled}
        immediate
        onChange={onChange}
        onClose={() => setQuery({ text: "", page: 1, attempt: 0 })}
      >
        <div className="relative">
          <ComboboxInput
            id={id}
            autoFocus={autoFocus}
            displayValue={(item: T | null) => (item ? itemLabel(item) : "")}
            onChange={(event) =>
              setQuery({ text: event.target.value, page: 1, attempt: 0 })
            }
            placeholder={placeholder}
            maxLength={150}
            autoComplete="off"
            aria-required={required}
            aria-invalid={!!error}
            aria-describedby={describedBy || undefined}
            className="focus:border-brand-300 focus:ring-brand-500/20 aria-invalid:border-error-500 shadow-theme-xs h-9 w-full rounded-lg border border-gray-300 bg-transparent ps-4 pe-10 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:ring-3 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-white/30"
          />
          <ComboboxButton
            aria-label={label}
            className="absolute inset-y-0 end-0 flex items-center px-3 text-gray-500 dark:text-gray-400"
          >
            <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0" />
          </ComboboxButton>
        </div>
        <ComboboxOptions
          anchor="bottom start"
          aria-busy={!current}
          className="shadow-theme-lg z-999999 max-h-72 w-(--input-width) overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 dark:border-gray-700 dark:bg-gray-900"
        >
          {items.map((item) => (
            <ComboboxOption
              key={itemKey(item)}
              value={item}
              className="group data-focus:bg-brand-50 flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-800 dark:text-gray-200 dark:data-focus:bg-gray-800"
            >
              <span className="min-w-0 flex-1">
                {renderItem ? renderItem(item) : itemLabel(item)}
              </span>
              <CheckLineIcon
                aria-hidden="true"
                className="text-brand-500 invisible size-4 shrink-0 group-data-selected:visible"
              />
            </ComboboxOption>
          ))}
          {!current && (
            <p
              role="status"
              className="p-3 text-sm text-gray-500 dark:text-gray-400"
            >
              {t("loading")}
            </p>
          )}
          {current && "error" in current && (
            <div className="p-3">
              <p
                role="alert"
                className="text-error-600 dark:text-error-400 text-sm"
              >
                {current.error}
              </p>
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  setQuery((previous) => ({
                    ...previous,
                    attempt: previous.attempt + 1,
                  }));
                }}
                className="text-brand-600 dark:text-brand-400 mt-2 min-h-9 text-sm font-medium"
              >
                {t("retry")}
              </button>
            </div>
          )}
          {current && "items" in current && !items.length && (
            <p
              role="status"
              className="p-3 text-sm text-gray-500 dark:text-gray-400"
            >
              {t("empty")}
            </p>
          )}
          {current && "items" in current && current.lastPage > 1 && (
            <div className="flex items-center justify-between gap-3 border-t border-gray-100 p-2 text-sm text-gray-600 dark:border-gray-800 dark:text-gray-400">
              <button
                type="button"
                disabled={query.page <= 1}
                onClick={(event) => turnPage(event, query.page - 1)}
                className="text-brand-600 dark:text-brand-400 min-h-9 rounded px-2 disabled:opacity-40"
              >
                {t("previous")}
              </button>
              <span>
                {t("page", { page: query.page, total: current.lastPage })}
              </span>
              <button
                type="button"
                disabled={query.page >= current.lastPage}
                onClick={(event) => turnPage(event, query.page + 1)}
                className="text-brand-600 dark:text-brand-400 min-h-9 rounded px-2 disabled:opacity-40"
              >
                {t("next")}
              </button>
            </div>
          )}
        </ComboboxOptions>
      </Combobox>
      {clearable && value !== null && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(null)}
          className="text-brand-600 dark:text-brand-400 min-h-9 text-xs font-medium disabled:opacity-50"
        >
          {t("clear")}
        </button>
      )}
      {hint && (
        <p
          id={`${id}-hint`}
          className="text-xs text-gray-500 dark:text-gray-400"
        >
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-error-600 dark:text-error-400 text-xs"
        >
          {error}
        </p>
      )}
    </div>
  );
}
