import type { Config } from "tailwindcss";

// Design tokens: green redesign (forest / lime / bougainvillea) on top of the Figma V2 token names.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Green palette (Moss Island direction). Old token names kept so every page re-themes at once.
        esp: "#10291A", // ink / dark green
        esp2: "#1A4A32",
        espDeep: "#0A2A1B",
        gold: "#0E6B47", // primary accent (emerald)
        goldL: "#C6F35C", // lime highlight
        cream: "#EEF4EA",
        creamT: "#F7FAF4",
        sand: "#CFE3C2",
        muted: "#4E6355",
        soft: "#A9BFAE",
        line: "#D3E2D0",
        lineL: "#E3EDE0",
        ink: "#10291A",
        page: "#F7FAF4",
        price: "#D81B72", // bougainvillea
        verified: "#0E6B47",
        zalo: "#0068FF",
        forest: "#0F3A26",
        lime: "#C6F35C",
        pink: "#D81B72",
        emer: "#0E6B47",
        mist: "#EEF4EA",
        sky: "#B5CEDB",
        ivory: "#F3F3EC",
        navy: "#10291A",
      },
      fontFamily: {
        sans: ["var(--font-mont)", "Montserrat", "system-ui", "sans-serif"],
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
