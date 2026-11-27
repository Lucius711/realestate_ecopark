import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import PdGallery from "@/components/detail/PdGallery";
import AgentCard from "@/components/detail/AgentCard";
import ListingCard from "@/components/ListingCard";
import MapEmbed from "@/components/MapEmbed";
import { Icon, type IconName } from "@/components/Icons";
import FavoriteButton from "@/components/FavoriteButton";
import {
  getLivingCosts,
  getProperties,
  getProperty,
  seedProperties,
  TYPE_SLUG,
} from "@/lib/api";
import { areaLabel, feePerM2, pricePerM2 } from "@/lib/format";
import { videoFromUrl, verifiedLabel } from "@/lib/video";

export const revalidate = 60;
export const generateStaticParams = () =>
  seedProperties.map((p) => ({ code: p.code }));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const p = await getProperty((await params).code);
  return p
    ? {
        title: `${p.title} – ${p.priceLabel}`,
        description: p.description,
        openGraph: { images: [p.images[0]] },
      }
    : {};
}

const AMENITIES = [
  "Bể bơi",
  "Gym",
  "Siêu thị",
  "Công viên",
  "Trường học",
  "Bãi đỗ xe",
  "An ninh 24/7",
  "Thang máy",
];
const TYPE_NAME = {
  rent: "Nhà cho thuê",
  resale: "Nhà chuyển nhượng",
  project: "Hàng dự án",
} as const;

/**
 * Property detail, green system: full-bleed photo hero (shared-element target of the listing card, see GreenFx),
 * big key numbers, then the details beside a sticky agent card, then similar homes.
 */
