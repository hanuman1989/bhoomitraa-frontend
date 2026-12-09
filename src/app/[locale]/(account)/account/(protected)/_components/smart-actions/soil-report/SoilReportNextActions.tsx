"use client";
import { useId } from "react";
import { useTranslations } from "next-intl";
import Tooltip from "@/components/common/Tooltip";
import { FlaskConicalIcon, RefreshIcon } from "@/icons";
import type {
  SoilReportNextActionsSection,
  SoilReportText,
} from "@/types/account/cropTimeline";
import { cropButton, cropPrimary } from "../../../crops/_components/CropUi";
import { useReportText } from "./soilReportText";

const button = "min-h-12 max-sm:w-full";

/**
 * Section 7, the next actions the API offers: Add soil test (optional) or
 * Review soil test, Do / New assessment, Update report (a saved report;
 * highlighted when there is new information) or Refresh (a live report),
 * and the Ask-an-expert line. A button without its handler is left out.
 */
export default function SoilReportNextActions({
  section,
  live,
  updateHint,
  onOpenSoilTest,
  onNewAssessment,
  onUpdateReport,
  onRefresh,
}: {
  section: SoilReportNextActionsSection;
  /** A live report is refreshed, never updated. */
  live: boolean;
  updateHint: SoilReportText;
  onOpenSoilTest?: () => void;
  onNewAssessment?: () => void;
  onUpdateReport?: () => void;
  onRefresh?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.soilReport");
  const text = useReportText();
  const hintId = useId();
  const actions = section.actions.filter((action) => action.available);
  const expert = actions.find((action) => action.key === "ask_expert");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => {
          switch (action.key) {
            case "add_soil_test":
            case "review_soil_test":
              return (
                onOpenSoilTest && (
                  <button
                    key={action.key}
                    type="button"
                    onClick={onOpenSoilTest}
                    className={`${cropButton} ${button}`}
                  >
                    <FlaskConicalIcon aria-hidden="true" className="size-5" />
                    {text.main(action.label)}
                  </button>
                )
              );
            case "new_assessment":
              return (
                onNewAssessment && (
                  <button
                    key={action.key}
                    type="button"
                    onClick={onNewAssessment}
                    className={`${cropButton} ${button}`}
                  >
                    {text.main(action.label)}
                  </button>
                )
              );
            case "update_report":
              return (
                !live &&
                onUpdateReport && (
                  <Tooltip
                    key={action.key}
                    id={hintId}
                    side="top"
                    content={text.main(updateHint)}
                    className="max-sm:w-full"
                  >
                    <button
                      type="button"
                      aria-describedby={hintId}
                      onClick={onUpdateReport}
                      className={`${action.highlight ? cropPrimary : cropButton} ${button}`}
                    >
                      <RefreshIcon aria-hidden="true" className="size-4" />
                      {text.main(action.label)}
                    </button>
                  </Tooltip>
                )
              );
            default:
              return null;
          }
        })}
        {live && onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className={`${cropButton} ${button}`}
          >
            <RefreshIcon aria-hidden="true" className="size-4" />
            {t("refresh")}
          </button>
        )}
      </div>
      {expert && (
        <p className="text-gray-700 dark:text-gray-200">
          {text.main(expert.label)}
        </p>
      )}
    </div>
  );
}
