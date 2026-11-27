import type { Lang } from "./i18n";

export const LANGS: Lang[] = ["vi", "en"];

/** Internal link for a language: Vietnamese keeps the bare path, English lives under /en. Hashes and external URLs pass through. */
export const lh = (lang: Lang, path: string) => {
  if (lang === "vi" || !path.startsWith("/") || path.startsWith("/en/") || path === "/en" || /^\/en[?#]/.test(path) || path.startsWith("/admin")) return path;
  // "/", "/#video", "/?x=1" → "/en", "/en#video", "/en?x=1"
  return path === "/" || path[1] === "#" || path[1] === "?" ? `/en${path.slice(1)}` : `/en${path}`;
};

/** The same page in the other language (used by the VI/EN switch). */
export const switchLang = (path: string, to: Lang) => {
  const bare = path === "/en" ? "/" : path.startsWith("/en/") ? path.slice(3) : path;
  return lh(to, bare);
};

export const isLang = (v: string): v is Lang => v === "vi" || v === "en";

/** Language of a page under app/[lang] (the layout already 404s anything else). */
export async function pageLang(params: Promise<{ lang: string }>): Promise<Lang> {
  const { lang } = await params;
  return isLang(lang) ? lang : "vi";
}
