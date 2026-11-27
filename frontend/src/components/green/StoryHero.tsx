"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { dict, type Lang } from "@/lib/i18n";
import { CONTACT } from "@/lib/contact";

const clamp = (v: number, a = 0, b = 1) =>
  v !== v ? a : Math.min(b, Math.max(a, v)); // NaN-safe
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// Flycam facts. shortcut: figures are the commonly quoted ones — confirm with anh Tuấn before launch.
const FACTS = {
  vi: [
    {
      n: 500,
      unit: "ha",
      label: "Khu đô thị xanh",
      sub: "Hồ, rừng và công viên bao quanh từng phân khu",
    },
    {
      n: 15,
      unit: "phút",
      label: "Đến Hồ Gươm",
      sub: "Qua cầu Thanh Trì · Vành đai 3",
    },
    {
      word: "Đủ đầy",
      label: "Ngay trong khu",
      chips: [
        "Trường quốc tế",
        "Đại học BUV",
        "Sân golf",
        "Hồ Thiên Nga",
        "Trung tâm thương mại",
      ],
    },
  ],
  en: [
    {
      n: 500,
      unit: "ha",
      label: "Green township",
      sub: "Lakes, forest and parks around every district",
    },
    {
      n: 15,
      unit: "min",
      label: "To Hoan Kiem Lake",
      sub: "Via Thanh Tri bridge · Ring Road 3",
    },
    {
      word: "All here",
      label: "Inside the township",
      chips: [
        "International schools",
        "BUV university",
        "Golf course",
        "Swan Lake",
        "Shopping mall",
      ],
    },
  ],
} as const;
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
 * 3. flycam facts one at a time (scale · distance · amenities), then a closing line with two CTAs.
 * One rAF loop writes styles directly (no React state per frame). The film is never transformed and no text over it is blurred:
 * both forced a full repaint of the playing video every frame, which is what made it stutter.
 */
