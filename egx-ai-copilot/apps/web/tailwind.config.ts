import type { Config } from "tailwindcss";

// Values copied verbatim from 12-Design-Tokens.md — the brass/ticker-tape
// direction, not the generic dark-fintech-neon-green look.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: ["class"],
  theme: {
    extend: {
      colors: {
        "bg-void": "#0A0B0D",
        "bg-panel": "#15171B",
        "bg-panel-raised": "#1D2025",
        brass: "#C9A165",
        "brass-dim": "#8A7448",
        "signal-up": "#3DDC84",
        "signal-down": "#E8685D",
        ink: "#E9E6DF",
        "ink-muted": "#82858C",
        hairline: "rgba(201,161,101,0.16)",
      },
      fontFamily: {
        sans: ["'IBM Plex Sans Arabic'", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
      borderRadius: {
        card: "14px",
      },
      keyframes: {
        "ticker-scroll": {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
      },
      animation: {
        "ticker-scroll": "ticker-scroll 32s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