export default async function DetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const p = await getProperty((await params).code);
  if (!p) notFound();
  // Same district first: for a sold / deposited listing these are the real alternatives.
  const similar = (await getProperties(p.type))
    .filter((x) => x.code !== p.code)
    .sort((a, b) => Number(b.district === p.district) - Number(a.district === p.district))
    .slice(0, 3);
  const typeSlug = TYPE_SLUG[p.type];
  const livingCosts = await getLivingCosts();

  const facts: [IconName, string, string | null | undefined][] = [
    ["area", "Diện tích", areaLabel(p)],
    ["bed", "Phòng ngủ", p.bedrooms != null ? `${p.bedrooms} phòng` : null],
    ["bath", "Phòng tắm", p.bathrooms != null ? `${p.bathrooms} phòng` : null],
    ["floor", "Tòa", p.building?.name],
    ["layers", "Tầng", p.floorLabel],
    ["compass", "Hướng", p.direction],
    ["sofa", "Nội thất", p.furniture],
    ["doc", "Pháp lý", p.legal],
  ];
  // Management fee comes from the building; the rest of the monthly costs are the same for every listing.
  const fee = p.building?.managementFee;
  const costs: [string, string][] = [
    ["Phí quản lý", fee ? `${feePerM2(fee)} (≈ ${Math.round(fee * p.areaM2).toLocaleString("vi-VN")}đ/tháng)` : "Theo BQL"],
    ...livingCosts.map((c): [string, string] => [c.label, c.value || "Liên hệ"]),
  ];

  const keys: [string, string | number | null | undefined, string][] = [
    ["Diện tích", p.areaM2, p.landArea ? "m² đất" : "m²"],
    ["Phòng ngủ", p.bedrooms, "phòng"],
    ["Phòng tắm", p.bathrooms, "phòng"],
    ["Tầng", p.floorLabel?.replace(/^tầng\s*/i, ""), ""],
  ];
  const TAG = { rent: "rent", resale: "resale", project: "project" } as const;
  return (
    <Shell>
      <section className="pd-hero">
        <PdGallery code={p.code} images={p.images} title={p.title} video={videoFromUrl(p.videoUrl, `Video review ${p.title}`, p.images[0])} />
        <div className="pd-shade" aria-hidden />
        <div className="g-wrap pd-head">
          <nav className="crumb" aria-label="Breadcrumb">
            <Link href="/">Trang chủ</Link> › <Link href={`/properties/${typeSlug}`}>{TYPE_NAME[p.type]}</Link> › {p.code}
          </nav>
          <div className="g-tags">
            <span className={`g-tag ${TAG[p.type]}`}>{TYPE_NAME[p.type]}</span>
            {p.status === "deposit" && <span className="g-tag dep">Đã cọc</span>}
            {p.status === "sold" && <span className="g-tag sold">Đã giao dịch</span>}
            {p.verifiedAt && <span className="g-tag" title="Anh Tuấn đã trực tiếp kiểm tra căn này">✓ {verifiedLabel(p.verifiedAt)}</span>}
            {p.legal && <span className="g-tag">{p.legal}</span>}
          </div>
          <h1>{p.title}</h1>
          <p className="where">
            <Icon name="pin" size={15} /> {p.district}
            {p.building ? ` · ${p.building.name}` : ""} · Ecopark, Văn Giang, Hưng Yên
          </p>
          <div className="pd-price">
            <div>
              <small>{p.type === "rent" ? "Giá thuê" : "Giá bán"}</small>
              <b>{p.priceLabel}</b>
            </div>
            <div>
              <small>Đơn giá</small>
              <span>{pricePerM2(p)}</span>
            </div>
            <div className="act">
              <FavoriteButton code={p.code} withLabel className="pd-ghost" />
              <a
                className="pd-ghost"
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`https://nguyentuanecopark.vn/property/${p.code}`)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="share" size={15} /> Chia sẻ
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="pd-body">
        <div className="g-wrap pd-grid">
          <div className="pd-main">
            <section className="pd-keys g-rv" aria-label="Thông số chính">
              {keys
                .filter(([, v]) => v != null && v !== "")
                .map(([label, v, unit]) => (
                  <div key={label}>
                    <b>
                      {v}
                      {unit && <small>{unit}</small>}
                    </b>
                    <span>{label}</span>
                  </div>
                ))}
            </section>

            <section className="pd-sec g-rv">
              <h2>Về căn này</h2>
              <p className="pd-desc">{p.description}</p>
            </section>

            <section className="pd-sec g-rv">
              <h2>Thông tin chi tiết</h2>
              <dl className="pd-facts">
                {facts
                  .filter(([, label, v]) => v && !["Diện tích", "Phòng ngủ", "Phòng tắm", "Tầng"].includes(label)) // those four are the big numbers above
                  .map(([icon, label, v]) => (
                    <div key={label}>
                      <Icon name={icon} size={18} />
                      <dt>{label}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
              </dl>
            </section>

            <section className="pd-sec g-rv">
              <h2>Chi phí hàng tháng</h2>
              <dl className="pd-costs">
                {costs.map(([label, v]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="pd-note">Chi phí tham khảo, thực tế theo BQL và nhà cung cấp tại thời điểm thuê/mua.</p>
            </section>

            <section className="pd-sec g-rv">
              <h2>Tiện ích quanh căn</h2>
              <ul className="pd-amen">
                {AMENITIES.map((a) => (
                  <li key={a}>
                    <Icon name="check" size={12} /> {a}
                  </li>
                ))}
              </ul>
            </section>

            <section className="pd-sec g-rv">
              <h2>Vị trí</h2>
              <MapEmbed query={`${p.district} Ecopark Văn Giang Hưng Yên`} title={`Bản đồ phân khu ${p.district}`} className="h-[340px] !rounded-[20px] !border-0" />
            </section>
          </div>
          <AgentCard propertyCode={p.code} status={p.status} similarHref="#similar" />
        </div>
      </div>

      {similar.length > 0 && (
        <section id="similar" className="pd-similar">
          <div className="g-wrap">
            <div className="pd-simhead">
              <h2 className="g-h2">Căn tương tự</h2>
              <Link href={`/properties/${typeSlug}`} className="g-btn line">
                Xem tất cả <i>›</i>
              </Link>
            </div>
            <ul className="pd-simgrid">
              {similar.map((s) => (
                <li key={s.code}>
                  <ListingCard p={s} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </Shell>
  );
}
