"use client";

import { useEffect } from "react";

export default function PwaRegistry() {
  useEffect(() => {
    try {
      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker
          .register("/sw.js")
          .then((reg) => {
            reg.update().catch(() => {});
          })
          .catch((err) => {
            console.log("SW registration failed:", err);
          });
      }
    } catch {
      // Ignore if browser restricts service workers (e.g. private mode / webview)
    }
  }, []);

  return null;
}
