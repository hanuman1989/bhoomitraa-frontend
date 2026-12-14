"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";
import { useModal } from "@/hooks/useModal";

/**
 * Asks before leaving a form with unsaved changes: the Cancel button, links on
 * the page and closing the tab. Same behaviour as the Soil Treatment form.
 */
export function useLeaveGuard(dirty: boolean) {
  const router = useRouter(),
    { isOpen, openModal, closeModal } = useModal();
  const target = useRef("");

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    function followLink(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download")
      )
        return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      target.current = `${url.pathname}${url.search}${url.hash}`;
      openModal();
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", followLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", followLink, true);
    };
  }, [dirty, openModal]);

  return {
    confirming: isOpen,
    leave(href: string) {
      if (!dirty) return router.push(href);
      target.current = href;
      openModal();
    },
    stay: closeModal,
    discard() {
      closeModal();
      router.push(target.current);
    },
  };
}
