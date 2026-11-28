import type { Metadata, Viewport } from "next";
import { sans } from "@/lib/fonts";
import "../globals.css";

// The admin app has its own root layout (Vietnamese only, no intro / page transitions).
export const metadata: Metadata = { title: { default: "Quản trị website", template: "%s | Quản trị" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#111111" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
