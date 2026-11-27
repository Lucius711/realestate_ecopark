"use client";

import Image from "next/image";
import Link from "@/components/L";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import AccountLink from "../AccountLink";
import { CONTACT } from "@/lib/contact";
import { dict, type Lang } from "@/lib/i18n";
import { tp } from "@/lib/i18n-pages";
import { switchLang } from "@/lib/href";

export const Leaf = ({ size = 32 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden style={{ flex: "none" }}>
    <circle cx="16" cy="16" r="16" fill="#10291a" />
    <path d="M16 7c-5 5-6 11-1 18 1-6 5-10 9-12-4 0-6 1-8 3 0-3 0-6 0-9z" fill="#c6f35c" />
  </svg>
);

const cap = (s: string) => (s.charAt(0) + s.slice(1).toLowerCase()).replace(/ecopark/g, "Ecopark");

/**
 * Fixed header (MotionSites library: Orvante sliding-pill menu + liquid-glass surface + Moss Island CTA + mobile drawer).
 * - Centre: glass pill whose dark indicator slides to the hovered / current link.
 * - "Bất động sản" opens a mega panel: 3 category cards, districts with live counts, a contact card.
 * - Hides while scrolling down past the hero, comes back on scroll up; a lime hairline shows page progress.
 * - `overlay` (homepage): transparent over the pinned hero, dark over the film, solid after it.
 */
export default function GreenNav({
  lang = "vi",
  counts,
  districts = [],
  overlay = false,
}: {
  lang?: Lang;
  counts?: Record<string, number>;
  districts?: { name: string; count: number }[];
  overlay?: boolean;
}) {
  const t = dict[lang];
  const p = tp(lang);
  const full = usePathname();
  const path = switchLang(full, "vi"); // same page without the /en prefix
  const [mode, setMode] = useState<"top" | "dark" | "solid">(overlay ? "top" : "solid");
  const [hidden, setHidden] = useState(false);
  const [mega, setMega] = useState(false);
  const [mob, setMob] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const menu = useRef<HTMLElement>(null);
  const ind = useRef<HTMLSpanElement>(null);
  const prog = useRef<HTMLSpanElement>(null);
  const home = "/"; // <Link> adds /en on the English site

  const links = [
    { href: home, label: t.green.home },
    { href: "/can-ho", label: cap(t.nav.properties), mega: true },
    { href: "/about", label: cap(t.nav.about) },
    { href: "/ecopark", label: cap(t.nav.ecopark) },
    { href: `${home}#video`, label: t.green.video },
    { href: "#contact", label: cap(t.nav.contact) },
  ];
  const current = links.findIndex((l) => (l.mega ? path.startsWith("/properties") || path === "/can-ho" : l.href === path));

  // sliding indicator: follows the hovered link, rests on the current page's link
  const moveTo = useCallback((el: Element | null) => {
    const i = ind.current, m = menu.current;
    if (!i || !m) return;
    m.querySelectorAll("[data-item]").forEach((x) => x.classList.toggle("lit", x === el));
    if (!el) return void (i.style.opacity = "0");
    const r = (el as HTMLElement).getBoundingClientRect(), mr = m.getBoundingClientRect();
    i.style.opacity = "1";
    i.style.width = `${r.width}px`;
    i.style.transform = `translateX(${r.left - mr.left - 5}px)`;
  }, []);
  const rest = useCallback(() => moveTo(current >= 0 ? menu.current?.querySelectorAll("[data-item]")[current] ?? null : null), [current, moveTo]);
  useEffect(() => {
    rest();
    document.fonts?.ready.then(rest);
    window.addEventListener("resize", rest);
    return () => window.removeEventListener("resize", rest);
  }, [rest]);

  // scroll: mode, hide-on-scroll-down, progress hairline
  useEffect(() => {
    let lastY = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      const story = overlay ? document.getElementById("g-story") : null;
      const end = story ? story.offsetTop + story.offsetHeight - window.innerHeight * 0.6 : 0;
      if (overlay) {
        const filmAt = story ? story.offsetTop + (story.offsetHeight - window.innerHeight) * 0.12 : 0;
        setMode(y > end ? "solid" : y > filmAt ? "dark" : "top");
      }
      const pastHero = y > Math.max(end, 420);
      if (Math.abs(y - lastY) > 6) setHidden(pastHero && y > lastY);
      lastY = y;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (prog.current) prog.current.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [overlay]);

  useEffect(() => {
    setMob(false);
    setMega(false);
  }, [path]);

  useEffect(() => {
    document.body.style.overflow = mob ? "hidden" : "";
    const k = (e: KeyboardEvent) => e.key === "Escape" && (setMega(false), setMob(false));
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [mob]);

  const openMega = () => (clearTimeout(timer.current), setMega(true));
  const closeMega = () => (clearTimeout(timer.current), (timer.current = setTimeout(() => setMega(false), 220)));
  const cls = `g-nav ${mode === "solid" ? "solid" : mode === "dark" ? "dark" : ""} ${hidden && !mega && !mob ? "hide" : ""} ${mega ? "mega-on" : ""}`;

  return (
    <header className={cls} onMouseLeave={closeMega}>
      <span className="g-nprog" ref={prog} aria-hidden />
      <Link href={home} className="g-logo" aria-label={p.common.homeAria}>
        <span className="g-logo-disc">
          <Leaf size={34} />
        </span>
        <span>
          {p.common.brand}
          <small>{p.common.brandSub}</small>
        </span>
      </Link>

      <nav className="g-menu" aria-label={p.nav.menu} ref={menu} onMouseLeave={rest}>
        <span className="g-ind" ref={ind} aria-hidden />
        {links.map((l, i) =>
          l.mega ? (
            <button
              key={l.href}
              data-item
              className={i === current ? "cur" : ""}
              aria-expanded={mega}
              aria-haspopup="true"
              onMouseEnter={(e) => (moveTo(e.currentTarget), openMega())}
              onFocus={(e) => moveTo(e.currentTarget)}
              onClick={() => setMega((m) => !m)}
            >
              {l.label}
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className={mega ? "up" : ""}>
                <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          ) : (
            <Link key={l.href} href={l.href} data-item className={i === current ? "cur" : ""} onMouseEnter={(e) => (moveTo(e.currentTarget), closeMega())} onFocus={(e) => moveTo(e.currentTarget)}>
              {l.label}
            </Link>
          ),
        )}
      </nav>

      <div className="g-navr">
        <span className="g-acct">
          <AccountLink label={t.nav.login} />
        </span>
        <span className="g-lang">
          {lang === "vi" ? <b>VI</b> : <NextLink href={switchLang(full, "vi")}>VI</NextLink>}
          {lang === "en" ? <b>EN</b> : <NextLink href={switchLang(full, "en")}>EN</NextLink>}
        </span>
        <Link href="#contact" className="g-cta">
          <span>{t.green.book}</span>
          <i aria-hidden>
            <svg width="12" height="12" viewBox="0 0 12 12">
              <path d="M3 9 9 3M4 3h5v5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </i>
        </Link>
        <button className={`g-burger ${mob ? "x" : ""}`} aria-label={mob ? p.nav.closeMenu : p.nav.openMenu} aria-expanded={mob} aria-controls="g-drawer" onClick={() => setMob((m) => !m)}>
          <span />
          <span />
          <span />
        </button>
      </div>

      {/* mega panel */}
      <div className={`g-mega ${mega ? "on" : ""}`} onMouseEnter={openMega} aria-hidden={!mega}>
        <div className="g-mega-in">
          <div className="g-mcats">
            {t.nav.cats.map((c, i) => (
              <Link key={c.slug} href={`/properties/${c.slug}`} className="g-mcat" style={{ ["--i" as string]: i }} tabIndex={mega ? 0 : -1}>
                <span className="ph">
                  <Image src={c.img} alt="" fill sizes="260px" />
                  <em>{t.nav.available(counts?.[c.slug] ?? 0)}</em>
                </span>
                <b>
                  {c.title} <span aria-hidden>→</span>
                </b>
                <small>{c.desc}</small>
              </Link>
            ))}
          </div>
          <div className="g-mside">
            {districts.length > 0 && (
              <div className="g-mdist">
                <p>{p.nav.byDistrict}</p>
                {districts.slice(0, 6).map((d) => (
                  <Link key={d.name} href={`/can-ho?district=${encodeURIComponent(d.name)}`} tabIndex={mega ? 0 : -1}>
                    {d.name}
                    <span>{d.count}</span>
                  </Link>
                ))}
                <Link href="/can-ho" className="all" tabIndex={mega ? 0 : -1}>
                  {p.nav.allProps} →
                </Link>
              </div>
            )}
            <div className="g-mcard">
              <Image src="/images/tuan-portrait.webp" alt="" width={52} height={52} />
              <div>
                <b>{p.nav.advice}</b>
                <small>{p.nav.adviceSub}</small>
                <span>
                  <a href={`tel:${CONTACT.phoneTel}`} tabIndex={mega ? 0 : -1}>
                    {p.common.call} {CONTACT.phone}
                  </a>
                  <a href={CONTACT.zalo} target="_blank" rel="noopener noreferrer" tabIndex={mega ? 0 : -1}>
                    Zalo
                  </a>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* mobile drawer */}
      <div className={`g-scrim ${mob ? "on" : ""}`} onClick={() => setMob(false)} aria-hidden />
      <nav id="g-drawer" className={`g-drawer ${mob ? "on" : ""}`} aria-label="Menu" inert={!mob}>
        <Link href={home} style={{ ["--i" as string]: 0 }}>
          {t.green.home}
        </Link>
        <p style={{ ["--i" as string]: 1 }}>{t.nav.properties}</p>
        <Link href="/can-ho" style={{ ["--i" as string]: 2 }}>
          {p.nav.allProps}
        </Link>
        {t.nav.cats.map((c, i) => (
          <Link key={c.slug} href={`/properties/${c.slug}`} style={{ ["--i" as string]: i + 3 }} className="sub">
            {c.title}
            <span>{counts?.[c.slug] ?? 0}</span>
          </Link>
        ))}
        {links.slice(2).map((l, i) => (
          <Link key={l.href} href={l.href} style={{ ["--i" as string]: i + 6 }}>
            {l.label}
          </Link>
        ))}
        <Link href="/account" style={{ ["--i" as string]: 10 }}>
          {cap(t.nav.account)}
        </Link>
        <div className="g-dfoot" style={{ ["--i" as string]: 11 }}>
          <NextLink href={switchLang(full, lang === "vi" ? "en" : "vi")}>{p.nav.otherLang}</NextLink>
          <Link href="#contact" className="g-btn lime">
            {t.green.book} <i>›</i>
          </Link>
        </div>
      </nav>
    </header>
  );
}
