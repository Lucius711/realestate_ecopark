"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Icon } from "../Icons";
import VideoModal from "../VideoModal";
import type { Video } from "@/lib/types";

/**
 * Detail hero media: the first photo fills the hero (shared-element target of the card → detail transition,
 * view-transition-name "g-hero"), a strip of the next photos sits bottom-right, and every photo opens the lightbox.
 */
export default function PdGallery({ code, images, title, video }: { code: string; images: string[]; title: string; video: Video | null }) {
  const [open, setOpen] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const n = images.length;

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => ((i ?? 0) + 1) % n);
      if (e.key === "ArrowLeft") setOpen((i) => ((i ?? 0) - 1 + n) % n);
    };
    window.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open, n]);

  return (
    <>
      <button className="pd-media" data-vt={code} style={{ viewTransitionName: "g-hero" }} onClick={() => setOpen(0)} aria-label={`Xem ảnh lớn: ${title}`}>
        <Image src={images[0]} alt={title} fill priority sizes="100vw" />
      </button>

      <div className="pd-strip">
        {images.slice(1, 4).map((src, i) => (
          <button key={src + i} onClick={() => setOpen(i + 1)} aria-label={`Xem ảnh ${i + 2}`}>
            <Image src={src} alt="" fill sizes="120px" />
          </button>
        ))}
        <button className="all" onClick={() => setOpen(0)}>
          <Icon name="cam" size={16} />
          <span>{n} ảnh</span>
        </button>
        {video && (
          <button className="vid" onClick={() => setPlaying(true)}>
            <Icon name="play" size={10} />
            <span>Video</span>
          </button>
        )}
      </div>

      {open !== null && (
        <div role="dialog" aria-modal="true" aria-label="Thư viện ảnh" className="pd-lb" onClick={() => setOpen(null)}>
          <div className="pic" onClick={(e) => e.stopPropagation()}>
            <Image key={open} src={images[open]} alt={`${title} – ảnh ${open + 1}`} fill sizes="100vw" />
          </div>
          <button className="x" onClick={() => setOpen(null)} aria-label="Đóng">
            <Icon name="close" size={26} />
          </button>
          {(["chevL", "chevR"] as const).map((ic, k) => (
            <button
              key={ic}
              className={`nav ${k ? "r" : "l"}`}
              aria-label={k ? "Ảnh sau" : "Ảnh trước"}
              onClick={(e) => {
                e.stopPropagation();
                setOpen((i) => ((i ?? 0) + (k ? 1 : -1) + n) % n);
              }}
            >
              <Icon name={ic} size={22} />
            </button>
          ))}
          <div className="thumbs" onClick={(e) => e.stopPropagation()}>
            {images.map((src, i) => (
              <button key={src + i} className={i === open ? "on" : ""} onClick={() => setOpen(i)} aria-label={`Ảnh ${i + 1}`}>
                <Image src={src} alt="" fill sizes="80px" />
              </button>
            ))}
          </div>
          <p className="count">
            {open + 1} / {n}
          </p>
        </div>
      )}
      {playing && video && <VideoModal video={video} onClose={() => setPlaying(false)} />}
    </>
  );
}
