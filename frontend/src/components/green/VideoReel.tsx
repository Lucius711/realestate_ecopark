"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import VideoModal from "../VideoModal";
import { CONTACT } from "@/lib/contact";
import { dict, type Lang } from "@/lib/i18n";
import { tp } from "@/lib/i18n-pages";
import type { Video } from "@/lib/types";

/** Film band (river loop, plays only while visible) + a snap rail of TikTok / YouTube reviews opening the existing popup player. */
export default function VideoReel({ lang, videos }: { lang: Lang; videos: Video[] }) {
  const g = dict[lang].green;
  const [open, setOpen] = useState<Video | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = film.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.15 });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const step = (d: number) => {
    const r = rail.current;
    const c = r?.firstElementChild as HTMLElement | null;
    if (r && c) r.scrollBy({ left: d * (c.offsetWidth + 18) * 2, behavior: "smooth" });
  };

  return (
    <section className="g-vids" id="video">
      <div className="g-wrap">
        <div className="g-vband g-rv">
          <video ref={film} src="/videos/hero-river.mp4" poster="/videos/hero-river.webp" muted loop playsInline preload="metadata" aria-hidden />
          <div className="in">
            <div>
              <span className="g-chip">{g.vidChip}</span>
              <h2 className="g-h2">{g.vidTitle}</h2>
            </div>
            <a className="g-btn lime" href={CONTACT.tiktok} target="_blank" rel="noopener noreferrer">
              {g.vidFollow} <i>›</i>
            </a>
          </div>
        </div>
        {videos.length > 0 && (
          <>
            <div className="g-vhead">
              <b>{g.vidCount(videos.length, CONTACT.tiktokHandle)}</b>
              <div className="g-arrows">
                <button onClick={() => step(-1)} aria-label={tp(lang).video.prev}>
                  ‹
                </button>
                <button onClick={() => step(1)} aria-label={tp(lang).video.next}>
                  ›
                </button>
              </div>
            </div>
            <div
              className="g-rail"
              ref={rail}
              tabIndex={0}
              aria-label="Video review"
              onKeyDown={(e) => (e.key === "ArrowRight" ? step(1) : e.key === "ArrowLeft" ? step(-1) : null)}
            >
              {videos.map((v) => (
                <button key={v.id} className="g-vt" onClick={() => setOpen(v)} aria-label={v.title}>
                  <Image src={v.thumbnail} alt="" fill sizes="240px" />
                  <span className={`p ${v.platform === "youtube" ? "yt" : ""}`}>{v.platform === "youtube" ? "YouTube" : "TikTok"}</span>
                  <span className="play">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: 3 }} aria-hidden>
                      <path d="M7 4v16l13-8z" />
                    </svg>
                  </span>
                  <span className="t">
                    {v.title}
                    {v.views && (
                      <small>
                        {v.views} {g.views}
                      </small>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {open && <VideoModal video={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
