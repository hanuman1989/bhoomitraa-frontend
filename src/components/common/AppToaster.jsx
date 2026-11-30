"use client";

import { Toaster } from "react-hot-toast";

/**
 * Toasts sit on the theme's top layer (z-999999), above dialogs (z-99999), so a
 * save made in a dialog that stays open, such as a smart action, still shows
 * its message.
 */
export default function AppToaster() {
  return (
    <Toaster
      position="bottom-center"
      containerStyle={{ zIndex: 999999 }}
      toastOptions={{
        success: { style: { background: "green", color: "#FFF" } },
        error: { style: { background: "red", color: "#FFF" } },
      }}
    />
  );
}
