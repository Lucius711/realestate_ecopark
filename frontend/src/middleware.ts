import { NextResponse, type NextRequest } from "next/server";

/**
 * Language routing. Pages live under app/[lang]: English is served at /en/…, Vietnamese at the bare path
 * (rewritten internally to /vi/…), and /vi/… redirects to the bare path so each page has one Vietnamese URL.
 */
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname === "/en" || pathname.startsWith("/en/")) return NextResponse.next();
  if (pathname === "/vi" || pathname.startsWith("/vi/")) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }
  const url = req.nextUrl.clone();
  url.pathname = `/vi${pathname === "/" ? "" : pathname}`;
  url.search = search;
  return NextResponse.rewrite(url);
}

// Skip Next internals, the admin app, API routes and files with an extension (images, video, favicon…).
export const config = { matcher: ["/((?!_next|admin|api|.*\\..*).*)"] };
