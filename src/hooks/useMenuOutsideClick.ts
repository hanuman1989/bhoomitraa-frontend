import { useEffect, type RefObject } from "react";

/** Explicitly dismisses a portaled menu when a pointer starts outside it. */
export function useMenuOutsideClick(
  open: boolean,
  close: () => void,
  buttonRef: RefObject<HTMLElement | null>,
  itemsRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      const path = event.composedPath();
      const target = event.target;
      if (
        (buttonRef.current &&
          (buttonRef.current.contains(target as Node) ||
            path.includes(buttonRef.current))) ||
        (itemsRef.current &&
          (itemsRef.current.contains(target as Node) ||
            path.includes(itemsRef.current)))
      ) {
        return;
      }
      close();
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [open, close, buttonRef, itemsRef]);
}
