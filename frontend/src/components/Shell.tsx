import type { ReactNode } from "react";
import GreenNav from "./green/GreenNav";
import GreenFooter from "./green/GreenFooter";
import { LeadProvider } from "./LeadProvider";
import { AuthProvider } from "@/lib/auth";
import { type Lang } from "@/lib/i18n";
import { getProperties, TYPE_SLUG } from "@/lib/api";

/** Page chrome shared by every route except the homepage: fixed green nav, page, contact band + footer. */
export default async function Shell({ children, lang = "vi" }: { children: ReactNode; lang?: Lang }) {
  const all = await getProperties();
  const counts = Object.fromEntries(Object.entries(TYPE_SLUG).map(([type, slug]) => [slug, all.filter((p) => p.type === type).length]));
  const byDistrict = new Map<string, number>();
  all.forEach((p) => byDistrict.set(p.district, (byDistrict.get(p.district) ?? 0) + 1));
  const districts = [...byDistrict].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  return (
    <AuthProvider>
      <LeadProvider lang={lang}>
        <GreenNav lang={lang} counts={counts} districts={districts} />
        <main style={{ paddingTop: 74 }}>{children}</main>
        <GreenFooter lang={lang} />
      </LeadProvider>
    </AuthProvider>
  );
}
