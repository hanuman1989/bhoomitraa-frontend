"use client";

import { useEffect, useRef } from "react";
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { useTranslations } from "next-intl";
import { ChevronDownIcon } from "@/icons";
import Badge from "@/components/admin/ui/badge/Badge";
import type { TemplateNamedRelation } from "@/types/admin/cropActivityTemplate";

/** One accessible popover for varieties, seasons and districts, using listing data. */
export default function RecommendationApplicability({
  scope,
  items,
  label,
  allLabel,
}: {
  scope: "all" | "specific";
  items: TemplateNamedRelation[];
  label: string;
  allLabel: string;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function cancelClose() {
    if (timer.current) clearTimeout(timer.current);
  }
  if (scope === "all") return <Badge color="light">{allLabel}</Badge>;
  if (items.length <= 1)
    return <Badge color="light">{items[0]?.name ?? t("notAvailable")}</Badge>;
  return (
    <Popover>
      {({ open, close }) => (
        <>
          <PopoverButton
            ref={button}
            onPointerEnter={(event) => {
              cancelClose();
              if (event.pointerType === "mouse" && !open)
                button.current?.click();
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse")
                timer.current = setTimeout(() => close(), 180);
            }}
            onFocus={(event) => {
              cancelClose();
              if (!open && event.currentTarget.matches(":focus-visible"))
                button.current?.click();
            }}
            className="bg-brand-50 text-brand-700 focus-visible:outline-brand-500 dark:bg-brand-500/10 dark:text-brand-300 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium focus-visible:outline-2"
          >
            <span className="max-w-28 truncate">
              {items[0].name ?? t("notAvailable")}
            </span>
            <span>+{items.length - 1}</span>
            <ChevronDownIcon aria-hidden="true" className="size-3.5" />
            <span className="sr-only">
              {t("applicabilityNames", { label, count: items.length })}
            </span>
          </PopoverButton>
          <PopoverPanel
            anchor="bottom start"
            portal
            onPointerEnter={cancelClose}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse")
                timer.current = setTimeout(() => close(), 180);
            }}
            className="shadow-theme-lg z-99999 w-64 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900"
          >
            <p className="mb-3 border-b border-gray-100 pb-2 text-sm font-semibold text-gray-900 dark:border-gray-800 dark:text-white">
              {t("applicabilityNames", { label, count: items.length })}
            </p>
            <ul className="custom-scrollbar max-h-60 space-y-2 overflow-y-auto text-sm text-gray-700 dark:text-gray-300">
              {items.map((item) => (
                <li key={item.id} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="bg-brand-500 mt-2 size-1.5 shrink-0 rounded-full"
                  />
                  {item.name ?? t("notAvailable")}
                </li>
              ))}
            </ul>
          </PopoverPanel>
        </>
      )}
    </Popover>
  );
}
