import type { Metadata } from "next";
import Link from "@/components/L";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Shell from "@/components/Shell";
import ListingBrowser from "@/components/listing/ListingBrowser";
import RequestCta from "@/components/listing/RequestCta";
import { getDistricts, getProperties, SLUG_TYPE, TYPE_SLUG } from "@/lib/api";
import { LANGS, pageLang } from "@/lib/href";
import { tp } from "@/lib/i18n-pages";
import type { PropertyType } from "@/lib/types";

// Colour-flood hero per type (lime / emerald / bougainvillea), the same colours as the homepage featured band.
const TONE: Record<string, string> = { "for-rent": "rent", resale: "resale", projects: "project" };

type P = { params: Promise<{ lang: string; type: string }> };
export const revalidate = 60;
export const generateStaticParams = () => LANGS.flatMap((lang) => Object.keys(TONE).map((type) => ({ lang, type })));
export const generateMetadata = async ({ params }: P): Promise<Metadata> => {
  const { type } = await params;
  const t = tp(await pageLang(params));
  return { title: t.meta.type(SLUG_TYPE[type] ? t.common.types[SLUG_TYPE[type]] : t.common.properties) };
};

export default async function ListingPage({ params }: P) {
  const { type: slug } = await params;
  const lang = await pageLang(params);
  const t = tp(lang);
  const type = SLUG_TYPE[slug];
  if (!type) notFound();
  const [items, districts] = await Promise.all([getProperties(type), getDistricts()]);
  const label = t.common.types[type];
  const h = t.listing.hero[slug];
  const tone = TONE[slug];

  return (
    <Shell lang={lang}>
      <header className="g-lhead" data-t={tone} style={{ marginTop: -74 }}>
        <div className="g-fword" aria-hidden>
          <span data-w={h.word} />
        </div>
        <div className="g-wrap">
          <nav className="crumb" aria-label="Breadcrumb">
            <Link href="/">{t.common.home}</Link> › {t.common.properties} › {label}
          </nav>
          <span className="g-chip" style={tone === "rent" ? { background: "var(--g-ink)", color: "var(--g-lime)" } : undefined}>
            {t.listing.typeChip(label, items.length)}
          </span>
          <h1>{h.title}</h1>
          <p className="g-lede">{h.sub}</p>
          <div className="g-tabs" role="tablist">
            <Link href="/can-ho" role="tab" aria-selected={false}>
              {t.listing.allTab}
            </Link>
            {(Object.keys(TYPE_SLUG) as PropertyType[]).map((k) => (
              <Link key={k} href={`/properties/${TYPE_SLUG[k]}`} role="tab" aria-selected={TYPE_SLUG[k] === slug} className={TYPE_SLUG[k] === slug ? "on" : ""}>
                {t.common.types[k]}
              </Link>
            ))}
          </div>
        </div>
      </header>
      <Suspense fallback={<div style={{ minHeight: "150vh" }} />}>
        <ListingBrowser items={items} districts={districts} label={label} typeSlug={slug} />
      </Suspense>
      <RequestCta lang={lang} />
    </Shell>
  );
}
