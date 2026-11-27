import Image from "next/image";
import { Icon } from "../Icons";
import BookingForm from "./BookingForm";
import { CONTACT } from "@/lib/contact";
import type { PropertyStatus } from "@/lib/types";

const NOTICE: Partial<Record<PropertyStatus, { title: string; text: string }>> = {
  deposit: { title: "Căn này đã có khách đặt cọc", text: "Nếu giao dịch không thành, anh Tuấn sẽ báo lại. Trong lúc chờ, xem các căn tương tự đang trống." },
  sold: { title: "Căn này đã giao dịch", text: "Anh Tuấn vẫn còn nhiều căn tương tự trong cùng phân khu — xem bên dưới hoặc gọi để được gợi ý." },
};

/** Sticky agent card (forest glass): call + Zalo, then the "Đặt lịch xem nhà" form, or a pointer to similar listings once deposited/sold. */
export default function AgentCard({ propertyCode, source, status = "available", similarHref }: { propertyCode?: string; source?: string; status?: PropertyStatus; similarHref?: string }) {
  const notice = NOTICE[status];
  return (
    <aside className="pd-agent">
      <div className="who">
        <span className="ph">
          <Image src="/images/tuan-portrait.webp" alt="" fill sizes="60px" />
        </span>
        <div>
          <p className="nm">Nguyễn Hồng Tuấn</p>
          <p className="rl">Chuyên viên bất động sản Ecopark</p>
        </div>
      </div>
      <div className="cta">
        <a href={`tel:${CONTACT.phoneTel}`} className="g-btn lime">
          <Icon name="phone" size={15} /> Gọi {CONTACT.phone}
        </a>
        <a href={CONTACT.zalo} target="_blank" rel="noopener noreferrer" className="g-btn line">
          Nhắn Zalo
        </a>
      </div>
      {notice ? (
        <div role="status" className="box">
          <p className="t">{notice.title}</p>
          <p className="d">{notice.text}</p>
          {similarHref && (
            <a href={similarHref} className="g-btn lime">
              Xem căn tương tự <i>›</i>
            </a>
          )}
        </div>
      ) : (
        <div className="box">
          <p className="t">Đặt lịch xem nhà</p>
          <BookingForm propertyCode={propertyCode} source={source} cta="Đặt lịch xem" />
        </div>
      )}
      <p className="ft">Phản hồi trong 15 phút · Miễn phí dẫn xem</p>
    </aside>
  );
}
