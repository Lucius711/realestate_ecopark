"use client";

import { useEffect, useRef } from "react";

/** Counts 0 → value once it scrolls into view. Non-numeric values ("400+") render as-is. */
export default function CountUp({ value }: { value: number | string }) {
  const el = useRef<HTMLElement>(null);
  useEffect(() => {
    const b = el.current;
    if (!b || typeof value !== "number" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / 1400);
        b.textContent = String(Math.round(value * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    io.observe(b);
    return () => io.disconnect();
  }, [value]);
  return <b ref={el}>{value}</b>;
}
