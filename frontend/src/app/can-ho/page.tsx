import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Shell from "@/components/Shell";
import ListingBrowser from "@/components/listing/ListingBrowser";
import RequestCta from "@/components/listing/RequestCta";
import { getDistricts, getProperties } from "@/lib/api";

export const revalidate = 60;
export const metadata: Metadata = { title: "Tất cả bất động sản tại Ecopark – Nguyễn Hồng Tuấn" };

/** Every listing on offer (all types) with filters, including a type filter. Sold ones are left out. */
export default async function AllListingsPage() {
  const [all, districts] = await Promise.all([getProperties(), getDistricts()]);
  const items = all.filter((p) => p.status !== "sold");
  return (
    <Shell>
      <header className="g-lhead" data-t="all" style={{ marginTop: -74 }}>
        <div className="g-fword" aria-hidden>
          <span data-w="ECOPARK" />
        </div>
        <div className="g-wrap">
          <nav className="crumb" aria-label="Breadcrumb">
            <Link href="/">Trang chủ</Link> › Tất cả bất động sản
          </nav>
          <span className="g-chip">Tất cả bất động sản · {items.length} căn đang có</span>
          <h1>Tìm căn hợp với bạn</h1>
          <p className="g-lede">Căn hộ, nhà phố và biệt thự tại Ecopark: đang cho thuê, chuyển nhượng và mở bán từ chủ đầu tư.</p>
          <div className="g-tabs">
            <Link href="/can-ho" className="on">Tất cả</Link>
            <Link href="/properties/for-rent">Nhà cho thuê</Link>
            <Link href="/properties/resale">Nhà chuyển nhượng</Link>
            <Link href="/properties/projects">Hàng dự án</Link>
          </div>
        </div>
      </header>
      <Suspense fallback={<div style={{ minHeight: "150vh" }} />}>
        <ListingBrowser items={items} districts={districts} label="Bất động sản" typeSlug="all" />
      </Suspense>
      <RequestCta />
    </Shell>
  );
}
