import type { Metadata } from "next";
import Link from "@/components/L";
import { Suspense } from "react";
import Shell from "@/components/Shell";
import ListingBrowser from "@/components/listing/ListingBrowser";
import RequestCta from "@/components/listing/RequestCta";
import { getDistricts, getProperties } from "@/lib/api";
import { pageLang } from "@/lib/href";
import { tp } from "@/lib/i18n-pages";

type P = { params: Promise<{ lang: string }> };
export const revalidate = 60;
export const generateMetadata = async ({ params }: P): Promise<Metadata> => ({ title: tp(await pageLang(params)).meta.all });

/** Every listing on offer (all types) with filters, including a type filter. Sold ones are left out. */
export default async function AllListingsPage({ params }: P) {
  const lang = await pageLang(params);
  const t = tp(lang);
  const [all, districts] = await Promise.all([getProperties(), getDistricts()]);
  const items = all.filter((p) => p.status !== "sold");
  return (
    <Shell lang={lang}>
      <header className="g-lhead" data-t="all" style={{ marginTop: -74 }}>
        <div className="g-fword" aria-hidden>
          <span data-w="ECOPARK" />
        </div>
        <div className="g-wrap">
          <nav className="crumb" aria-label="Breadcrumb">
            <Link href="/">{t.common.home}</Link> › {t.listing.crumbAll}
          </nav>
          <span className="g-chip">{t.listing.allChip(items.length)}</span>
          <h1>{t.listing.allTitle}</h1>
          <p className="g-lede">{t.listing.allSub}</p>
          <div className="g-tabs">
            <Link href="/can-ho" className="on">
              {t.listing.allTab}
            </Link>
            <Link href="/properties/for-rent">{t.common.types.rent}</Link>
            <Link href="/properties/resale">{t.common.types.resale}</Link>
            <Link href="/properties/projects">{t.common.types.project}</Link>
          </div>
        </div>
      </header>
      <Suspense fallback={<div style={{ minHeight: "150vh" }} />}>
        <ListingBrowser items={items} districts={districts} label={t.listing.crumbAll} typeSlug="all" />
      </Suspense>
      <RequestCta lang={lang} />
    </Shell>
  );
}
