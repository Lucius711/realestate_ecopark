"use client";

import Link from "@/components/L";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import ListingCard from "../ListingCard";
import AlertButton from "./AlertButton";
import { Icon } from "../Icons";
import type { Property } from "@/lib/types";
import { TYPE_SLUG } from "@/lib/api";
import { tp } from "@/lib/i18n-pages";
import { useLang } from "@/lib/lang";
import { lh } from "@/lib/href";

const PER_PAGE = 9;

/** Figma: listing page "Filter bar" + "Results" + pagination. Filters live in the URL so results are shareable. */
export default function ListingBrowser({
  items,
  districts,
  label,
  typeSlug,
}: {
  items: Property[];
  districts: string[];
  label: string;
  typeSlug: string;
}) {
  const router = useRouter();
  const lang = useLang();
  const t = tp(lang).listing;
  const TYPE_NAME = tp(lang).common.typesShort;
  const sp = useSearchParams();
  const get = (k: string) => sp.get(k) ?? "";
  // typeSlug "all" = /can-ho: every type, with a type filter; otherwise one /properties/[type] page.
  const all = typeSlug === "all";
  const path = all ? "/can-ho" : `/properties/${typeSlug}`;
  const base = lh(lang, path); // for router.replace; <Link> adds the prefix itself
  const pickedType = all ? (get("type") as keyof typeof TYPE_NAME | "") : "";
  const priceSlug = all ? (pickedType ? TYPE_SLUG[pickedType] : "") : typeSlug;

  const set = (k: string, v: string) => {
    const q = new URLSearchParams(sp.toString());
    if (v) q.set(k, v);
    else q.delete(k);
    if (k !== "page") q.delete("page");
    router.replace(`${base}${q.size ? `?${q}` : ""}`, {
      scroll: false,
    });
  };

  const filtered = useMemo(() => {
    const kw = get("q").toLowerCase();
    const min = Number(get("min")) || 0;
    const max = Number(get("max")) || Infinity;
    const beds = Number(get("beds")) || 0;
    const baths = Number(get("baths")) || 0;
    const district = get("district");
    const t = get("type");
    const out = items.filter(
      (p) =>
        (!all || !t || p.type === t) &&
        (!kw ||
          `${p.title} ${p.code} ${p.district}`.toLowerCase().includes(kw)) &&
        p.priceMillion >= min &&
        p.priceMillion <= max &&
        (p.bedrooms ?? 0) >= beds &&
        (p.bathrooms ?? 0) >= baths &&
        (!district || p.district === district),
    );
    const sort = get("sort");
    if (sort === "asc") out.sort((a, b) => a.priceMillion - b.priceMillion);
    else if (sort === "desc")
      out.sort((a, b) => b.priceMillion - a.priceMillion);
    else out.sort((a, b) => b.postedAt.localeCompare(a.postedAt));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, sp]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(get("page")) || 1));
  const shown = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const active = ["type", "q", "district", "beds", "baths", "min", "max"].filter((k) =>
    get(k),
  );

  const chip =
    "flex h-[44px] shrink-0 items-center gap-1.5 rounded border border-line bg-white pl-4 pr-3 text-[14px] font-medium text-esp focus:outline-none focus:ring-2 focus:ring-lime";
  return (
    <>
      {/* mobile: one row that scrolls sideways, so the sticky bar stays one control high; wraps from md up */}
      <div className="gutter no-scrollbar sticky top-[64px] z-30 flex items-center gap-2 overflow-x-auto border-b border-lineL bg-creamT/95 py-3 backdrop-blur md:top-[72px] md:flex-wrap md:justify-between md:gap-3 md:overflow-visible md:py-3.5">
        <div className="flex shrink-0 items-center gap-2 md:shrink md:flex-wrap">
          <span className="flex h-[44px] shrink-0 items-center gap-1.5 rounded bg-esp px-4 text-[14px] font-semibold text-lime">
            <Icon name="filter" size={14} /> {t.filter}
          </span>
          {all && (
            <select aria-label={t.type} className={chip} value={get("type")} onChange={(e) => {
              const q = new URLSearchParams(sp.toString());
              if (e.target.value) q.set("type", e.target.value);
              else q.delete("type");
              ["min", "max", "page"].forEach((k) => q.delete(k));
              router.replace(`${base}${q.size ? `?${q}` : ""}`, { scroll: false });
            }}>
              <option value="">{t.anyType}</option>
              {Object.entries(TYPE_NAME).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          )}
          <select
            aria-label={t.district}
            className={chip}
            value={get("district")}
            onChange={(e) => set("district", e.target.value)}
          >
            <option value="">{t.district}</option>
            {districts.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select
            aria-label={t.beds}
            className={chip}
            value={get("beds")}
            onChange={(e) => set("beds", e.target.value)}
          >
            <option value="">{t.beds}</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {t.bedsN(n)}
              </option>
            ))}
          </select>
          {priceSlug && <select
            aria-label={t.price}
            className={chip}
            value={`${get("min")}-${get("max")}`}
            onChange={(e) => {
              const [mn, mx] = e.target.value.split("-");
              const q = new URLSearchParams(sp.toString());
              if (mn) q.set("min", mn);
              else q.delete("min");
              if (mx) q.set("max", mx);
              else q.delete("max");
              q.delete("page");
              router.replace(`${base}?${q}`, { scroll: false });
            }}
          >
            <option value="-">{t.price}</option>
            {(priceSlug === "for-rent" ? t.rentRanges : t.saleRanges).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>}
          <label className={`${chip} pr-3.5`}>
            <Icon name="search" size={14} />
            <input
              aria-label={t.keyword}
              placeholder={t.keywordPh}
              defaultValue={get("q")}
              onKeyDown={(e) =>
                e.key === "Enter" && set("q", e.currentTarget.value.trim())
              }
              className="w-36 bg-transparent focus:outline-none"
            />
          </label>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-[13px] text-muted">{t.sortBy}</span>
          <select
            aria-label={t.sort}
            className={chip}
            value={get("sort") || "new"}
            onChange={(e) =>
              set("sort", e.target.value === "new" ? "" : e.target.value)
            }
          >
            {Object.entries(t.sorts).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="gutter flex flex-col gap-6 bg-page pb-20 pt-8">
        {active.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-muted">{t.active}</span>
            {active.map((k) => (
              <button
                key={k}
                onClick={() => set(k, "")}
                className="rounded bg-lime px-3 py-1.5 text-[12px] font-semibold text-esp"
              >
                {k === "district" ? get(k) : k === "type" ? TYPE_NAME[get(k) as keyof typeof TYPE_NAME] ?? get(k) : `${k}: ${get(k)}`} ✕
              </button>
            ))}
            <Link
              href={path}
              className="text-[12px] font-semibold text-emer"
            >
              {t.clear}
            </Link>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px] text-muted" aria-live="polite">
            {t.count(filtered.length, label)}{pickedType ? ` · ${TYPE_NAME[pickedType].toLowerCase()}` : ""}
          </p>
          {priceSlug && <AlertButton
            typeSlug={priceSlug}
            filters={{
              district: get("district"),
              min: get("min"),
              max: get("max"),
              beds: get("beds"),
              q: get("q"),
            }}
          />}
        </div>
        {shown.length ? (
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3" style={{ perspective: 1200 }}>
            {shown.map((p) => (
              <li key={p.code} className="flex">
                <ListingCard p={p} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-lg bg-white px-6 py-16 text-center text-muted">
            {t.none}
          </div>
        )}
        {pages > 1 && (
          <nav
            className="flex justify-center gap-1.5 pt-3"
            aria-label={t.pages}
          >
            {Array.from({ length: pages }, (_, k) => k + 1).map((n) => (
              <button
                key={n}
                onClick={() => set("page", String(n))}
                aria-current={n === page}
                className={`size-[42px] rounded text-[14px] font-semibold ${n === page ? "bg-esp text-lime" : "border border-line bg-white text-esp"}`}
              >
                {n}
              </button>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}
