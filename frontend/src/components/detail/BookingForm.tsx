"use client";

import { useMe } from "@/lib/auth";
import { useState, type FormEvent } from "react";
import { useLead } from "../LeadProvider";
import { tp } from "@/lib/i18n-pages";
import { useLang } from "@/lib/lang";

/** Figma: agent card "Đặt lịch xem nhà" form. Posts a lead tagged with the property code. */
export default function BookingForm({ propertyCode, source = "detail", cta }: { propertyCode?: string; source?: string; cta?: string }) {
  const t = tp(useLang());
  const { submit } = useLead();
  const me = useMe(); // signed in → fields pre-filled from the profile
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    const ok = await submit({
      name: String(f.get("name")).trim(),
      phone: String(f.get("phone")).trim(),
      message: f.get("date") ? t.detail.wantDate(String(f.get("date"))) : undefined,
      source,
      propertyCode,
    });
    setBusy(false);
    if (ok) form.reset();
  }

  const input = "h-11 w-full rounded border border-line bg-white px-3.5 text-[14px] text-ink placeholder:text-soft focus:border-gold focus:outline-none";
  return (
    <form key={me?.id ?? "guest"} onSubmit={onSubmit} className="flex flex-col gap-2.5">
      <input name="name" defaultValue={me?.fullName ?? ""} required maxLength={80} placeholder={t.common.name} aria-label={t.common.name} className={input} />
      <input name="phone" defaultValue={me?.phone ?? ""} required type="tel" pattern="[0-9 +\(\)\.\-]{8,20}" maxLength={20} title={t.common.phoneTitle} placeholder={t.common.phoneZalo} aria-label={t.common.phoneZalo} className={input} />
      <input name="date" type="date" aria-label={t.detail.date} className={input} />
      <button disabled={busy} className="btn-dark justify-center disabled:opacity-60">
        {busy ? t.common.sending : (cta ?? t.detail.bookCta)}
      </button>
    </form>
  );
}
