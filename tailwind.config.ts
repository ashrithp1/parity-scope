import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#12181B",
        panel: "#1A2226",
        panel2: "#212B30",
        hairline: "#2E3A40",
        paper: "#EDEAE2",
        signal: "#E8A33D",
        signalDim: "#8A6A32",
        mint: "#5FB49C",
        crimson: "#C1594D",
        wire: "#7FA6A0"
      },
      fontFamily: {
        display: [
          "'Arial Narrow'",
          "'Helvetica Neue'",
          "system-ui",
          "sans-serif"
        ],
        mono: [
          "'SFMono-Regular'",
          "Consolas",
          "'Liberation Mono'",
          "Menlo",
          "monospace"
        ],
        body: ["system-ui", "'Segoe UI'", "Roboto", "sans-serif"]
      },
      backgroundImage: {
        grid:
          "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)"
      },
      backgroundSize: {
        grid: "24px 24px"
      }
    }
  },
  plugins: []
};

export default config;
