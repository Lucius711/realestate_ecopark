import type { Metadata } from "next";
import Shell from "@/components/Shell";
import MeetTuan from "@/components/home/MeetTuan";
import { dict } from "@/lib/i18n";
import { pageLang } from "@/lib/href";
import { tp } from "@/lib/i18n-pages";

type P = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: P): Promise<Metadata> => tp(await pageLang(params)).meta.about;

// shortcut: stats + awards are the Figma sample values ("Thành tích mẫu") — replace with anh Tuấn's real ones before launch.
// Labels live in i18n-pages (about.stats / about.awards), in this order.
const STATS = ["#1", "#1", "600+", "8", "4.9★"];

/** Laurel wreath badge (Figma "Why work with me" awards row). */
function Laurel({ label }: { label: string }) {
  const leaves = Array.from({ length: 6 }, (_, i) => 130 + i * 24);
  return (
    <li className="relative flex size-[84px] items-center justify-center">
      <svg viewBox="0 0 84 84" className="absolute inset-0 text-white" aria-hidden>
        {[1, -1].map((side) =>
          leaves.map((deg) => {
            const ang = side === 1 ? deg : 540 - deg; // left arc, mirrored to the right
            const a = (ang * Math.PI) / 180;
            const x = 42 + 34 * Math.cos(a);
            const y = 42 - 34 * Math.sin(a);
            return <ellipse key={`${side}${deg}`} cx={x} cy={y} rx="2.6" ry="6.5" fill="currentColor" transform={`rotate(${-ang + side * 25} ${x} ${y})`} />;
          }),
        )}
        <text x="42" y="22" textAnchor="middle" fontSize="7" fill="currentColor">★</text>
      </svg>
      <span className="relative whitespace-pre-line text-center text-[8px] font-semibold leading-tight text-white">{label}</span>
    </li>
  );
}

/** Figma 59:943 "V2 — Trang Về tôi": Meet Tuấn + "Tại sao chọn tôi". */
export default async function AboutPage({ params }: P) {
  const lang = await pageLang(params);
  const t = tp(lang).about;
  return (
    <Shell lang={lang}>
      <MeetTuan t={dict[lang].meet} aboutHref="#contact" heading={t.heading} lang={lang} />
      <section className="gutter flex flex-col items-center gap-12 bg-[#262626] py-20 text-white">
        <div className="text-center">
          <p className="text-[20px] font-semibold tracking-[0.06em]">{t.why}</p>
          <h2 className="text-[44px] font-semibold md:text-[64px]">{t.choose}</h2>
        </div>
        <dl className="grid w-full grid-cols-2 gap-8 md:grid-cols-5">
          {STATS.map((value, k) => (
            <div key={k} className="flex flex-col items-center gap-2 text-center">
              <dd className="text-[40px] font-semibold">{value}</dd>
              <dt className="whitespace-pre-line text-[12px] font-medium tracking-[0.04em] text-white/75">{t.stats[k]}</dt>
            </div>
          ))}
        </dl>
        <ul className="flex flex-wrap justify-center gap-x-8 gap-y-5">
          {t.awards.map((a) => (
            <Laurel key={a} label={a} />
          ))}
        </ul>
      </section>
    </Shell>
  );
}
