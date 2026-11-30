"use client";
import { useRef, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { GridIcon } from "@/icons";
import type { SowingMethodOption } from "@/types/account/cropTimeline";
import SowingMethodCard from "./SowingMethodCard";

const arrowSteps: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/**
 * The method cards as one radio group, then the More Methods tile: two columns
 * on phones, all six tiles in one row on wide screens. Arrow keys move to and
 * choose the next method the farmer can choose.
 */
export default function SowingMethodGrid({
  cards,
  choice,
  labelledBy,
  disabled,
  onChoose,
  onMore,
}: {
  cards: SowingMethodOption[];
  choice: string | null;
  labelledBy: string;
  disabled: boolean;
  onChoose: (code: string) => void;
  /** Opens More Methods; without it the tile is hidden. */
  onMore?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.sowingMethod");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const choosable = cards.flatMap((card, index) =>
    card.available ? [index] : [],
  );
  const chosenIndex = cards.findIndex(
    (card) => card.code === choice && card.available,
  );
  // One tab stop in the group: the chosen card, or the first one.
  const tabStop = chosenIndex >= 0 ? chosenIndex : choosable[0];

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = arrowSteps[event.key];
    if (!step || choosable.length === 0) return;
    event.preventDefault();
    const position = choosable.indexOf(index);
    const next =
      choosable[(position + step + choosable.length) % choosable.length];
    onChoose(cards[next].code);
    buttons.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
    >
      {cards.map((card, index) => (
        <SowingMethodCard
          key={card.code}
          method={card}
          selected={card.code === choice}
          disabled={disabled}
          tabIndex={index === tabStop ? 0 : -1}
          buttonRef={(element) => {
            buttons.current[index] = element;
          }}
          onChoose={() => onChoose(card.code)}
          onKeyDown={(event) => moveFocus(event, index)}
        />
      ))}
      {onMore && (
        <button
          type="button"
          disabled={disabled}
          onClick={onMore}
          className="focus-visible:outline-success-600 border-success-200 bg-success-25 hover:border-success-400 dark:border-success-800 dark:bg-success-950 dark:hover:border-success-600 flex h-full w-full flex-col gap-2 rounded-2xl border-2 p-2 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="bg-success-50 text-success-700 dark:bg-success-900 dark:text-success-300 flex aspect-4/3 w-full items-center justify-center rounded-xl">
            <GridIcon aria-hidden="true" className="size-10" />
          </span>
          <span className="block px-1 pb-1">
            <span className="block font-bold text-gray-900 dark:text-white">
              {t("moreMethods")}
            </span>
            <span className="block text-sm text-gray-600 dark:text-gray-300">
              {t("moreOther")}
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
