"use client";
import { useEffect, useState } from "react";
import { useReportText } from "./soilReportText";

/**
 * Listen: reads a text aloud with the browser's voice, in the report's
 * language (`hi-IN` or `en-IN`). A second press stops it, and it stops when
 * the screen closes. `supported` is false where the browser cannot speak, so
 * the button is hidden there.
 */
export function useListen() {
  const { hindi } = useReportText();
  const [supported] = useState(
    () => typeof window !== "undefined" && "speechSynthesis" in window,
  );
  const [speaking, setSpeaking] = useState(false);
  useEffect(
    () => () => {
      if (supported) window.speechSynthesis.cancel();
    },
    [supported],
  );

  function toggle(text: string) {
    if (!supported) return;
    window.speechSynthesis.cancel();
    if (speaking || !text) {
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = hindi ? "hi-IN" : "en-IN";
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  return { supported, speaking, toggle };
}
