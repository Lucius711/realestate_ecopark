import type { Metadata } from "next";
import Image from "next/image";
import Shell from "@/components/Shell";
import DistrictMap from "@/components/ecopark/DistrictMap";
import Highlights from "@/components/ecopark/Highlights";
import { pageLang } from "@/lib/href";
import { tp } from "@/lib/i18n-pages";

type P = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: P): Promise<Metadata> => tp(await pageLang(params)).meta.ecopark;

// Figma 8:743 mosaic on a 12-column grid: 4·4·4 / 8(2 rows)·4·4 / 3·3·6, first cell is the title.
const TILES = [
  { img: "/images/morning-jog.webp", span: "md:col-span-4" },
  { img: "/images/forest-rays.webp", span: "md:col-span-4" },
  { img: "/images/aerial-park.webp", span: "md:col-span-8 md:row-span-2" },
  { img: "/images/towers-bougainvillea.webp", span: "md:col-span-4" },
  { img: "/images/evening-street.webp", span: "md:col-span-4" },
  { img: "/images/flower-bridge.webp", span: "md:col-span-3" },
  { img: "/images/evening-street.webp", span: "md:col-span-3" },
  { img: "/images/sunset-road.webp", span: "md:col-span-6" },
];

/** Figma 59:944 "V2 — Trang Về Ecopark". */
export default async function EcoparkPage({ params }: P) {
  const lang = await pageLang(params);
  const t = tp(lang).ecopark;
  return (
    <Shell lang={lang}>
      <section className="grid items-center gap-10 bg-cream py-16 pl-4 pr-4 md:pl-10 lg:grid-cols-2 lg:gap-16 xl:grid-cols-[minmax(0,1fr)_720px] lg:pr-0 xl:pl-[120px]">
        <div className="flex max-w-[520px] flex-col gap-5">
          <p className="text-[18px] font-semibold text-esp">{t.intro}</p>
          <h1 className="text-[56px] font-semibold leading-none text-esp md:text-[80px]">ECOPARK</h1>
          <p className="text-[14px] leading-[1.9] text-muted">
            {t.body}
          </p>
          <p className="text-[14px] text-muted">{t.seeYou}</p>
          <a href="#map" className="btn-gold self-start">
            {t.more}
          </a>
        </div>
        <Highlights lang={lang} />
      </section>

      <section id="map" className="gutter relative flex flex-col items-center gap-12 overflow-hidden bg-esp pb-20">
        <div className="bg-white px-10 py-5 text-center md:px-16">
          <p className="text-[12px] font-semibold text-esp">{t.search}</p>
          <h2 className="text-[26px] font-semibold text-esp md:text-[38px]">{t.mapTitle}</h2>
        </div>
        <div className="w-full">
          <DistrictMap lang={lang} />
        </div>
      </section>

      <section className="grid auto-rows-[240px] md:auto-rows-[220px] md:grid-cols-12">
        <div className="flex flex-col justify-center gap-2 bg-white px-8 md:col-span-4 md:pl-[120px]">
          <p className="text-[18px] font-semibold text-esp">{t.experience}</p>
          <h2 className="text-[48px] font-semibold leading-none text-esp">ECOPARK</h2>
        </div>
        {TILES.map((tile, k) => (
          <figure key={k} className={`group relative overflow-hidden ${tile.span}`}>
            <Image src={tile.img} alt="" fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent to-50%" />
            <figcaption className="absolute bottom-5 left-7 text-[14px] font-semibold tracking-[0.08em] text-white">{t.tiles[k]}</figcaption>
          </figure>
        ))}
      </section>
    </Shell>
  );
}
