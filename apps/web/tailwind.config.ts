import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        campus: {
          indigo: "#4f46e5",
          teal: "#0d9488",
        },
      },
    },
  },
  plugins: [],
};

export default config;
