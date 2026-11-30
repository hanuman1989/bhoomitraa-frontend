"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CheckLineIcon, GridIcon } from "@/icons";
import type { FieldLayoutOption } from "@/types/account/cropTimeline";
import { cropButton, cropPrimary } from "../../../../crops/_components/CropUi";
import FieldLayoutMoreList from "../../../../_components/smart-actions/field-layout-spacing/FieldLayoutMoreList";
import TimelineDialogShell from "../../TimelineDialogShell";

const footerButton = "min-h-11 flex-1 sm:flex-none";

/**
 * Every layout, searchable, above the Field Layout dialog. Select applies the
 * picked row like a card click; nothing is saved. Cancel keeps the current
 * choice, and focus returns to the More Layouts tile.
 */
export default function FieldLayoutMoreDialog({
  layouts,
  choice,
  onSelect,
  onClose,
}: {
  layouts: FieldLayoutOption[];
  choice: number | null;
  onSelect: (layoutId: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(choice);
  return (
    <TimelineDialogShell
      title={t("moreTitle")}
      subtitle={t("moreSubtitle")}
      icon={
        <span className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 flex size-10 shrink-0 items-center justify-center rounded-xl">
          <GridIcon aria-hidden="true" className="size-5" />
        </span>
      }
      size="list"
      onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className={`${cropButton} ${footerButton}`}
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            disabled={picked === null}
            onClick={() => {
              if (picked !== null) onSelect(picked);
            }}
            className={`${cropPrimary} ${footerButton}`}
          >
            {t("selectLayout")}
            <CheckLineIcon aria-hidden="true" className="size-4" />
          </button>
        </div>
      }
    >
      <FieldLayoutMoreList
        layouts={layouts}
        query={query}
        choice={picked}
        onQuery={setQuery}
        onChoose={setPicked}
      />
    </TimelineDialogShell>
  );
}
