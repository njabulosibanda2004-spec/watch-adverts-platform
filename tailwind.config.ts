import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        nust: "#a855f7",
        gold: "#67e8f9",
        money: "#06b6d4",
        ink: "#f7f7fb",
        mist: "#09090f",
      },
      boxShadow: {
        card: "0 18px 55px rgba(0, 0, 0, 0.22), inset 0 1px rgba(255, 255, 255, 0.035)",
      },
    },
  },
  plugins: [],
};

export default config;
