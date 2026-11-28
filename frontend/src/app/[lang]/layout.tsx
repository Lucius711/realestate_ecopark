import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import GreenFx from "@/components/green/GreenFx";
import IntroLoader, { introScript } from "@/components/green/IntroLoader";
import { sans } from "@/lib/fonts";
import { LANGS, isLang } from "@/lib/href";
import { LangProvider } from "@/lib/lang";
import { tp } from "@/lib/i18n-pages";
import "../globals.css";

// No `dynamicParams = false` here: it would also apply to /property/[code] and /projects/[slug], turning every listing
// added after the build into a 404. Unknown languages cannot reach this layout anyway (middleware sends them to /vi/…).
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));
export const viewport: Viewport = { themeColor: "#111111" };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const m = tp(isLang(lang) ? lang : "vi").meta;
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: m.title, template: m.template },
    description: m.description,
  };
}

/** Root layout of the public site, one per language. */
export default async function RootLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={lang} className={sans.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
        <LangProvider lang={lang}>
          <IntroLoader />
          {children}
          <GreenFx />
        </LangProvider>
      </body>
    </html>
  );
}
