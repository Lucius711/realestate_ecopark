import type { Metadata } from "next";
import Link from "@/components/L";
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
import { feePerM2, pricePerM2 } from "@/lib/format";
import { LANGS, pageLang } from "@/lib/href";
import { tp } from "@/lib/i18n-pages";
import { dataEn } from "@/lib/data-en";
import { videoFromUrl, verifiedLabel } from "@/lib/video";

type P = { params: Promise<{ lang: string; code: string }> };
export const revalidate = 60;
export const generateStaticParams = () => LANGS.flatMap((lang) => seedProperties.map((p) => ({ lang, code: p.code })));

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await getProperty((await params).code);
  return p ? { title: `${p.title} – ${p.priceLabel}`, description: p.description, openGraph: { images: [p.images[0]] } } : {};
}

// Monthly-cost lines are edited in admin (Vietnamese); the usual ones get an English label on /en.
const COST_EN: Record<string, string> = { "Điện": "Electricity", "Nước": "Water", "Gửi xe máy": "Motorbike parking", "Gửi ô tô": "Car parking", Internet: "Internet" };
const costEn = (v: string) =>
  v.replace(/^Khoảng\s*/i, "About ").replace(/(\d)\.(?=\d{3})/g, "$1,").replace(/đ\//g, " VND/").replace(/tháng/g, "month");

/**
 * Property detail, green system: full-bleed photo hero (shared-element target of the listing card, see GreenFx),
 * big key numbers, then the details beside a sticky agent card, then similar homes.
 * Listing content (title, description, district, price label) comes from the API as written.
 */
export default async function DetailPage({ params }: P) {
  const lang = await pageLang(params);
  const t = tp(lang);
  const d = t.detail;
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
    ["floor", d.facts.building, p.building?.name],
    ["compass", d.facts.direction, dataEn(lang, p.direction)],
    ["sofa", d.facts.furniture, dataEn(lang, p.furniture)],
    ["doc", d.facts.legal, dataEn(lang, p.legal)],
  ];
  // Management fee comes from the building; the rest of the monthly costs are the same for every listing.
  const fee = p.building?.managementFee;
  const costs: [string, string][] = [
    [d.mgmtFee, fee ? `${feePerM2(fee, lang)} (${d.approx(Math.round(fee * p.areaM2).toLocaleString(t.common.dateLocale))})` : t.format.byBql],
    ...livingCosts.map((c): [string, string] =>
      lang === "en" ? [COST_EN[c.label] ?? c.label, c.value ? costEn(c.value) : d.contactPrice] : [c.label, c.value || d.contactPrice],
    ),
  ];

  const keys: [string, string | number | null | undefined, string][] = [
    [d.keys.area, p.areaM2, p.landArea ? d.landUnit : "m²"],
    [d.keys.beds, p.bedrooms, d.rooms],
    [d.keys.baths, p.bathrooms, d.rooms],
    [d.keys.floor, dataEn(lang, p.floorLabel?.replace(/^tầng\s+(?=\d)/i, "")) || null, ""],
  ];
  const TAG = { rent: "rent", resale: "resale", project: "project" } as const;
  return (
    <Shell lang={lang}>
      <section className="pd-hero">
        <PdGallery code={p.code} images={p.images} title={p.title} video={videoFromUrl(p.videoUrl, d.videoReview(p.title), p.images[0])} />
        <div className="pd-shade" aria-hidden />
        <div className="g-wrap pd-head">
          <nav className="crumb" aria-label="Breadcrumb">
            <Link href="/">{t.common.home}</Link> › <Link href={`/properties/${typeSlug}`}>{d.crumbType[p.type]}</Link> › {p.code}
          </nav>
          <div className="g-tags">
            <span className={`g-tag ${TAG[p.type]}`}>{d.crumbType[p.type]}</span>
            {p.status === "deposit" && <span className="g-tag dep">{d.deposit}</span>}
            {p.status === "sold" && <span className="g-tag sold">{d.sold}</span>}
            {p.verifiedAt && <span className="g-tag" title={d.verifiedTitle}>✓ {verifiedLabel(p.verifiedAt, lang)}</span>}
            {p.legal && <span className="g-tag">{dataEn(lang, p.legal)}</span>}
          </div>
          <h1>{p.title}</h1>
          <p className="where">
            <Icon name="pin" size={15} /> {p.district}
            {p.building ? ` · ${p.building.name}` : ""} · {d.where}
          </p>
          <div className="pd-price">
            <div>
              <small>{p.type === "rent" ? d.rentPrice : d.salePrice}</small>
              <b>{dataEn(lang, p.priceLabel)}</b>
            </div>
            <div>
              <small>{d.unitPrice}</small>
              <span>{pricePerM2(p, lang)}</span>
            </div>
            <div className="act">
              <FavoriteButton code={p.code} withLabel className="pd-ghost" />
              <a
                className="pd-ghost"
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`https://nguyentuanecopark.vn/property/${p.code}`)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="share" size={15} /> {d.share}
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="pd-body">
        <div className="g-wrap pd-grid">
          <div className="pd-main">
            <section className="pd-keys g-rv" aria-label={d.keysAria}>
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
              <h2>{d.about}</h2>
              <p className="pd-desc">{p.description}</p>
            </section>

            <section className="pd-sec g-rv">
              <h2>{d.details}</h2>
              <dl className="pd-facts">
                {facts
                  .filter(([, , v]) => v) // area, rooms and floor are the big numbers above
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
              <h2>{d.costs}</h2>
              <dl className="pd-costs">
                {costs.map(([label, v]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="pd-note">{d.costsNote}</p>
            </section>

            <section className="pd-sec g-rv">
              <h2>{d.amenities}</h2>
              <ul className="pd-amen">
                {d.amenityList.map((a) => (
                  <li key={a}>
                    <Icon name="check" size={12} /> {a}
                  </li>
                ))}
              </ul>
            </section>

            <section className="pd-sec g-rv">
              <h2>{d.location}</h2>
              <MapEmbed query={`${p.district} Ecopark Văn Giang Hưng Yên`} title={d.mapTitle(p.district)} className="h-[340px] !rounded-[20px] !border-0" lang={lang} />
            </section>
          </div>
          <AgentCard lang={lang} propertyCode={p.code} status={p.status} similarHref="#similar" />
        </div>
      </div>

      {similar.length > 0 && (
        <section id="similar" className="pd-similar">
          <div className="g-wrap">
            <div className="pd-simhead">
              <h2 className="g-h2">{d.similar}</h2>
              <Link href={`/properties/${typeSlug}`} className="g-btn line">
                {d.seeAll} <i>›</i>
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
