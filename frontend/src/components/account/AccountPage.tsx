"use client";

import Link from "@/components/L";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import ListingCard from "../ListingCard";
import Empty from "../Empty";
import { Icon } from "../Icons";
import { apiFetch, displayName, isAdmin, token, useFavorites, useMe, type Me } from "@/lib/auth";
import type { Property } from "@/lib/types";
import { tp, type PagesDict } from "@/lib/i18n-pages";
import { useLang } from "@/lib/lang";
import { lh } from "@/lib/href";

const useT = () => tp(useLang());

type LeadRow = { id: number; source: string; propertyCode: string | null; message: string | null; status: "new" | "contacted" | "closed"; createdAt: string };
export type Alert = { id: number; type: "rent" | "resale" | "project"; district: string | null; minPrice: number | null; maxPrice: number | null; minBeds: number | null; keyword: string | null };

type T = PagesDict;
const STATUS_CLS = { new: "bg-cream text-esp", contacted: "bg-[#E7F0FB] text-[#1F5FAD]", closed: "bg-[#E8F3EC] text-verified" };
const sourceLabel = (s: string, a: T["account"]) =>
  s === "detail" ? a.src.detail : s === "footer" ? a.src.footer : s.startsWith("brochure:") ? a.src.brochure(s.slice(9)) : s.startsWith("project:") ? a.src.project(s.slice(8)) : s;
const money = (m: number, type: Alert["type"], t: T) =>
  type === "rent" ? t.account.money.perMonth(m) : m >= 1000 ? t.account.money.billion((m / 1000).toLocaleString(t.common.dateLocale)) : t.account.money.million(m);
export const describeAlert = (a: Alert, t: T) =>
  [
    t.common.types[a.type],
    a.district && t.account.alertDistrict(a.district),
    a.minPrice != null && a.maxPrice != null
      ? `${money(a.minPrice, a.type, t)} – ${money(a.maxPrice, a.type, t)}`
      : a.minPrice != null
        ? t.account.from(money(a.minPrice, a.type, t))
        : a.maxPrice != null
          ? t.account.to(money(a.maxPrice, a.type, t))
          : null,
    a.minBeds != null && t.account.bedsPlus(a.minBeds),
    a.keyword && `"${a.keyword}"`,
  ]
    .filter(Boolean)
    .join(" · ");

const card = "flex scroll-mt-28 flex-col gap-5 rounded-lg border border-lineL bg-white p-6 md:p-8";
const h2 = "text-[20px] font-extrabold text-esp";
const input = "h-11 w-full rounded border border-line bg-white px-3.5 text-[14px] focus:border-gold focus:outline-none";
const label = "flex flex-col gap-1.5 text-[13px] font-semibold text-esp";

/** Shown under the email field: unverified addresses get no alerts until the emailed link is clicked. */
function EmailStatus({ me }: { me: Me }) {
  const a = useT().account;
  const [sent, setSent] = useState<string | null>(null);
  // ?email=verified|invalid comes back from the link in the verification email
  const [result] = useState(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("email")));
  if (!me.email) return null;
  if (me.emailVerified) return <span className="text-[12px] font-medium text-verified">{a.verified}{result === "verified" && a.verifiedNow}</span>;
  async function resend() {
    try {
      await apiFetch("/me/verify-email", { method: "POST" });
      setSent(a.sentTo(me.email ?? ""));
    } catch (e) {
      setSent((e as Error).message);
    }
  }
  return (
    <span className="text-[12px] font-medium text-price">
      {result === "invalid" ? a.invalidLink : a.unverified}{" "}
      {sent ?? (
        <button type="button" onClick={resend} className="font-semibold text-gold underline">
          {a.resend}
        </button>
      )}
    </span>
  );
}

