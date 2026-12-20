import type { CropSeason } from "@/types/admin/crop";

/** Season selections are sets: order never counts as a change. */
export function sameSeasonSelection(
  first: readonly number[],
  second: readonly number[],
): boolean {
  const ids = new Set(first);
  return ids.size === new Set(second).size && second.every((id) => ids.has(id));
}

/**
 * The `season_ids` to send. Create always sends the selection (possibly empty).
 * Edit sends it only when it changed, so unrelated edits never meet season rules.
 */
export function seasonIdsToSend(
  loaded: readonly number[] | null,
  selected: readonly number[],
): number[] | undefined {
  if (loaded !== null && sameSeasonSelection(loaded, selected))
    return undefined;
  return [...selected];
}

const collator = new Intl.Collator(undefined, { sensitivity: "base" });

/**
 * Active options plus the crop's mapped seasons the options call leaves out (inactive
 * ones), in Season Master order: name, then ID.
 */
export function mergeSeasonOptions(
  options: readonly CropSeason[],
  mapped: readonly CropSeason[],
): CropSeason[] {
  const ids = new Set(options.map(({ id }) => id));
  return [...options, ...mapped.filter(({ id }) => !ids.has(id))].sort(
    (first, second) =>
      collator.compare(first.name ?? first.slug, second.name ?? second.slug) ||
      first.id - second.id,
  );
}

/**
 * Client hint only (Laravel decides): an active crop needs an active season. It is
 * skipped when an already active crop keeps its seasons unchanged, because the
 * backend never checks seasons that are not sent unless the crop is being activated.
 */
export function missingActiveSeason({
  active,
  selected,
  seasons,
  loaded,
  wasActive,
}: {
  active: boolean;
  selected: readonly number[];
  seasons: readonly CropSeason[];
  loaded: readonly number[] | null;
  wasActive: boolean;
}): boolean {
  if (!active) return false;
  if (wasActive && loaded !== null && sameSeasonSelection(loaded, selected))
    return false;
  return !selected.some(
    (id) => seasons.find((season) => season.id === id)?.is_active,
  );
}

/** Backend errors under `season_ids` or `season_ids.N`, all shown on the field. */
export function seasonErrorMessages(
  errors: Record<string, string[]> | undefined,
): string[] {
  return Object.entries(errors ?? {})
    .filter(([field]) => /^season_ids(\.\d+)?$/.test(field))
    .flatMap(([, messages]) => messages);
}