export default function StoryHero({ lang }: { lang: Lang }) {
  const g = dict[lang].green;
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
      facts = $(".g-sfacts"),
      close = $(".g-close"),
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
    const fItems = [...story.querySelectorAll<HTMLElement>(".g-sfact")];
    const fBars = [...story.querySelectorAll<HTMLElement>(".g-sfbar i")];
    const fIdx = $(".g-sfidx b");
    const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hud = $(".g-hud");
    const closeKids = [...close.children] as HTMLElement[];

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
      const p = den > 1 ? clamp(-r.top / den) : 0;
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
        const vIn = seg(sp, 0.22, 0.36),
          vOut = seg(sp, 0.46, 0.54);
        vis(vision, vIn * (1 - vOut));
        words.forEach((w, i) => {
          const kk = clamp(vIn * 1.7 - i * 0.06);
          w.style.opacity = String(kk * (1 - vOut));
          w.style.transform = `translate3d(0,${(1 - kk) * 30 - vOut * 60}px,0)`;
        });
        const cp = clamp(vIn * 2 - 0.6) * (1 - vOut);
        vfade.forEach((el) => (el.style.opacity = String(cp)));
        // facts: one at a time in the same slot, each with its own scroll window
        const F0 = 0.54,
          FW = 0.1,
          fOut = seg(sp, 0.82, 0.86);
        const fIn = seg(sp, F0, F0 + 0.04) * (1 - fOut);
        facts.style.opacity = String(fIn);
        vis(facts, fIn);
        let cur = 0;
        fItems.forEach((el, i) => {
          const a0 = F0 + i * FW;
          const kin = ease(seg(sp, a0, a0 + 0.04));
          const kout =
            i < fItems.length - 1 ? ease(seg(sp, a0 + FW - 0.03, a0 + FW)) : 0;
          const k = kin * (1 - kout);
          if (kin > 0.5) cur = i;
          el.style.opacity = String(k);
          el.style.transform = `translate3d(0,${(1 - kin) * 50 - kout * 40}px,0)`;
          vis(el, k);
          const num = el.querySelector<HTMLElement>("[data-n]");
          if (num)
            num.textContent = String(
              Math.round(Number(num.dataset.n) * ease(seg(sp, a0, a0 + 0.07))),
            );
          el.querySelectorAll<HTMLElement>(".chips span").forEach((c, j) => {
            const kc = seg(sp, a0 + 0.02 + j * 0.012, a0 + 0.05 + j * 0.012);
            c.style.opacity = String(kc);
            c.style.transform = `translate3d(0,${(1 - kc) * 14}px,0)`;
          });
          fBars[i].style.transform =
            `scaleX(${seg(sp, a0, i < fItems.length - 1 ? a0 + FW : 0.82)})`;
        });
        fIdx.textContent = `0${cur + 1}`;
        hud.style.opacity = String(fIn);
        vis(hud, fIn);
        // closing line + CTAs
        const cIn = seg(sp, 0.86, 0.94);
        vis(close, cIn);
        closeKids.forEach((el, i) => {
          const kc = ease(clamp(cIn * 1.6 - i * 0.2));
          el.style.opacity = String(kc);
          el.style.transform = `translate3d(0,${(1 - kc) * 36}px,0)`;
        });
        prog.style.transform = `scaleX(${sp})`;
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
            alt="Toà tháp Ecopark bên hồ, hoa giấy nở rực"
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

        <div
          className="g-sfacts"
          aria-label={
            lang === "vi" ? "Ecopark trong 3 con số" : "Ecopark at a glance"
          }
        >
          <div className="g-sfhead">
            <span className="g-sfidx">
              <b>01</b> / 0{FACTS[lang].length}
            </span>
            <span className="g-sfbar">
              {FACTS[lang].map((_, i) => (
                <span key={i}>
                  <i />
                </span>
              ))}
            </span>
          </div>
          <div className="g-sfslot">
            {FACTS[lang].map((f, i) => (
              <div className="g-sfact" key={i}>
                <div className={"n" in f ? "big" : "big word"}>
                  {"n" in f ? (
                    <>
                      <span data-n={f.n}>{f.n}</span>
                      <small>{f.unit}</small>
                    </>
                  ) : (
                    <span>{f.word}</span>
                  )}
                </div>
                <b>{f.label}</b>
                {"sub" in f && <p>{f.sub}</p>}
                {"chips" in f && (
                  <div className="chips">
                    {f.chips.map((c) => (
                      <span key={c}>{c}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="g-close">
          <span className="g-chip">
            {lang === "vi" ? "Bắt đầu từ đây" : "Start here"}
          </span>
          <h2>
            {lang === "vi" ? (
              <>
                Chọn căn ở Ecopark — <br />
                để <em>Tuấn</em> dẫn bạn đi.
              </>
            ) : (
              <>
                Choosing a home in Ecopark? <br />
                Let <em>Tuan</em> show you around.
              </>
            )}
          </h2>
          <div className="row">
            <Link className="g-btn lime" href="/can-ho">
              {lang === "vi" ? "Xem căn đang có" : "See available homes"}{" "}
              <i>›</i>
            </Link>
            <a
              className="g-btn line"
              href={CONTACT.zalo}
              target="_blank"
              rel="noopener noreferrer"
            >
              {lang === "vi" ? "Nhắn Zalo cho Tuấn" : "Message Tuan on Zalo"}
            </a>
          </div>
        </div>

        {/* HUD frame: corner brackets + real coordinates of Ecopark */}
        <div className="g-hud" aria-hidden>
          <span className="c tl" />
          <span className="c tr" />
          <span className="c bl" />
          <span className="c br" />
          <span className="coord">20°57′28″N · 105°56′13″E · Văn Giang</span>
          <span className="scan" />
        </div>

        <div className="g-prog">
          <b />
        </div>
      </div>
    </section>
  );
}
