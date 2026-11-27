"use client";

import { useEffect, useRef } from "react";

/** Statement whose words light up one by one as it scrolls through the middle of the screen (scrubbed, not timed). */
export default function ScrollWords({ text, accent = [] }: { text: string; accent?: string[] }) {
  const root = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = root.current!;
    const words = [...el.querySelectorAll<HTMLElement>("span[data-w]")];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      words.forEach((w) => w.classList.add("on"));
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), H = window.innerHeight;
      // 0 when the block's top reaches 85% of the screen, 1 when its bottom reaches 45%
      const p = Math.min(1, Math.max(0, (H * 0.85 - r.top) / (r.height + H * 0.4)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("on", i < n));
    };
    const onScroll = () => (raf ||= requestAnimationFrame(update));
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <p className="g-words" ref={root}>
      <span className="g-sr">{text}</span>
      {/* words are drawn from data-w (CSS ::before): decorative copies, so dimmed words are not read twice or flagged as low-contrast text */}
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden data-w={w} className={accent.some((a) => w.toLowerCase().startsWith(a)) ? "ac" : undefined} />
      ))}
    </p>
  );
}
