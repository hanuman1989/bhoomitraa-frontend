import type {
  SowingMethodOption,
  SowingMethodSmartAction,
} from "@/types/account/cropTimeline";

/** Method cards in the grid; More Methods is the tile after them. */
export const GRID_CARDS = 5;

/**
 * The method with this code. The saved method comes from `selected`, which
 * says whether it can still be chosen; any other method comes from the list.
 */
export function methodByCode(
  data: SowingMethodSmartAction,
  code: string | null,
): SowingMethodOption | null {
  if (code === null) return null;
  if (data.selected?.code === code) return data.selected;
  return data.methods.find((method) => method.code === code) ?? null;
}

/**
 * The cards in the grid: the first five methods the farmer can choose, in API
 * order. A chosen method outside them takes the fifth place, so the choice is
 * always in view.
 */
export function gridMethods(
  methods: SowingMethodOption[],
  chosen: SowingMethodOption | null,
): SowingMethodOption[] {
  const cards = methods
    .filter((method) => method.available)
    .slice(0, GRID_CARDS);
  if (!chosen || cards.some((card) => card.code === chosen.code)) return cards;
  return [...cards.slice(0, GRID_CARDS - 1), chosen];
}

/** Whether the method has any text or photo for the details view. */
export function hasDetails(method: SowingMethodOption): boolean {
  const { images, ...texts } = method.details;
  return images.length > 0 || Object.values(texts).some((text) => text?.trim());
}
