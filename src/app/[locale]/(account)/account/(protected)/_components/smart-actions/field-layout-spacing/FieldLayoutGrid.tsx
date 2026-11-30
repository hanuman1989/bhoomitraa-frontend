"use client";
import { useRef, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { GridIcon } from "@/icons";
import type { FieldLayoutOption } from "@/types/account/cropTimeline";
import FieldLayoutCard from "./FieldLayoutCard";

const arrowSteps: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/**
 * The layout cards as one radio group, then the More Layouts tile: one card a
 * row on phones, two on tablets, three on wide screens, so the admin's long
 * layout titles stay readable. Arrow keys move to and pick the next layout the
 * farmer can choose.
 */
export default function FieldLayoutGrid({
  cards,
  choice,
  labelledBy,
  disabled,
  onChoose,
  onMore,
}: {
  cards: FieldLayoutOption[];
  choice: number | null;
  labelledBy: string;
  disabled: boolean;
  onChoose: (layoutId: number) => void;
  /** Opens More Layouts; without it the tile is hidden. */
  onMore?: () => void;
}) {
  const t = useTranslations("farmerCropTimeline.smartActions.fieldLayout");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const choosable = cards.flatMap((card, index) =>
    card.is_available ? [index] : [],
  );
  const chosenIndex = cards.findIndex(
    (card) => card.id === choice && card.is_available,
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
    onChoose(cards[next].id);
    buttons.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {cards.map((card, index) => (
        <FieldLayoutCard
          key={card.id}
          layout={card}
          selected={card.id === choice}
          disabled={disabled}
          tabIndex={index === tabStop ? 0 : -1}
          buttonRef={(element) => {
            buttons.current[index] = element;
          }}
          onChoose={() => onChoose(card.id)}
          onKeyDown={(event) => moveFocus(event, index)}
        />
      ))}
      {onMore && (
        <button
          type="button"
          disabled={disabled}
          onClick={onMore}
          className="focus-visible:outline-success-600 border-success-200 bg-success-25 hover:border-success-400 dark:border-success-800 dark:bg-success-950 dark:hover:border-success-600 flex h-full w-full gap-3 rounded-2xl border-2 p-2 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 max-sm:items-center sm:flex-col"
        >
          <span className="bg-success-50 text-success-700 dark:bg-success-900 dark:text-success-300 flex shrink-0 items-center justify-center rounded-xl max-sm:aspect-4/3 max-sm:w-28 sm:aspect-video sm:w-full">
            <GridIcon aria-hidden="true" className="size-10" />
          </span>
          <span className="block min-w-0 flex-1 sm:px-2 sm:pb-2">
            <span className="block text-base font-bold text-gray-900 dark:text-white">
              {t("moreLayouts")}
            </span>
            <span className="block text-sm text-gray-600 dark:text-gray-300">
              {t("viewAll")}
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
