import { Montserrat } from "next/font/google";

// Montserrat with the Vietnamese subset, used by the whole site (Tailwind `font-sans` reads --font-mont).
export const mont = Montserrat({ subsets: ["latin", "vietnamese"], weight: ["400", "500", "600", "700", "800", "900"], variable: "--font-mont", display: "swap" });
