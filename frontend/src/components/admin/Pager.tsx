"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "../Icons";

const SIZES = [20, 50, 100];

/**
 * Client-side paging for an admin table (the lists are loaded whole, so this only slices).
 * Back to page 1 when `resetKey` changes (a new filter or search); stays in range when rows are deleted.
 */
export function usePaged<T>(items: T[], resetKey: string) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(SIZES[0]);
  const pages = Math.max(1, Math.ceil(items.length / size));
  useEffect(() => setPage(1), [resetKey, size]);
  const current = Math.min(page, pages);
  const rows = useMemo(() => items.slice((current - 1) * size, current * size), [items, current, size]);
  return { rows, pager: { page: current, pages, size, total: items.length, setPage, setSize } };
}

type PagerProps = ReturnType<typeof usePaged>["pager"];

/** 1 … 4 5 6 … 12: first, last, and the pages around the current one. */
function pageList(page: number, pages: number): (number | "…")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const out: (number | "…")[] = [];
  [...keep].sort((a, b) => a - b).forEach((n, i, all) => {
    if (i && n - all[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

export function Pager({ page, pages, size, total, setPage, setSize }: PagerProps) {
  if (total <= SIZES[0]) return null; // one short page: nothing to page through
  const from = (page - 1) * size + 1;
  const to = Math.min(page * size, total);
  const btn = "flex h-8 min-w-8 items-center justify-center rounded px-2 text-[12px] font-semibold";
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-muted">
      <span>
        Hiển thị <b className="text-esp">{from}–{to}</b> / {total}
      </span>
      <div className="flex items-center gap-1">
        <button onClick={() => setPage(page - 1)} disabled={page === 1} aria-label="Trang trước" className={`${btn} border border-line bg-white text-esp hover:bg-cream disabled:opacity-40`}>
          <Icon name="chevL" size={14} />
        </button>
        {pageList(page, pages).map((n, i) =>
          n === "…" ? (
            <span key={`gap${i}`} className="px-1">
              …
            </span>
          ) : (
            <button key={n} onClick={() => setPage(n)} aria-current={n === page ? "page" : undefined} className={`${btn} ${n === page ? "bg-esp text-white" : "border border-line bg-white text-esp hover:bg-cream"}`}>
              {n}
            </button>
          ),
        )}
        <button onClick={() => setPage(page + 1)} disabled={page === pages} aria-label="Trang sau" className={`${btn} border border-line bg-white text-esp hover:bg-cream disabled:opacity-40`}>
          <Icon name="chevR" size={14} />
        </button>
      </div>
      <label className="flex items-center gap-2">
        Mỗi trang
        <select value={size} onChange={(e) => setSize(Number(e.target.value))} className="h-8 rounded border border-line bg-white px-2 text-esp">
          {SIZES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
    </nav>
  );
}
