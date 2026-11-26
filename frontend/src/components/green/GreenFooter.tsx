"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMe } from "@/lib/auth";
import { useLead } from "../LeadProvider";
import { Icon, type IconName } from "../Icons";
import { CONTACT } from "@/lib/contact";
import { dict, type Lang } from "@/lib/i18n";

const PHONE = /^(?=(?:\D*\d){8,15}\D*$)[0-9 +().-]{8,20}$/; // same rule as the API's CreateLeadDto

/**
 * Contact band (id="contact", POST /leads via LeadProvider) + bottom bar.
 * Any page can prefill it: window.dispatchEvent(new CustomEvent("g-ask", { detail: { message, code } })).
 */
export default function GreenFooter({ lang = "vi" }: { lang?: Lang }) {
  const t = dict[lang];
  const g = t.green;
  const { submit } = useLead();
  const me = useMe();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [code, setCode] = useState<string | undefined>();
  const msg = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ message: string; code?: string }>).detail;
      if (msg.current) msg.current.value = d.message;
      setCode(d.code);
      document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
    };
    window.addEventListener("g-ask", on);
    return () => window.removeEventListener("g-ask", on);
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const name = String(f.get("name") || "").trim();
    const phone = String(f.get("phone") || "").trim();
    if (!name) return setErr(lang === "vi" ? "Vui lòng nhập họ tên" : "Please enter your name");
    if (!PHONE.test(phone)) return setErr(lang === "vi" ? "Số điện thoại không hợp lệ" : "Invalid phone number");
    if (!f.get("consent")) return setErr(lang === "vi" ? "Vui lòng đồng ý để Tuấn liên hệ lại" : "Please allow Tuan to contact you");
    setErr("");
    setBusy(true);
    const ok = await submit({
      name,
      phone,
      email: String(f.get("email") || "") || undefined,
      message: String(f.get("message") || "") || undefined,
      source: code ? "property-booking" : "footer",
      ...(code ? { propertyCode: code } : {}),
    });
    setBusy(false);
    if (ok) {
      form.reset();
      setCode(undefined);
    }
  }

  const socials: [IconName, string, string][] = [
    ["tiktok", CONTACT.tiktok, "TikTok"],
    ["youtube", CONTACT.youtube, "YouTube"],
    ["facebook", CONTACT.facebook, "Facebook"],
    ["zalo", CONTACT.zalo, "Zalo"],
  ];

  return (
    <footer>
      <section className="g-contact" id="contact">
        <div className="g-wrap grid2">
          <div className="g-rv">
            <span className="g-chip">{g.contactChip}</span>
            <h2 className="g-h2">{g.contactTitle}</h2>
            <p className="g-lede">{g.contactSub}</p>
            <ul className="g-cl">
              <li>
                <span>{g.area}</span>
                <span>{t.footer.address}</span>
              </li>
              <li>
                <span>{lang === "vi" ? "Điện thoại" : "Phone"}</span>
                <a href={`tel:${CONTACT.phoneTel}`}>{CONTACT.phone}</a>
              </li>
              <li>
                <span>TikTok</span>
                <a href={CONTACT.tiktok} target="_blank" rel="noopener noreferrer">
                  {CONTACT.tiktokHandle}
                </a>
              </li>
              <li>
                <span>{g.services}</span>
                <span>{g.servicesVal}</span>
              </li>
            </ul>
            <div className="g-socials">
              {socials.map(([icon, href, label]) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                  <Icon name={icon} size={icon === "zalo" ? 22 : 17} />
                </a>
              ))}
            </div>
          </div>
          <form key={me?.id ?? "guest"} className="g-form g-rv" onSubmit={onSubmit} noValidate>
            <label>
              {t.footer.name}
              <input name="name" defaultValue={me?.fullName ?? ""} autoComplete="name" maxLength={80} />
            </label>
            <label>
              {t.footer.phone}
              <input name="phone" defaultValue={me?.phone ?? ""} inputMode="tel" autoComplete="tel" maxLength={20} />
            </label>
            <label className="full">
              {g.emailOpt}
              <input name="email" type="email" defaultValue={me?.email ?? ""} autoComplete="email" maxLength={120} />
            </label>
            <label className="full">
              {t.footer.message}
              <textarea ref={msg} name="message" maxLength={1000} placeholder={g.msgPh} />
            </label>
            <label className="consent full">
              <input type="checkbox" name="consent" defaultChecked />
              {t.footer.consent}
            </label>
            {err && (
              <p role="alert" className="full" style={{ color: "#c0262d", fontSize: 13, fontWeight: 600, margin: 0 }}>
                {err}
              </p>
            )}
            <button className="g-btn lime" disabled={busy}>
              {busy ? "…" : g.send} <i>›</i>
            </button>
          </form>
        </div>
      </section>
      <div className="g-foot">
        <div className="g-wrap">
          <span>
            <b>Nguyễn Hồng Tuấn</b> · {t.footer.address}
          </span>
          <nav aria-label="Footer">
            <Link href="/properties/for-rent">{t.nav.cats[0].title}</Link>
            <Link href="/properties/resale">{t.nav.cats[1].title}</Link>
            <Link href="/properties/projects">{t.nav.cats[2].title}</Link>
            <Link href="/about">{t.nav.about.charAt(0) + t.nav.about.slice(1).toLowerCase()}</Link>
          </nav>
          <span>© {new Date().getFullYear()} Nguyễn Tuấn Ecopark</span>
        </div>
      </div>
    </footer>
  );
}
