"use client";

import Link from "@/components/L";
import { useEffect, useRef } from "react";
import { dict, type Lang } from "@/lib/i18n";
import { tp } from "@/lib/i18n-pages";

const clamp = (v: number, a = 0, b = 1) =>
  v !== v ? a : Math.min(b, Math.max(a, v)); // NaN-safe
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const END = 0.5; // share of the original timeline that is played: up to the vision line, fully in by 0.36
const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// Flycam facts live in i18n-pages (story.facts). shortcut: figures are the commonly quoted ones — confirm with anh Tuấn before launch.
export type District = {
  name: string;
  count: number;
  slug: string;
  img?: string | null;
  rentFrom?: string | null;
  saleFrom?: string | null;
  types?: { rent: number; resale: number; project: number };
};

/**
 * Pinned scroll story (Moss Island structure):
 * 1. sky → giant ECOPARK word → towers + bougainvillea cut-out in front (depth);
 * 2. the cut-out flies past, the Ecopark flycam (/video/ecopark-film*.mp4) takes over, a vision line rises in word by word;
 * then the story unpins and the page scrolls on (no further beats).
 * One rAF loop writes styles directly (no React state per frame). The film is never transformed and no text over it is blurred:
 * both forced a full repaint of the playing video every frame, which is what made it stutter.
 */
