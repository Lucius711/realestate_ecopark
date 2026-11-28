import type { Config } from "tailwindcss";

// Design tokens: minimal black / white with a yellow accent, on top of the Figma V2 token names.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Direction B: warm off-white, charcoal, soft gold accent; bright green only as a sparing second accent.
      // Old token names are kept so every page re-themes at once.
      colors: {
        esp: "#1A1A1A", // ink
        esp2: "#262626",
        espDeep: "#0A0A0A",
        gold: "#1A1A1A", // links / outlines (was the green primary)
        goldL: "#C9A227", // yellow accent
        cream: "#F2EFE8",
        creamT: "#FAF8F3",
        sand: "#E6E1D6",
        muted: "#5E5A52",
        soft: "#736E66", // lightest grey that still passes AA on white
        line: "#E4E0D7",
        lineL: "#ECE8E0",
        ink: "#1A1A1A",
        page: "#FAF8F3",
        price: "#1A1A1A",
        verified: "#15803D", // text-safe green (secondary accent)
        zalo: "#0068FF",
        forest: "#1A1A1A",
        lime: "#C9A227", // soft gold accent (name kept from the green theme)
        green: "#4ADE80", // bright green, sparing: dots, small fills
        pink: "#1A1A1A",
        emer: "#15803D",
        mist: "#F2EFE8",
        sky: "#B5CEDB",
        ivory: "#FAFAF9",
        navy: "#1A1A1A",
      },
      borderRadius: { none: "0", sm: "6px", DEFAULT: "10px", md: "10px", lg: "14px", xl: "14px", "2xl": "14px", "3xl": "14px", full: "9999px" }, // same scale as --g-r-s / --g-r
      fontFamily: {
        sans: ["var(--font-sans)", "Manrope", "Arial", "sans-serif"],
      },
      maxWidth: { site: "1200px" },
      keyframes: {
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } },
      },
      animation: { fadeIn: "fadeIn .5s ease-out" },
    },
  },
  plugins: [],
};
export default config;
