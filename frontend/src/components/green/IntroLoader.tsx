"use client";

import { useEffect, useRef } from "react";

const KEY = "g-intro-seen";
// Real Ecopark photos; the last one matches the hero, so the expanding frame lands on the same scene.
const REEL = ["/images/aerial-park.webp", "/images/flower-bridge.webp", "/images/evening-street.webp", "/images/forest-rays.webp", "/images/sunset-road.webp", "/images/morning-jog.webp", "/images/towers-bougainvillea.webp"];
const LEFT = "Nguyễn Hồng";
const RIGHT = "Tuấn";

/**
 * First-visit intro in the award-site "image reel → hero" style (no percentage):
 * 1. the name rises letter by letter around a small rounded frame in which Ecopark photos flick by;
 * 2. the reel keeps cycling until fonts and first-screen images are ready (a hairline under the frame fills meanwhile);
 * 3. the reel slows and lands on the hero scene, the name parts slide away and the frame expands to full screen,
 *    then the panel fades so the hero entrance (ECOPARK word, card, nav) plays on top of the same picture.
 * Skipped on repeat visits in the same tab session and for reduced motion (inline script before first paint).
 * Fail-safe: if JS never runs, CSS fades the panel after 8 s and the inline script unlocks scrolling.
 */
export default function IntroLoader() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    const html = document.documentElement;
    const end = () => {
      html.classList.remove("g-loading");
      if (el) el.style.display = "none";
    };
    if (!el || html.classList.contains("g-intro-skip")) return end();
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}

    const frame = el.querySelector(".g-ld-frame") as HTMLElement;
    const imgs = [...frame.querySelectorAll("img")];
    const line = el.querySelector(".g-ld-line i") as HTMLElement;
    const left = el.querySelector(".g-ld-l") as HTMLElement;
    const right = el.querySelector(".g-ld-r") as HTMLElement;
    const meta = [...el.querySelectorAll<HTMLElement>(".g-ld-meta")];

    let ready = false;
    const pageImgs = [...document.images].filter((i) => !frame.contains(i) && i.getBoundingClientRect().top < window.innerHeight && !i.complete);
    Promise.all([document.fonts?.ready, ...imgs.map((i) => i.decode().catch(() => {})), ...pageImgs.map((i) => new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 4000))))]).then(() => (ready = true));

    // reel: fast flicker, slowing down on the way out; always ends on the last (hero) image
    const t0 = performance.now(), MIN = 1900, MAX = 5000;
    let i = 0, timer = 0, finishing = false;
    const show = (k: number) => imgs.forEach((im, j) => im.classList.toggle("on", j === k));
    const step = () => {
      const t = performance.now() - t0;
      line.style.transform = `scaleX(${Math.min(ready ? 1 : 0.85, t / MIN)})`;
      if (!finishing && (ready || t > MAX) && t > MIN) finishing = true;
      if (finishing) {
        // two slower beats, then land on the hero image
        if (i < imgs.length - 1) {
          i = imgs.length - 2 + (i === imgs.length - 2 ? 1 : 0);
          show(i);
          timer = window.setTimeout(step, i === imgs.length - 1 ? 520 : 300);
          return;
        }
        return void expand();
      }
      i = (i + 1) % (imgs.length - 1); // the hero image is kept for the landing
      show(i);
      timer = window.setTimeout(step, 150);
    };
    show(0);
    timer = window.setTimeout(step, 420);

    const expand = () => {
      line.parentElement!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
      meta.forEach((m) => m.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(10px)" }], { duration: 400, fill: "forwards" }));
      const ease = "cubic-bezier(.76,0,.24,1)";
      left.animate([{ transform: "none" }, { transform: "translateX(-60vw)" }], { duration: 1100, easing: ease, fill: "forwards" });
      right.animate([{ transform: "none" }, { transform: "translateX(60vw)" }], { duration: 1100, easing: ease, fill: "forwards" });
      // grow the frame from its box to the whole viewport (clip-path on a full-screen layer, so the photo never rescales oddly)
      const r = frame.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
      const from = `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px round 18px)`;
      const hold = document.createElement("span"); // keeps the row's width so the name halves don't jump
      hold.style.cssText = `width:${r.width}px;height:${r.height}px;flex:none`;
      frame.before(hold);
      frame.classList.add("full");
      const a = frame.animate([{ clipPath: from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 1200, easing: ease, fill: "forwards" });
      a.onfinish = () => {
        html.classList.remove("g-loading"); // hero entrance plays over the same picture
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "ease", fill: "forwards" }).onfinish = end;
      };
    };
    return () => clearTimeout(timer);
  }, []);

  const letters = (s: string, off: number) =>
    [...s].map((c, k) => (
      <span key={k} style={{ ["--k" as string]: k + off }}>
        {c === " " ? " " : c}
      </span>
    ));

  return (
    <div ref={root} className="g-loader" role="status" aria-label="Đang tải trang">
      <span className="g-ld-meta tl">Bất động sản Ecopark</span>
      <span className="g-ld-meta tr">Văn Giang · Hưng Yên</span>
      <div className="g-ld-row">
        <span className="g-ld-l" aria-hidden>
          {letters(LEFT, 0)}
        </span>
        <span className="g-ld-frame">
          {REEL.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" decoding="async" />
          ))}
        </span>
        <span className="g-ld-r" aria-hidden>
          {letters(RIGHT, LEFT.length)}
        </span>
      </div>
      <span className="g-ld-line" aria-hidden>
        <i />
      </span>
      <span className="g-ld-meta bl">An cư giữa miền xanh</span>
      <span className="g-ld-meta br">© {new Date().getFullYear()}</span>
    </div>
  );
}

/** Runs before first paint (inline in <body>): marks the page as loading, or skips the intro on repeat visits / reduced motion. */
export const introScript = `(function(){var h=document.documentElement;try{if(sessionStorage.getItem('${KEY}')||matchMedia('(prefers-reduced-motion: reduce)').matches){h.classList.add('g-intro-skip');return}}catch(e){}h.classList.add('g-loading');setTimeout(function(){h.classList.remove('g-loading')},8000)})();`;
