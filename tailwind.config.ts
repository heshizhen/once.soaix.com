import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // 沿用原有 token 名称，所以聊天页、告别页、安全页会自动换上新配色
        once: {
          canvas: "#050507",
          surface: "#121216",
          elevated: "#1D1D22",
          border: "#2C2C31",
          primary: "#F5F5F7",
          secondary: "#A1A1A6",
          muted: "#6E6E73",
          accent: "#0A84FF",
          accentHover: "#409CFF",
          calm: "#30D158",
          warn: "#FF9F0A",
          critical: "#FF453A",
          violet: "#BF5AF2",
          cyan: "#64D2FF",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Display",
          "SF Pro Text",
          "PingFang SC",
          "Inter",
          "Noto Sans SC",
          "system-ui",
          "sans-serif",
        ],
        mono: [
          "SF Mono",
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "monospace",
        ],
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.375rem",
        "3xl": "1.75rem",
      },
      transitionTimingFunction: {
        apple: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
      animation: {
        "pulse-slow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "radar": "radar 3.2s cubic-bezier(0.2, 0.6, 0.3, 1) infinite",
        "float": "float 7s ease-in-out infinite",
        "breathe": "breathe 2.4s ease-in-out infinite",
      },
      keyframes: {
        radar: {
          "0%": { transform: "scale(0.35)", opacity: "0.7" },
          "100%": { transform: "scale(1.5)", opacity: "0" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        breathe: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.45", transform: "scale(0.82)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
