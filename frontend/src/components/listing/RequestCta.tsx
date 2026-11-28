import Link from "@/components/L";
import type { Lang } from "@/lib/i18n";
import { tp } from "@/lib/i18n-pages";

/** "Request CTA" band on listing pages. Sends visitors to the footer contact form. */
export default function RequestCta({ lang = "vi" }: { lang?: Lang }) {
  const t = tp(lang).request;
  return (
    <section className="gutter flex flex-wrap items-center justify-between gap-6 border-t border-line bg-creamT py-12">
      <div className="flex flex-col gap-1">
        <h2 className="text-[26px] font-medium text-esp">{t.title}</h2>
        <p className="text-[14px] text-muted">{t.sub}</p>
      </div>
      <Link href="#contact" className="btn-dark">
        {t.cta}
      </Link>
    </section>
  );
}
