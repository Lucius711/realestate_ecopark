import Image from "next/image";
import { Icon } from "../Icons";
import BookingForm from "./BookingForm";
import { CONTACT } from "@/lib/contact";
import type { PropertyStatus } from "@/lib/types";
import type { Lang } from "@/lib/i18n";
import { tp } from "@/lib/i18n-pages";


/** Sticky agent card (forest glass): call + Zalo, then the "Đặt lịch xem nhà" form, or a pointer to similar listings once deposited/sold. */
export default function AgentCard({ propertyCode, source, status = "available", similarHref, lang = "vi" }: { propertyCode?: string; source?: string; status?: PropertyStatus; similarHref?: string; lang?: Lang }) {
  const t = tp(lang);
  const d = t.detail;
  const notice = status === "deposit" || status === "sold" ? d.notice[status] : undefined;
  return (
    <aside className="pd-agent">
      <div className="who">
        <span className="ph">
          <Image src="/images/tuan-portrait.webp" alt="" fill sizes="60px" />
        </span>
        <div>
          <p className="nm">{t.common.brand}</p>
          <p className="rl">{d.role}</p>
        </div>
      </div>
      <div className="cta">
        <a href={`tel:${CONTACT.phoneTel}`} className="g-btn lime">
          <Icon name="phone" size={15} /> {t.common.call} {CONTACT.phone}
        </a>
        <a href={CONTACT.zalo} target="_blank" rel="noopener noreferrer" className="g-btn line">
          {t.common.zalo}
        </a>
      </div>
      {notice ? (
        <div role="status" className="box">
          <p className="t">{notice.title}</p>
          <p className="d">{notice.text}</p>
          {similarHref && (
            <a href={similarHref} className="g-btn lime">
              {d.similarCta} <i>›</i>
            </a>
          )}
        </div>
      ) : (
        <div className="box">
          <p className="t">{d.book}</p>
          <BookingForm propertyCode={propertyCode} source={source} cta={d.bookCta} />
        </div>
      )}
      <p className="ft">{d.reply}</p>
    </aside>
  );
}
