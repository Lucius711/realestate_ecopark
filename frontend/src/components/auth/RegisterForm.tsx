"use client";

import Link from "@/components/L";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SocialButtons, inputCls, labelCls } from "./AuthShell";
import PasswordInput from "./PasswordInput";
import { safeNext } from "./LoginForm";
import { apiFetch } from "@/lib/auth";
import { tp, type PagesDict } from "@/lib/i18n-pages";
import { useLang } from "@/lib/lang";
import { lh } from "@/lib/href";

type F = { fullName: string; username: string; phone: string; email: string; password: string; confirm: string };

// Same rules as the API's RegisterDto, checked here first so mistakes show next to the field.
function validate(f: F, t: PagesDict["auth"]) {
  const e: Partial<Record<keyof F, string>> = {};
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(f.username)) e.username = t.errUsername;
  if (f.phone && !/^(?=(?:\D*\d){8,15}\D*$)[0-9 +().-]{8,20}$/.test(f.phone)) e.phone = t.errPhone;
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = t.errEmail;
  if (f.password.length < 8) e.password = t.errPassword;
  if (f.confirm !== f.password) e.confirm = t.errConfirm;
  return e;
}

/** /register: creates a customer (member) account, then sends them to /login to sign in with it (keeps ?next=). */
export default function RegisterForm() {
  const router = useRouter();
  const lang = useLang();
  const t = tp(lang).auth;
  const next = safeNext(useSearchParams().get("next"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errs, setErrs] = useState<Partial<Record<keyof F, string>>>({});

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    const f = Object.fromEntries(["fullName", "username", "phone", "email", "password", "confirm"].map((k) => [k, String(fd.get(k) ?? "").trim()])) as F;
    f.password = String(fd.get("password"));
    f.confirm = String(fd.get("confirm"));
    const v = validate(f, t);
    setErrs(v);
    setError("");
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const body = Object.fromEntries(Object.entries(f).filter(([k, x]) => k !== "confirm" && x)); // empty optional fields left out
      await apiFetch("/auth/register", { method: "POST", body }); // the returned token is ignored on purpose: sign in next
      const q = new URLSearchParams({ registered: "1", username: f.username, ...(next ? { next } : {}) });
      router.replace(`${lh(lang, "/login")}?${q}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const field = (name: keyof F) => ({ name, "aria-invalid": !!errs[name], "aria-describedby": errs[name] ? `${name}-err` : undefined });
  const hint = (name: keyof F) =>
    errs[name] && (
      <span id={`${name}-err`} className="text-[12px] font-normal text-price">
        {errs[name]}
      </span>
    );
  const optional = <span className="font-normal text-soft">{t.optional}</span>;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 className="text-[32px] font-extrabold leading-tight text-esp">{t.create}</h1>
        <p className="text-[14px] text-muted">{t.createSub}</p>
      </div>

      {error && (
        <p role="alert" className="whitespace-pre-line rounded border border-price/30 bg-price/5 px-4 py-3 text-[13px] text-price">
          {error}
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <label className={labelCls}>
          <span>{t.fullName} {optional}</span>
          <input maxLength={80} autoComplete="name" placeholder={t.fullNamePh} className={inputCls} {...field("fullName")} />
        </label>
        <label className={labelCls}>
          {t.username}
          <input maxLength={32} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={t.usernamePh} className={inputCls} {...field("username")} />
          {hint("username")}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            <span>{t.phone} {optional}</span>
            <input type="tel" maxLength={20} autoComplete="tel" placeholder="09xx xxx xxx" className={inputCls} {...field("phone")} />
            {hint("phone")}
          </label>
          <label className={labelCls}>
            <span>Email {optional}</span>
            <input type="email" maxLength={120} autoComplete="email" placeholder={t.emailPh} className={inputCls} {...field("email")} />
            {hint("email")}
          </label>
        </div>
        <p className="-mt-2 text-[12px] text-soft">{t.whyEmail}</p>
        <label className={labelCls}>
          {t.password}
          <PasswordInput maxLength={200} autoComplete="new-password" placeholder={t.passwordPh} {...field("password")} />
          {hint("password")}
        </label>
        <label className={labelCls}>
          {t.confirm}
          <PasswordInput maxLength={200} autoComplete="new-password" placeholder="••••••••" {...field("confirm")} />
          {hint("confirm")}
        </label>
        <button disabled={busy} className="btn-dark h-12 justify-center disabled:opacity-60">
          {busy ? t.creating : t.registerBtn}
        </button>
      </form>

      <SocialButtons verb={t.registerVerb} />

      <p className="text-center text-[13px] text-muted">
        {t.haveAccount}{" "}
        <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-gold hover:text-esp">
          {t.login}
        </Link>
      </p>
    </div>
  );
}
