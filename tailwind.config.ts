import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F7F6F2",
        surface: "#FFFFFF",
        "surface-alt": "#ECEAE3",
        "surface-dark": "#191B19",
        ink: "#191B19",
        "ink-muted": "#74766F",
        muted: "#74766F",
        "ink-inverse": "#F7F6F2",
        line: "#DEDCD3",
        "line-strong": "#C8C5BA",
        signal: {
          DEFAULT: "#E85D3F",
          soft: "#FCEAE6",
          dark: "#C94A2E",
        },
        success: {
          DEFAULT: "#20865A",
          soft: "#E8F5EF",
        },
        info: {
          DEFAULT: "#3976B8",
          soft: "#EAF2FA",
        },
        warn: {
          DEFAULT: "#C48A28",
          soft: "#FBF4E4",
        },
        danger: {
          DEFAULT: "#C4432B",
          soft: "#FCEAE8",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      maxWidth: {
        content: "1200px",
        wide: "1320px",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(25,27,25,0.04), 0 8px 24px rgba(25,27,25,0.04)",
        lift: "0 4px 12px rgba(25,27,25,0.06), 0 20px 40px rgba(25,27,25,0.06)",
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
      },
      letterSpacing: {
        tightish: "-0.015em",
      },
    },
  },
  plugins: [],
};

export default config;
