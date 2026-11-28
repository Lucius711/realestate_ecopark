"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const EASE = "cubic-bezier(.7,0,.2,1)";

/**
 * Site-wide motion, mounted once in the root layout:
 * - leaf veil: a lime circle grows from the click point, the route changes underneath, then it shrinks away;
 * - .g-rv blocks fade up when they scroll into view (re-scans after every navigation);
 * - --g-vh: viewport height in px, so pinned sections never depend on how a host frame resolves `vh`.
 */
export default function GreenFx() {
  const router = useRouter();
  const path = usePathname();
  const veil = useRef<HTMLDivElement>(null);
  const covered = useRef(false);

  // viewport unit
  useEffect(() => {
    let lastW = 0;
    const set = () => {
      const h = window.innerHeight > 200 && window.innerHeight < 3000 ? window.innerHeight : (screen.height || 800) * 0.9;
      document.documentElement.style.setProperty("--g-vh", `${h / 100}px`);
      lastW = window.innerWidth;
    };
    set();
    // mobile URL bars change innerHeight while scrolling: only re-measure on width changes or big jumps
    const onResize = () => {
      const cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--g-vh")) * 100;
      if (window.innerWidth !== lastW || Math.abs(window.innerHeight - cur) > 120) set();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // reveal on scroll
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), io.unobserve(e.target))), { threshold: 0.15 });
    const scan = () => document.querySelectorAll(".g-rv:not(.in)").forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  // 3D tilt on cards (mouse only)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cur: HTMLElement | null = null;
    const on = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const c = (e.target as Element).closest?.(".g-tilt") as HTMLElement | null;
      if (cur && cur !== c) cur.style.transform = "";
      cur = c;
      if (!c) return;
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5,
        y = (e.clientY - r.top) / r.height - 0.5;
      c.style.transform = `translateY(-6px) rotateY(${x * 9}deg) rotateX(${-y * 9}deg)`;
    };
    document.addEventListener("pointermove", on, { passive: true });
    return () => document.removeEventListener("pointermove", on);
  }, []);

  // uncover after the new route has rendered
  useEffect(() => {
    const v = veil.current;
    if (!v || !covered.current) return;
    covered.current = false;
    const R = Math.hypot(innerWidth, innerHeight);
    v.firstElementChild?.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.3)" }], { duration: 300, fill: "forwards" });
    v.animate([{ clipPath: `circle(${R}px at 50% 50%)` }, { clipPath: "circle(0px at 50% 50%)" }], { duration: 600, delay: 120, easing: EASE, fill: "forwards" });
  }, [path]);

  // intercept internal link clicks
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onClick = (e: MouseEvent) => {
      if (reduce || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.dataset.noVeil !== undefined) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/admin")) return;
      if (url.pathname === location.pathname) return; // same page: hashes / query changes scroll normally
      // card → detail: the card photo grows into the detail hero (View Transitions API; other browsers get the veil)
      const pic = a.closest(".g-card")?.querySelector<HTMLElement>(".media img");
      const code = url.pathname.match(/^\/property\/([^/]+)$/)?.[1];
      if (pic && code && "startViewTransition" in document) {
        e.preventDefault();
        pic.style.viewTransitionName = "g-hero";
        (document as Document & { startViewTransition: (cb: () => Promise<void>) => unknown }).startViewTransition(
          () =>
            new Promise<void>((done) => {
              router.push(url.pathname + url.search);
              const t0 = performance.now();
              const wait = () => {
                const img = document.querySelector<HTMLImageElement>(`[data-vt="${CSS.escape(decodeURIComponent(code))}"] img`);
                if ((img && (img.complete || performance.now() - t0 > 900)) || performance.now() - t0 > 2500) {
                  pic.style.viewTransitionName = "";
                  return done();
                }
                setTimeout(wait, 16); // not rAF: rendering is paused while the transition waits for the new page
              };
              wait();
            }),
        );
        return;
      }
      const v = veil.current;
      if (!v) return;
      e.preventDefault();
      const x = e.clientX || innerWidth / 2,
        y = e.clientY || innerHeight / 2;
      const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      covered.current = true;
      v.firstElementChild?.animate([{ opacity: 0, transform: "scale(.6) rotate(-20deg)" }, { opacity: 1, transform: "none" }], { duration: 600, fill: "forwards" });
      const anim = v.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 600, easing: EASE, fill: "forwards" });
      anim.onfinish = () => router.push(url.pathname + url.search + url.hash);
      // safety: never leave the page covered if the route takes too long or errors
      setTimeout(() => {
        if (covered.current) {
          covered.current = false;
          v.animate([{ clipPath: "circle(0px at 50% 50%)" }], { duration: 300, fill: "forwards" });
        }
      }, 6000);
    };
    // capture phase: runs before next/link's own handler, which would otherwise navigate first (and mark the event handled)
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  return (
    <div ref={veil} className="g-veil" aria-hidden>
      <svg viewBox="0 0 32 32">
        <path d="M16 4c-6 6-7 13-1 22 1-7 6-12 11-14-5 0-8 1-10 4 0-4 0-8 0-12z" fill="#111111" />
      </svg>
    </div>
  );
}
