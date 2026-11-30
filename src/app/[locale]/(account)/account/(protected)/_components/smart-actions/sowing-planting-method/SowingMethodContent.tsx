"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { SowingMethodSmartAction } from "@/types/account/cropTimeline";
import { CropNotice } from "../../../crops/_components/CropUi";
import SowingMethodDetails from "./SowingMethodDetails";
import SowingMethodGrid from "./SowingMethodGrid";
import SowingMethodInfo from "./SowingMethodInfo";
import { gridMethods, methodByCode } from "./sowingMethods";

/**
 * The picker (question, method cards, the chosen method's info) or, after
 * "Full details", the details of the chosen method. The choice itself lives
 * with the caller, so switching views never changes it.
 */
export default function SowingMethodContent({
  data,
  choice,
  readOnly,
  busy,
  onChoose,
  onMore,
}: {
  data: SowingMethodSmartAction;
  choice: string | null;
  /** The crop is completed or cancelled: the saved method can only be viewed. */
  readOnly: boolean;
  busy: boolean;
  onChoose: (code: string) => void;
  onMore: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.sowingMethod");
  // "back": the picker again after the details view.
  const [view, setView] = useState<"picker" | "details" | "back">("picker");
  const chosen = methodByCode(data, choice);

  if (view === "details" && chosen)
    return (
      <SowingMethodDetails method={chosen} onBack={() => setView("back")} />
    );

  const cards = gridMethods(data.methods, chosen);
  if (cards.length === 0) return <CropNotice>{t("empty")}</CropNotice>;
  const hasMore = data.methods.some(
    (method) => !cards.some((card) => card.code === method.code),
  );

  return (
    <section aria-labelledby="sowing-method-question" className="space-y-4">
      <div>
        <h3
          id="sowing-method-question"
          className="text-xl font-bold text-gray-950 dark:text-white"
        >
          {t("question")}
        </h3>
        <p className="text-base text-gray-500 dark:text-gray-400">
          {t("questionOther")}
        </p>
      </div>
      <SowingMethodGrid
        cards={cards}
        choice={choice}
        labelledBy="sowing-method-question"
        disabled={readOnly || busy}
        onChoose={onChoose}
        onMore={hasMore && !readOnly ? onMore : undefined}
      />
      {chosen ? (
        <SowingMethodInfo
          method={chosen}
          focusDetails={view === "back"}
          onDetails={() => setView("details")}
        />
      ) : (
        readOnly && <CropNotice>{t("noneSaved")}</CropNotice>
      )}
    </section>
  );
}