export default function StoryHero({ lang }: { lang: Lang }) {
  const g = dict[lang].green;
  const st = tp(lang).story;
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const story = root.current!;
    const $ = <T extends HTMLElement>(s: string) => story.querySelector(s) as T;
    const stage = $(".g-stage"),
      sky = $(".g-sky"),
      film = $(".g-film"),
      big = $(".g-big"),
      front = $(".g-front"),
      l1 = $(".g-l1"),
      vision = $(".g-vision"),
      prog = $(".g-prog b");
    const park = film.querySelector("video") as HTMLVideoElement;
    // Ecopark flycam (vertical source): phones get the vertical cut, wider screens the 16:9 version with blurred sides.
    const portrait = window.innerHeight > window.innerWidth;
    park.poster = portrait
      ? "/video/ecopark-film-portrait.jpg"
      : "/video/ecopark-film.jpg";
    // the film is only fetched once the visitor starts scrolling the story (keeps it off the first load)
    const filmSrc = portrait
      ? "/video/ecopark-film-portrait.mp4"
      : "/video/ecopark-film.mp4";
    let filmSet = false;
    const words = [...vision.querySelectorAll("h2 span")] as HTMLElement[];
    const vfade = [...vision.querySelectorAll(".g-chip, p")] as HTMLElement[];
    const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const layout = () => {
      const W = window.innerWidth,
        H = stage.offsetHeight || window.innerHeight;
      const k = Math.max(W / 1600, H / 1067),
        top = H - 1067 * k,
        tree = top + 500 * k; // treeline of towers-cutout.webp
      let fs = Math.min(W * 0.205, 300);
      big.style.fontSize = `${fs}px`;
      const w = (big.firstElementChild as HTMLElement).offsetWidth;
      if (w > W * 0.96) {
        fs *= (W * 0.96) / w;
        big.style.fontSize = `${fs}px`;
      }
      // short, wide screens: keep the word below the nav (84px) with at most ~35% of it behind the treeline
      if (W >= 640 && tree - fs * 0.62 < 84) {
        fs = Math.max(W * 0.1, (tree - 84) / 0.52);
        big.style.fontSize = `${fs}px`;
      }
      big.style.top = `${W < 640 ? H * 0.2 : Math.max(84, tree - fs * 0.62)}px`;
    };
    layout();
    document.fonts?.ready.then(layout);
    window.addEventListener("resize", layout);

    const vis = (el: HTMLElement, v: number) =>
      (el.style.visibility = v > 0.001 ? "visible" : "hidden");
    let sp = 0,
      last = performance.now(),
      mx = 0,
      my = 0,
      sx = 0,
      sy = 0,
      raf = 0;
    const onMove = (e: PointerEvent) => (
      (mx = e.clientX / window.innerWidth - 0.5),
      (my = e.clientY / window.innerHeight - 0.5)
    );
    window.addEventListener("pointermove", onMove, { passive: true });

    const frame = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const r = story.getBoundingClientRect(),
        den = story.offsetHeight - stage.offsetHeight;
      // the story ends on the vision line (END of the original timeline), then the page scrolls on normally
      const raw = den > 1 ? clamp(-r.top / den) : 0;
      const p = raw * END;
      if (!isFinite(sp)) sp = p;
      sp += (p - sp) * (RM ? 1 : 1 - Math.pow(0.86, dt / 16.7));
      if (Math.abs(p - sp) < 0.0002) sp = p;
      sx += (mx - sx) * 0.06;
      sy += (my - sy) * 0.06;
      const onScreen = r.bottom > 0 && r.top < window.innerHeight;
      if (onScreen) {
        const h = ease(seg(sp, 0, 0.24));
        const fo = 1 - seg(sp, 0.12, 0.24);
        front.style.transform = `translate3d(${-sx * 16}px,${h * window.innerHeight * 0.18 - sy * 8}px,0) scale(${1 + h * 0.9})`;
        front.style.opacity = String(fo);
        vis(front, fo);
        big.style.transform = `translate3d(${-sx * 8}px,${-h * 120 - sy * 5}px,0) scale(${1 + h * 0.25})`;
        big.style.filter = `blur(${h * 14}px)`;
        big.style.opacity = String(1 - h);
        vis(big, 1 - h);
        const sk = 1 - seg(sp, 0.1, 0.24);
        sky.style.opacity = String(sk);
        vis(sky, sk);
        const fi = seg(sp, 0.08, 0.22);
        film.style.opacity = String(fi);
        vis(film, fi);
        if (!filmSet && sp > 0.01) {
          filmSet = true;
          park.src = filmSrc;
        }
        if (fi > 0 && park.paused && !RM) park.play().catch(() => {});
        if (fi === 0 && !park.paused) park.pause();
        const hc = 1 - seg(sp, 0, 0.07);
        l1.style.opacity = String(hc);
        vis(l1, hc);
        const vIn = seg(sp, 0.22, 0.36); // the vision line stays until the story unpins
        vis(vision, vIn);
        words.forEach((w, i) => {
          const kk = clamp(vIn * 1.7 - i * 0.06);
          w.style.opacity = String(kk);
          w.style.transform = `translate3d(0,${(1 - kk) * 30}px,0)`;
        });
        const cp = clamp(vIn * 2 - 0.6);
        vfade.forEach((el) => (el.style.opacity = String(cp)));
        prog.style.transform = `scaleX(${sp / END})`;
      } else if (!park.paused) park.pause();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", layout);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <section className="g-story" id="g-story" ref={root} aria-label="Ecopark">
      <div className="g-stage">
        <div className="g-sky">
          <div className="g-cloud" />
        </div>
        <div className="g-film">
          <video muted loop playsInline preload="none" aria-hidden />
        </div>
        <div className="g-big" aria-hidden>
          <span>ECOPARK</span>
        </div>
        <div className="g-front">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/towers-cutout.webp"
            alt={st.towersAlt}
            fetchPriority="high"
          />
        </div>

        <div className="g-l1">
          <div className="g-hcard">
            <span className="g-chip">{g.chip}</span>
            <h1>
              {g.h1a} <em>{g.h1b}</em>
            </h1>
            <p>{dict[lang].hero.sub}</p>
            <div className="row">
              <Link className="g-btn lime" href="/can-ho">
                {g.cta} <i>›</i>
              </Link>
              <a className="g-btn line" href="#gap-tuan">
                {g.meet}
              </a>
            </div>
          </div>
          <div className="g-hint">
            <span>
              <b />
            </span>
            {g.hint}
          </div>
        </div>

        <div className="g-vision">
          <span className="g-chip">{g.visionChip}</span>
          <h2>
            {g.vision.split(" ").map((w, i) => (
              <span key={i}>{w}</span>
            ))}
          </h2>
          <p>{g.visionSub}</p>
        </div>

        <div className="g-prog">
          <b />
        </div>
      </div>
    </section>
  );
}
