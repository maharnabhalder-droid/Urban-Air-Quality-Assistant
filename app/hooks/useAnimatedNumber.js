/** Custom hook animating a numeric display value using requestAnimationFrame. */

import { useEffect, useState } from "react";

/**
 * Smoothly count up to targetValue unless reduced motion or low-bandwidth mode is active.
 * @param {number | null} targetValue
 * @param {boolean} [lowBandwidth]
 * @returns {number | null}
 */
export function useAnimatedNumber(targetValue, lowBandwidth = false) {
  const [displayValue, setDisplayValue] = useState(null);

  useEffect(() => {
    if (targetValue == null) {
      setDisplayValue(null);
      return undefined;
    }

    const target = Math.max(0, Math.round(targetValue));
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (lowBandwidth || prefersReduced) {
      setDisplayValue(target);
      return undefined;
    }

    let rafId = 0;
    const durationMs = 750;
    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetValue, lowBandwidth]);

  return displayValue;
}
