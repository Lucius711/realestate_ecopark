import Image from "next/image";
import Link from "next/link";
import GreenNav from "../green/GreenNav";
import GreenFooter from "../green/GreenFooter";
import StoryHero from "../green/StoryHero";
import FeaturedFlood from "../green/FeaturedFlood";
import VideoReel from "../green/VideoReel";
import CountUp from "../green/CountUp";
import ScrollWords from "../green/ScrollWords";
import ListingCard from "../ListingCard";
import { LeadProvider } from "../LeadProvider";
import { AuthProvider } from "@/lib/auth";
import { getLatestProject, getProject, getProperties, getTestimonials, getVideos, TYPE_SLUG } from "@/lib/api";
import { CONTACT } from "@/lib/contact";
import { dict, type Lang } from "@/lib/i18n";
import type { PropertyType } from "@/lib/types";

const TYPES: PropertyType[] = ["rent", "resale", "project"];

/**
 * Homepage, green design: pinned story hero (Moss Island) → "Gặp Tuấn" panel with live stats → colour-flood featured rows →
 * video reviews → latest project → testimonials → contact. All data comes from the API (seed.json in local dev).
 */
export default async function HomePage({ lang }: { lang: Lang }) {
  const t = dict[lang];
  const g = t.green;
  const [props, videos, testimonials, latest] = await Promise.all([getProperties(), getVideos(), getTestimonials(), getLatestProject()]);
  const project = latest ? await getProject(latest.slug) : null;

  // Pinned first ("Ghim lên trang chủ"); the API already returns newest first and sort is stable.
  const sorted = [...props].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  const cards = Object.fromEntries(TYPES.map((k) => [k, sorted.filter((p) => p.type === k).slice(0, 3).map((p) => <ListingCard key={p.code} p={p} lang={lang} />)])) as Record<PropertyType, React.ReactNode[]>;
  const counts = Object.fromEntries(TYPES.map((k) => [TYPE_SLUG[k], props.filter((p) => p.type === k).length]));

  // District hotspots: listing count per phân khu, linked to the type with the most listings there.
  const byDistrict = new Map<string, Record<PropertyType, number>>();
  props.forEach((p) => {
    const m = byDistrict.get(p.district) ?? { rent: 0, resale: 0, project: 0 };
    m[p.type]++;
    byDistrict.set(p.district, m);
  });
  // "from" prices per district for the hotspot cards: cheapest rent (triệu/tháng) and cheapest purchase (tỷ / triệu)
  const vnd = (m: number) => (m >= 1000 ? `${(m / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ` : `${m.toLocaleString("vi-VN")} tr`);
  const districts = [...byDistrict]
    .map(([name, m]) => {
      const inD = sorted.filter((p) => p.district === name);
      const rent = inD.filter((p) => p.type === "rent").map((p) => p.priceMillion);
      const sale = inD.filter((p) => p.type !== "rent").map((p) => p.priceMillion);
      return {
        name,
        count: m.rent + m.resale + m.project,
        slug: TYPE_SLUG[TYPES.reduce((a, b) => (m[b] > m[a] ? b : a))],
        img: inD[0]?.images[0] ?? null,
        rentFrom: rent.length ? `${vnd(Math.min(...rent))}/tháng` : null,
        saleFrom: sale.length ? vnd(Math.min(...sale)) : null,
        types: m,
      };
    })
    .sort((a, b) => b.count - a.count);

  const stats: [number | string, string][] = [
    [props.length, g.stats[0]],
    [byDistrict.size, g.stats[1]],
    [videos.length, g.stats[2]],
    [CONTACT.tiktokFollowers, g.stats[3]],
  ];

  return (
    <AuthProvider>
      <LeadProvider lang={lang}>
        <GreenNav lang={lang} counts={counts} districts={districts} overlay />
        <main>
          <StoryHero lang={lang} />

          <section className="g-panel" id="gap-tuan">
            <div className="g-wrap">
              <ScrollWords
                text={
                  lang === "vi"
                    ? "Mình là Tuấn — sống và làm việc ở Ecopark hơn 7 năm. Mỗi căn mình giới thiệu, mình đều đã tận mắt đến xem."
                    : "I'm Tuan — I have lived and worked in Ecopark for over 7 years. Every home I show you, I have seen with my own eyes."
                }
                accent={lang === "vi" ? ["ecopark", "tận", "mắt"] : ["ecopark", "own", "eyes"]}
              />
              <div className="g-meet">
                <div className="g-photo g-rv">
                  <Image src="/images/tuan-ecopark.webp" alt="Anh Nguyễn Hồng Tuấn tại sảnh Ecopark" fill sizes="(min-width:980px) 45vw, 100vw" />
                  <div className="sig">
                    <div>
                      <b>Nguyễn Hồng Tuấn</b>
                      <small>{g.role}</small>
                    </div>
                    <Link href="/about" className="g-chip">
                      {t.meet.cta.charAt(0) + t.meet.cta.slice(1).toLowerCase()}
                    </Link>
                  </div>
                </div>
                <div className="g-rv">
                  <span className="g-chip pink">{g.meet}</span>
                  <h2 className="g-h2">{t.meet.title}</h2>
                  <p className="g-lede">{t.meet.body}</p>
                  <ul className="g-vals">
                    {t.meet.values.map((v) => (
                      <li key={v}>{v.replace("\n", " ")}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="g-stats">
                {stats.map(([v, l]) => (
                  <div key={l} className="g-stat g-rv">
                    <CountUp value={v} />
                    <span>{l}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <FeaturedFlood lang={lang} cards={cards} />

          <VideoReel lang={lang} videos={videos} />

          {project && (
            <section className="g-proj">
              <div className="g-wrap">
                <div className="g-pcard g-rv">
                  <Image src={project.heroImage} alt="" fill sizes="(min-width:1240px) 1240px, 100vw" />
                  <div className="in">
                    <span className="g-chip pink">{g.projChip(project.location)}</span>
                    <h2 className="g-h2">{project.name}</h2>
                    <p>{project.summary}</p>
                    {project.facts?.length > 0 && (
                      <div className="g-facts">
                        {project.facts.map((f) => (
                          <div key={f.label}>
                            <b>{f.value}</b>
                            <span>{f.label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <Link className="g-btn lime" href={`/projects/${project.slug}`}>
                      {g.projCta} <i>›</i>
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          )}

          {testimonials.length > 0 && (
            <section className="g-rev">
              <div className="g-wrap">
                <span className="g-chip">{g.revChip}</span>
                <h2 className="g-h2">{g.revTitle}</h2>
                <div className="g-rgrid">
                  {testimonials.slice(0, 2).map((q) => (
                    <figure key={q.id} className="g-q g-rv">
                      <div>
                        <div className="g-stars" aria-label={`${q.rating}/5`}>
                          {"★".repeat(q.rating)}
                        </div>
                        <p>“{q.quote}”</p>
                      </div>
                      <figcaption className="who">
                        <span className="av">{q.avatar ? <Image src={q.avatar} alt="" fill sizes="44px" /> : q.name.split(" ").pop()?.[0]}</span>
                        <span>
                          <b>{q.name}</b>
                          <small>{q.deal}</small>
                        </span>
                      </figcaption>
                    </figure>
                  ))}
                  <div className="g-snap g-rv">
                    <Image src="/images/clients/client-1.webp" alt="Tuấn cùng khách hàng" fill sizes="(min-width:980px) 30vw, 100vw" />
                    <span>{g.handover}</span>
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>
        <GreenFooter lang={lang} />
      </LeadProvider>
    </AuthProvider>
  );
}
