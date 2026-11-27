import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Shell from "@/components/Shell";
import ListingBrowser from "@/components/listing/ListingBrowser";
import RequestCta from "@/components/listing/RequestCta";
import { getDistricts, getProperties, SLUG_TYPE } from "@/lib/api";

const LABEL: Record<string, string> = { "for-rent": "Nhà cho thuê", "resale": "Nhà chuyển nhượng", "projects": "Hàng dự án" };
// Colour-flood hero per type (lime / emerald / bougainvillea), the same colours as the homepage featured band.
const HERO: Record<string, { t: string; word: string; title: string; sub: string }> = {
  "for-rent": { t: "rent", word: "CHO THUÊ", title: "Vào ở ngay, không chờ đợi", sub: "Căn hộ, biệt thự cho thuê dài hạn, vào ở ngay." },
  "resale": { t: "resale", word: "CHUYỂN NHƯỢNG", title: "Đã có sổ, sang tên nhanh", sub: "Căn đã có sổ, chủ nhà bán lại." },
  "projects": { t: "project", word: "DỰ ÁN", title: "Mua thẳng từ chủ đầu tư", sub: "Mua trực tiếp từ chủ đầu tư, chính sách mới nhất." },
};

export const revalidate = 60;
export const generateStaticParams = () => Object.keys(LABEL).map((type) => ({ type }));
export const generateMetadata = async ({ params }: { params: Promise<{ type: string }> }): Promise<Metadata> => ({ title: `${LABEL[(await params).type] ?? "Bất động sản"} tại Ecopark` });

export default async function ListingPage(props: { params: Promise<{ type: string }> }) {
  const params = await props.params;
  const type = SLUG_TYPE[params.type];
  if (!type) notFound();
  const [items, districts] = await Promise.all([getProperties(type), getDistricts()]);
  const label = LABEL[params.type];
  const h = HERO[params.type];

  return (
    <Shell>
      <header className="g-lhead" data-t={h.t} style={{ marginTop: -74 }}>
        <div className="g-fword" aria-hidden>
          <span data-w={h.word} />
        </div>
        <div className="g-wrap">
          <nav className="crumb" aria-label="Breadcrumb">
            <Link href="/">Trang chủ</Link> › Bất động sản › {label}
          </nav>
          <span className="g-chip" style={h.t === "rent" ? { background: "var(--g-ink)", color: "var(--g-lime)" } : undefined}>
            {label} · {items.length} căn đang có
          </span>
          <h1>{h.title}</h1>
          <p className="g-lede">{h.sub}</p>
          <div className="g-tabs" role="tablist">
            <Link href="/can-ho" role="tab" aria-selected={false}>
              Tất cả
            </Link>
            {Object.entries(LABEL).map(([slug, l]) => (
              <Link key={slug} href={`/properties/${slug}`} role="tab" aria-selected={slug === params.type} className={slug === params.type ? "on" : ""}>
                {l}
              </Link>
            ))}
          </div>
        </div>
      </header>
      <Suspense fallback={<div style={{ minHeight: "150vh" }} />}>
        <ListingBrowser items={items} districts={districts} label={label} typeSlug={params.type} />
      </Suspense>
      <RequestCta />
    </Shell>
  );
}
