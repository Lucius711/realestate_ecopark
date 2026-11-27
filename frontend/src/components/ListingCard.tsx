"use client";

import Image from "next/image";
import Link from "@/components/L";
import FavoriteButton from "./FavoriteButton";
import type { Property } from "@/lib/types";
import { areaLabel, pricePerM2 } from "@/lib/format";
import { dict, type Lang } from "@/lib/i18n";
import { tp } from "@/lib/i18n-pages";
import { useLang } from "@/lib/lang";
import { dataEn } from "@/lib/data-en";

const TYPE = { rent: 0, resale: 1, project: 2 } as const;

/** Listing card used everywhere (home, listings, similar, project units, favorites). Styles: .g-card in globals.css. */
// Client component so it follows the site language wherever it is used (server pages, the listing browser, the account page).
export default function ListingCard({ p }: { p: Property; lang?: Lang }) {
  const lang = useLang();
  const t = dict[lang];
  const g = t.green;
  const sold = p.status === "sold";
  return (
    <article className="g-card g-tilt">
      <div className={`media ${sold ? "sold" : ""}`}>
        <Image src={p.images[0]} alt="" fill sizes="(min-width:1280px) 384px, (min-width:640px) 50vw, 100vw" loading="lazy" />
        <Link href={`/property/${p.code}`} aria-label={`${p.title} – ${dataEn(lang, p.priceLabel)}`} style={{ position: "absolute", inset: 0, zIndex: 1 }} />
        <div className="g-tags" style={{ zIndex: 2 }}>
          <span className={`g-tag ${p.type}`}>{t.nav.cats[TYPE[p.type]].title}</span>
          {p.status === "deposit" && <span className="g-tag dep">{g.deposit}</span>}
          {sold && <span className="g-tag sold">{g.sold}</span>}
          {p.pinned && !sold && <span className="g-tag">{g.pinned}</span>}
        </div>
        <FavoriteButton code={p.code} className="g-fav" />
        {p.verifiedAt && !sold && (
          <span className="g-seen" style={{ zIndex: 2 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/tuan-portrait.webp" alt="" />
            {g.seen} {new Date(p.verifiedAt).toLocaleDateString(tp(lang).common.dateLocale)}
          </span>
        )}
        {p.videoUrl && (
          <span className="g-vid" style={{ zIndex: 2 }}>
            ▶ Video
          </span>
        )}
      </div>
      <Link href={`/property/${p.code}`} className="g-cb" style={{ display: "block" }} tabIndex={-1}>
        <h3>{p.title}</h3>
        <div className="g-dist">
          {p.district}
          {p.building ? ` · ${p.building.name}` : ""} · Ecopark · {dataEn(lang, p.floorLabel)}
        </div>
        <div className="g-price">
          <b>{dataEn(lang, p.priceLabel)}</b>
          <small>{pricePerM2(p, lang)}</small>
        </div>
        <div className="g-specs">
          {!!p.bedrooms && (
            <span>
              {p.bedrooms} {g.beds}
            </span>
          )}
          {!!p.bathrooms && (
            <span>
              {p.bathrooms} {g.baths}
            </span>
          )}
          <span>{areaLabel(p, lang)}</span>
          {p.direction && (
            <span>
              {g.dir} {dataEn(lang, p.direction)}
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}
