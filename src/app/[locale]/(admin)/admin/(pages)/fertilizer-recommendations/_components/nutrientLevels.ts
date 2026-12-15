import type {
  FertilizerRecommendationConfiguration,
  NutrientGroup,
  NutrientSoilTest,
  RecommendationNutrient,
  RecommendationNutrientFormRow,
  StaleRow,
} from "@/types/admin/fertilizerRecommendation";
import type { SoilTestStatusName } from "@/types/admin/soilTestStandard";

/** A decimal ≥ 0 with at most four places, as the backend stores it. */
export function validQuantity(value: string) {
  return /^\d+(?:\.\d{1,4})?$/.test(value) && Number(value) <= 9999999999.9999;
}

/** The name in the interface language, else English. */
export function levelName(name: SoilTestStatusName, locale: string) {
  return name[locale] ?? name.en ?? "";
}

/**
 * A nutrient's soil-test levels. On edit the saved group wins, because it
 * matches the saved rows; a nutrient added on edit uses the configuration.
 */
export function soilTestFor(
  configuration: FertilizerRecommendationConfiguration,
  groups: NutrientGroup[],
  nutrientCode: string,
): NutrientSoilTest | null {
  return (
    groups.find((group) => group.nutrient_code === nutrientCode)?.soil_test ??
    configuration.resolved_standard_by_nutrient[nutrientCode]?.soil_test ??
    null
  );
}

/** Saved rows that a save keeps: General and the soil-test rows that are not stale. */
function keptRows(group: NutrientGroup) {
  return [group.general, ...group.soil_test_rows].filter(
    (row): row is RecommendationNutrient => row !== null && !row.stale,
  );
}

export function staleRows(group: NutrientGroup | undefined): StaleRow[] {
  return (group?.soil_test_rows ?? []).filter(
    (row): row is StaleRow => row.stale,
  );
}

/** The kept rows when they use more than one unit or area unit; otherwise none. */
export function mixedUnitRows(group: NutrientGroup | undefined) {
  if (!group) return [];
  const rows = keptRows(group);
  const pairs = new Set(
    rows.map((row) => `${row.unit_code}/${row.area_unit_code}`),
  );
  return pairs.size > 1 ? rows : [];
}

/**
 * One form row per saved nutrient: General and an entry for every current
 * level, filled from its saved row. Stale rows stay out, so a save drops them.
 * The unit pair is the General row's, else the first saved row's.
 */
export function formRows(
  groups: NutrientGroup[],
): RecommendationNutrientFormRow[] {
  return groups.map((group) => {
    const kept = keptRows(group);
    const units = group.general ?? kept[0] ?? group.soil_test_rows[0];
    return {
      nutrient_code: group.nutrient_code,
      quantities: {
        general: group.general?.recommended_quantity ?? "",
        ...Object.fromEntries(
          group.levels.map((level) => [
            level.status_code,
            kept.find((row) => row.soil_status === level.status_code)
              ?.recommended_quantity ?? "",
          ]),
        ),
      },
      unit_code: units?.unit_code ?? "",
      area_unit_code: units?.area_unit_code ?? "",
      units_checked: false,
    };
  });
}

/** Empty quantities for a nutrient: General and each of its levels. */
export function emptyQuantities(soilTest: NutrientSoilTest | null) {
  return {
    general: "",
    ...Object.fromEntries(
      (soilTest?.levels ?? []).map((level) => [level.status_code, ""]),
    ),
  };
}

/** How many levels hold a valid quantity, out of how many, and whether General does. */
export function levelCoverage(
  quantities: Record<string, string>,
  soilTest: NutrientSoilTest | null,
) {
  const levels = soilTest?.levels ?? [];
  return {
    filled: levels.filter((level) =>
      validQuantity(quantities[level.status_code] ?? ""),
    ).length,
    total: levels.length,
    general: validQuantity(quantities.general ?? ""),
  };
}