function Profile({ me }: { me: Me }) {
  const t = useT();
  const a = t.account;
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await apiFetch("/me/profile", { method: "PUT", body: { fullName: String(f.get("fullName")), phone: String(f.get("phone")), ...(isAdmin(me) ? {} : { email: String(f.get("email")) }) } });
      token.refresh(); // forms across the site pick up the new details
      const newEmail = String(f.get("email") ?? "").trim().toLowerCase();
      setMsg({ ok: true, text: !isAdmin(me) && newEmail && newEmail !== me.email ? a.savedNewEmail : a.savedProfile });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="profile" className={card}>
      <h2 className={h2}>{a.profile}</h2>
      <p className="-mt-3 text-[13px] text-muted">{a.profileSub}</p>
      <form onSubmit={save} className="grid gap-4 md:grid-cols-3">
        <label className={label}>
          {t.common.name}
          <input name="fullName" defaultValue={me.fullName ?? ""} maxLength={80} autoComplete="name" className={input} />
        </label>
        <label className={label}>
          {t.auth.phone}
          <input name="phone" type="tel" defaultValue={me.phone ?? ""} maxLength={20} autoComplete="tel" className={input} />
        </label>
        <label className={label}>
          Email {isAdmin(me) && <span className="font-normal text-soft">{a.viaAdmin}</span>}
          <input name="email" type="email" defaultValue={me.email ?? ""} maxLength={120} autoComplete="email" readOnly={isAdmin(me)} className={`${input} read-only:bg-page`} />
          <EmailStatus me={me} />
        </label>
        <div className="flex items-center gap-4 md:col-span-3">
          <button disabled={busy} className="btn-dark disabled:opacity-60">
            {busy ? a.saving : a.saveProfile}
          </button>
          {msg && (
            <span role="status" className={`text-[13px] ${msg.ok ? "text-verified" : "text-price"}`}>
              {msg.text}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

function Saved() {
  const t = useT();
  const { favs } = useFavorites();
  const [list, setList] = useState<Property[] | null>(null);
  useEffect(() => {
    apiFetch<Property[]>("/me/favorites").then(setList).catch(() => setList([]));
  }, []);
  const shown = (list ?? []).filter((p) => favs.has(p.code)); // un-♡ on a card removes it here at once
  return (
    <section id="saved" className={card}>
      <h2 className={h2}>{t.account.saved} {list && <span className="text-[14px] font-medium text-muted">({shown.length})</span>}</h2>
      {list === null ? (
        <p className="text-[13px] text-muted">{t.common.loading}</p>
      ) : shown.length ? (
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <li key={p.code} className="flex">
              <ListingCard p={p} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>
          {t.account.noSaved}{" "}
          <Link href="/properties/for-rent" className="font-semibold text-gold">
            {t.account.browse}
          </Link>
        </Empty>
      )}
    </section>
  );
}

function Requests() {
  const t = useT();
  const [rows, setRows] = useState<LeadRow[] | null>(null);
  useEffect(() => {
    apiFetch<LeadRow[]>("/me/leads").then(setRows).catch(() => setRows([]));
  }, []);
  return (
    <section id="requests" className={card}>
      <h2 className={h2}>{t.account.requests}</h2>
      {rows === null ? (
        <p className="text-[13px] text-muted">{t.common.loading}</p>
      ) : rows.length ? (
        <ul className="divide-y divide-lineL">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
              <div className="flex flex-col gap-0.5">
                <span className="text-[14px] font-semibold text-ink">
                  {sourceLabel(r.source, t.account)}
                  {r.propertyCode && (
                    <>
                      {" · "}
                      <Link href={`/property/${r.propertyCode}`} className="text-gold hover:text-esp">
                        {r.propertyCode}
                      </Link>
                    </>
                  )}
                </span>
                <span className="text-[12px] text-muted">
                  {new Date(r.createdAt).toLocaleString(t.common.dateLocale, { dateStyle: "medium", timeStyle: "short" })}
                  {r.message && ` · ${r.message}`}
                </span>
              </div>
              <span className={`rounded-full px-3 py-1 text-[12px] font-semibold ${STATUS_CLS[r.status]}`}>{t.account.status[r.status]}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{t.account.noRequests}</Empty>
      )}
    </section>
  );
}

function Alerts({ me, districts }: { me: Me; districts: string[] }) {
  const t = useT();
  const a = t.account;
  const [rows, setRows] = useState<Alert[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => apiFetch<Alert[]>("/me/searches").then(setRows).catch(() => setRows([])), []);
  useEffect(() => {
    load();
  }, [load]);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const num = (k: string) => (String(f.get(k)).trim() ? Number(String(f.get(k)).replace(",", ".")) : undefined);
    setErr("");
    try {
      await apiFetch("/me/searches", {
        method: "POST",
        body: { type: f.get("type"), district: f.get("district") || undefined, minPrice: num("minPrice"), maxPrice: num("maxPrice"), minBeds: num("minBeds"), keyword: String(f.get("keyword")).trim() || undefined },
      });
      form.reset();
      load();
    } catch (er) {
      setErr((er as Error).message);
    }
  }
  async function remove(id: number) {
    await apiFetch(`/me/searches/${id}`, { method: "DELETE" }).catch(() => null);
    load();
  }

  return (
    <section id="alerts" className={card}>
      <div>
        <h2 className={h2}>{a.alerts}</h2>
        <p className="mt-1 text-[13px] text-muted">
          {a.alertsSub} <b className="text-esp">{me.email ?? a.addEmail}</b>.
        </p>
      </div>
      {rows && rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((al) => (
            <li key={al.id} className="flex items-center justify-between gap-3 rounded border border-lineL bg-page px-4 py-3 text-[13px]">
              <span className="flex items-center gap-2 text-ink">
                <Icon name="mail" size={15} className="text-gold" /> {describeAlert(al, t)}
              </span>
              <button onClick={() => remove(al.id)} className="text-[12px] font-semibold text-price">
                {a.turnOff}
              </button>
            </li>
          ))}
        </ul>
      )}
      {rows && !rows.length && <Empty>{a.noAlerts}</Empty>}
      <form onSubmit={add} className="grid gap-3 rounded border border-dashed border-line p-4 md:grid-cols-6">
        <select name="type" aria-label={t.listing.type} className={`${input} md:col-span-2`}>
          {Object.entries(t.common.types).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select name="district" aria-label={t.listing.district} className={`${input} md:col-span-2`}>
          <option value="">{a.anyDistrict}</option>
          {districts.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <input name="minBeds" inputMode="numeric" placeholder={a.bedsFrom} aria-label={a.bedsMin} className={`${input} md:col-span-2`} />
        <input name="minPrice" inputMode="decimal" placeholder={a.priceFrom} aria-label={a.priceFromAria} className={`${input} md:col-span-2`} />
        <input name="maxPrice" inputMode="decimal" placeholder={a.priceTo} aria-label={a.priceToAria} className={`${input} md:col-span-2`} />
        <input name="keyword" maxLength={60} placeholder={a.keywordPh} aria-label={t.listing.keyword} className={`${input} md:col-span-2`} />
        <div className="flex items-center gap-3 md:col-span-6">
          <button className="btn-gold">{a.addAlert}</button>
          {err && (
            <span role="alert" className="text-[13px] text-price">
              {err}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

/** /account — member area: profile (pre-fills forms), ♡ saved listings, request history, new-listing alerts. */
export default function AccountPage({ districts }: { districts: string[] }) {
  const me = useMe();
  const router = useRouter();
  const lang = useLang();
  const t = tp(lang);
  const a = t.account;
  useEffect(() => {
    if (me === null) router.replace(`${lh(lang, "/login")}?next=${lh(lang, "/account")}`);
  }, [me, router, lang]);
  if (!me)
    return (
      <p className="gutter py-24 text-center text-[14px] text-muted" role="status">
        {a.loadingAccount}
      </p>
    );

  const nav = [
    ["#profile", a.profile],
    ["#saved", a.saved],
    ["#requests", a.requests],
    ["#alerts", a.alerts],
  ];
  return (
    <div className="gutter flex flex-col gap-6 bg-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{a.mine}</p>
          <h1 className="text-[30px] font-extrabold text-esp">{a.hi(displayName(me))}</h1>
        </div>
        <div className="flex gap-2">
          {isAdmin(me) && (
            <Link href="/admin" className="btn-gold">
              {a.adminPage}
            </Link>
          )}
          <button
            onClick={() => {
              token.set(null);
              window.location.href = lh(lang, "/"); // full navigation, so the "signed out → /login" redirect below doesn't win
            }}
            className="btn border border-esp text-esp hover:bg-white"
          >
            {t.auth.logout}
          </button>
        </div>
      </div>
      <nav className="no-scrollbar flex gap-2 overflow-x-auto" aria-label={a.sections}>
        {nav.map(([href, l]) => (
          <a key={href} href={href} className="whitespace-nowrap rounded-full border border-line bg-white px-4 py-2 text-[13px] font-semibold text-esp hover:bg-cream">
            {l}
          </a>
        ))}
      </nav>
      <Profile me={me} />
      <Saved />
      <Requests />
      <Alerts me={me} districts={districts} />
    </div>
  );
}
