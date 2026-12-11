"use client";

import { useEffect } from "react";

/**
 * MobileScrollLock
 * - Smoothly translates 2-finger touch swipes on mobile into vertical container scrolling
 *   without snapping or overriding single-finger native scroll momentum.
 */
export default function MobileScrollLock() {
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      return;
    }

    let twoFingerStartY: number | null = null;
    let targetScrollContainer: HTMLElement | null = null;

    const findScrollableParent = (el: HTMLElement | null): HTMLElement | null => {
      let current = el;
      while (current && current !== document.body && current !== document.documentElement) {
        const style = window.getComputedStyle(current);
        const overflowY = style.overflowY;
        if (
          (overflowY === "auto" || overflowY === "scroll") &&
          current.scrollHeight > current.clientHeight
        ) {
          return current;
        }
        current = current.parentElement;
      }
      return (
        document.querySelector<HTMLElement>(".overflow-y-auto") ||
        document.querySelector<HTMLElement>("main")
      );
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        twoFingerStartY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        targetScrollContainer = findScrollableParent(e.target as HTMLElement);
      } else {
        twoFingerStartY = null;
        targetScrollContainer = null;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && twoFingerStartY !== null) {
        if (e.cancelable) {
          e.preventDefault();
        }
        const currentY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        const deltaY = twoFingerStartY - currentY;
        if (targetScrollContainer) {
          targetScrollContainer.scrollTop += deltaY;
        }
        twoFingerStartY = currentY;
      }
    };

    const handleTouchEnd = () => {
      twoFingerStartY = null;
      targetScrollContainer = null;
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, []);

  return null;
}
