import { Manrope } from "next/font/google";

// The one typeface of the site (light weights, Vietnamese subset). Tailwind `font-sans` reads --font-sans.
export const sans = Manrope({ subsets: ["latin", "vietnamese"], weight: ["300", "400", "500", "600", "700"], variable: "--font-sans", display: "swap" });
