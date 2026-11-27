import type { Lang } from "./i18n";

/**
 * English rendering of the short, patterned listing fields that admin types in Vietnamese
 * (price label, floor, direction, furniture, legal status). Free text — titles, descriptions,
 * district and building names — is shown as written. Unknown values pass through unchanged.
 */
const WORDS: Record<string, string> = {
  "Đông Nam": "South-East", "Đông Bắc": "North-East", "Tây Nam": "South-West", "Tây Bắc": "North-West",
  "Đông": "East", "Tây": "West", "Nam": "South", "Bắc": "North",
  "Đầy đủ": "Fully furnished", "Cơ bản": "Basic", "Không": "Unfurnished", "Nội thất cơ bản": "Basic", "Nội thất đầy đủ": "Fully furnished",
  "Sổ hồng": "Pink book (title)", "Sổ đỏ": "Red book (title)", "HĐMB": "Sale contract",
  "Tầng cao": "High floor", "Tầng trung": "Mid floor", "Tầng thấp": "Low floor", "Kinh doanh": "Commercial",
};

const num = (v: string) => v.replace(",", ".");

export function dataEn(lang: Lang, v: string | null | undefined): string {
  if (!v || lang === "vi") return v ?? "";
  return v
    .split(" · ")
    .map((part) => {
      const p = part.trim();
      if (WORDS[p]) return WORDS[p];
      let m;
      if ((m = p.match(/^Từ\s+(.+)$/i))) return `From ${dataEn(lang, m[1])}`;
      if ((m = p.match(/^([\d.,]+)\s*triệu\/tháng$/i))) return `${num(m[1])}m VND/month`;
      if ((m = p.match(/^([\d.,]+)\s*tr\/tháng$/i))) return `${num(m[1])}m VND/month`;
      if ((m = p.match(/^([\d.,]+)\s*tỷ$/i))) return `${num(m[1])}bn VND`;
      if ((m = p.match(/^([\d.,]+)\s*triệu$/i))) return `${num(m[1])}m VND`;
      if ((m = p.match(/^Tầng\s+(\d+)$/i))) return `Floor ${m[1]}`;
      if ((m = p.match(/^(\d+)\s*tầng$/i))) return `${m[1]} storeys`;
      if ((m = p.match(/^Bàn giao\s+(\d{4})$/i))) return `Handover ${m[1]}`;
      return p;
    })
    .join(" · ");
}
