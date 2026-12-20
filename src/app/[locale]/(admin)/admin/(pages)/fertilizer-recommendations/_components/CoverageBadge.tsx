import { useTranslations } from "next-intl";
import Badge from "@/components/admin/ui/badge/Badge";
import type { Coverage } from "./recommendationForm";

/** "Quantity missing", "General only" or "General + 2/3", from the live form. */
export default function CoverageBadge({ coverage }: { coverage: Coverage }) {
  const t = useTranslations("fertilizerRecommendations.coverage");
  if (coverage.kind === "missing")
    return (
      <Badge size="sm" color="error">
        {t("missing")}
      </Badge>
    );
  if (coverage.kind === "generalOnly")
    return (
      <Badge size="sm" color="light">
        {t("generalOnly")}
      </Badge>
    );
  return (
    <Badge
      size="sm"
      color={coverage.filled === coverage.total ? "success" : "warning"}
    >
      {t("generalPlus", { filled: coverage.filled, total: coverage.total })}
    </Badge>
  );
}
