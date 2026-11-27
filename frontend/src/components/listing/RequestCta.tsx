import Link from "@/components/L";
import type { Lang } from "@/lib/i18n";
import { tp } from "@/lib/i18n-pages";

/** "Request CTA" band on listing pages. Sends visitors to the footer contact form. */
export default function RequestCta({ lang = "vi" }: { lang?: Lang }) {
  const t = tp(lang).request;
  return (
    <section className="gutter flex flex-wrap items-center justify-between gap-6 bg-esp py-10">
      <div className="flex flex-col gap-1">
        <h2 className="text-[26px] font-extrabold text-white">{t.title}</h2>
        <p className="text-[14px] text-[#cfe0d4]">{t.sub}</p>
      </div>
      <Link href="#contact" className="btn-gold">
        {t.cta}
      </Link>
    </section>
  );
}
