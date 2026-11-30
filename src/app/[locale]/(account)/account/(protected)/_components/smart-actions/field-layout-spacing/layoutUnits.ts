/**
 * The API stores distances in metres; the form shows them in the field's
 * `display_unit`. Only centimetres differ (×100). Results are rounded so float
 * noise never shows: 0.225 m → 22.5 cm and back.
 */
const perMetre: Record<string, number> = { cm: 100 };

function rounded(value: number, places: number): number {
  return Number(value.toFixed(places));
}

/** Metres (or a count) in the display unit, e.g. 0.225 → 22.5 for "cm". */
export function toDisplay(value: number, displayUnit: string | null): number {
  return rounded(value * (perMetre[displayUnit ?? ""] ?? 1), 4);
}

/** A display value back in metres (or a count), e.g. 22.5 "cm" → 0.225. */
export function toCanonical(value: number, displayUnit: string | null): number {
  return rounded(value / (perMetre[displayUnit ?? ""] ?? 1), 6);
}
