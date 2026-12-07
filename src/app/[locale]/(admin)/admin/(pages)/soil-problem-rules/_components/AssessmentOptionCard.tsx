"use client";

import { useTranslations } from "next-intl";
import ImagePreview from "@/components/common/ImagePreview";
import Badge from "@/components/admin/ui/badge/Badge";
import { CheckLineIcon } from "@/icons";
import { cn } from "@/utils";
import type { BuilderOption } from "@/types/admin/soilProblemRule";

export default function AssessmentOptionCard({
  option,
  selected,
  onToggle,
}: {
  option: BuilderOption;
  selected: boolean;
  onToggle: (id: number) => void;
}) {
  const t = useTranslations("soilProblemRules.build");
  const unavailable = option.is_special || !option.is_active;
  const name = option.name ?? option.key;
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={unavailable}
      onClick={() => onToggle(option.id)}
      className={cn(
        "focus-visible:outline-brand-500 relative flex flex-col items-center gap-1 rounded-xl border bg-white p-2 pb-3 text-center transition focus-visible:outline-2 dark:bg-gray-900",
        selected
          ? "border-brand-500 ring-brand-500/20 ring-3"
          : "hover:border-brand-300 border-gray-200 dark:border-gray-800",
        unavailable && "cursor-not-allowed opacity-50 hover:border-gray-200",
      )}
    >
      {selected && (
        <span className="bg-brand-500 absolute end-1.5 top-1.5 z-1 flex size-6 items-center justify-center rounded-full text-white">
          <CheckLineIcon aria-hidden="true" className="size-4" />
        </span>
      )}
      <ImagePreview
        src={option.image_url ?? ""}
        alt=""
        width={128}
        height={64}
        className="mb-1 h-16 w-full rounded-lg object-cover"
      />
      <span
        lang="en"
        className="text-sm font-semibold text-gray-900 dark:text-white"
      >
        {name}
      </span>
      {option.name_hi && (
        <span lang="hi" className="text-xs text-gray-500 dark:text-gray-400">
          {option.name_hi}
        </span>
      )}
      <span className="mt-1">
        <Badge
          size="sm"
          color={
            option.is_special
              ? "light"
              : !option.is_active
                ? "error"
                : option.rule_count
                  ? "success"
                  : "warning"
          }
        >
          {option.is_special
            ? t("notEvidence")
            : !option.is_active
              ? t("inactive")
              : option.rule_count
                ? t("inRules", { count: option.rule_count })
                : t("unused")}
        </Badge>
      </span>
    </button>
  );
}
