import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import GreenFx from "@/components/green/GreenFx";
import IntroLoader, { introScript } from "@/components/green/IntroLoader";
import "./globals.css";

// Montserrat with the Vietnamese subset, used by the whole site (Tailwind `font-sans` reads --font-mont).
const mont = Montserrat({ subsets: ["latin", "vietnamese"], weight: ["400", "500", "600", "700", "800", "900"], variable: "--font-mont", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Nguyễn Hồng Tuấn – Bất động sản Ecopark", template: "%s | Nguyễn Hồng Tuấn Ecopark" },
  description: "Mua bán, cho thuê căn hộ, biệt thự, shophouse và hàng dự án tại khu đô thị Ecopark cùng chuyên viên Nguyễn Hồng Tuấn.",
};

export const viewport: Viewport = { themeColor: "#0F3A26" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={mont.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
        <IntroLoader />
        {children}
        <GreenFx />
      </body>
    </html>
  );
}
