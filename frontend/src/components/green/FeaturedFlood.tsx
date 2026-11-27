"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "@/components/L";
import { dict, type Lang } from "@/lib/i18n";
import type { PropertyType } from "@/lib/types";

const TYPES: PropertyType[] = ["rent", "resale", "project"];
const SLUG = { rent: "for-rent", resale: "resale", project: "projects" } as const;
const WORD = { vi: { rent: "CHO THUÊ", resale: "CHUYỂN NHƯỢNG", project: "DỰ ÁN" }, en: { rent: "FOR RENT", resale: "RESALE", project: "PROJECTS" } } as const;

/** Colour-flood featured rows (Smoothie Slider idea): each type paints the band lime / emerald / bougainvillea. Cards render on the server. */
export default function FeaturedFlood({ lang, cards }: { lang: Lang; cards: Record<PropertyType, ReactNode[]> }) {
  const t = dict[lang];
  const g = t.green;
  const [type, setType] = useState<PropertyType>(TYPES.find((k) => cards[k].length) ?? "rent");
  const word = useRef<HTMLSpanElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) return void (first.current = false);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    word.current?.animate([{ transform: "translateY(40%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 560, easing: "cubic-bezier(.2,.8,.2,1)" });
    [...(grid.current?.children ?? [])].forEach((c, i) =>
      c.animate([{ opacity: 0, transform: "translateY(40px) rotateX(10deg)" }, { opacity: 1, transform: "none" }], { duration: 650, delay: i * 70, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }),
    );
  }, [type]);

  const label = t.nav.cats[TYPES.indexOf(type)].title;
  return (
    <section className="g-feat" id="noi-bat" data-t={type}>
      <div className="g-fword" aria-hidden>
        <span ref={word} data-w={WORD[lang][type]} />
      </div>
      <div className="g-wrap">
        <div className="g-fhead">
          <div>
            <span className="g-chip dark">{g.featChip}</span>
            <h2 className="g-h2">{g.featTitle}</h2>
            <p className="g-lede">{g.featSub}</p>
          </div>
          <div className="g-tabs" role="group" aria-label={t.nav.properties}>
            {TYPES.map((k, i) => (
              <button key={k} className={k === type ? "on" : ""} aria-pressed={k === type} onClick={() => setType(k)}>
                {t.nav.cats[i].title}
              </button>
            ))}
          </div>
        </div>
        <div className="g-fgrid" ref={grid}>
          {cards[type].length ? cards[type] : <div className="g-empty">{g.empty}</div>}
        </div>
        <div className="g-fmore">
          <Link className="g-btn" href={`/properties/${SLUG[type]}`}>
            {g.seeAll(label)} <i>›</i>
          </Link>
        </div>
      </div>
    </section>
  );
}
