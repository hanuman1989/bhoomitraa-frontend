import { useTranslations } from "next-intl";
import Badge from "@/components/admin/ui/badge/Badge";
import type { CropSeason } from "@/types/admin/crop";

/** A crop's seasons in API order; inactive ones are muted, and none shows "Not set". */
export default function CropSeasonBadges({
  seasons,
}: {
  seasons: CropSeason[];
}) {
  const t = useTranslations("crops");
  if (seasons.length === 0)
    return (
      <Badge size="sm" color="light">
        {t("seasonsNotSet")}
      </Badge>
    );
  return (
    <ul className="flex flex-wrap gap-1.5">
      {seasons.map((season) => (
        <li key={season.id}>
          <Badge size="sm" color={season.is_active ? "info" : "light"}>
            {season.is_active
              ? (season.name ?? season.slug)
              : t("seasonInactive", { name: season.name ?? season.slug })}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
