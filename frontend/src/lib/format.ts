import type { Property } from "./types";
import type { Lang } from "./i18n";
import { tp } from "./i18n-pages";

export const areaLabel = (p: Property, lang: Lang = "vi") => `${p.areaM2} m²${p.landArea ? tp(lang).format.land : ""}`;

/** Price per m²: "219k/m²" for rent (monthly), "50,7 tr/m²" (en: "50.7m/m²") for sale. */
export function pricePerM2(p: Property, lang: Lang = "vi") {
  if (!p.areaM2) return "";
  const f = tp(lang).format;
  const v = p.priceMillion / p.areaM2;
  return p.type === "rent" ? f.perM2Rent(Math.round(v * 1000)) : f.perM2Sale(v.toFixed(1).replace(".", f.decimal));
}

/** Management fee per m² per month, or "Theo BQL" while the building has none. */
export const feePerM2 = (fee?: number | null, lang: Lang = "vi") => (fee ? tp(lang).format.fee(fee.toLocaleString(tp(lang).common.dateLocale)) : tp(lang).format.byBql);
