/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      colors: {
        obsidian: "#0B0B0D",
        surface: "#141418",
        concrete: "#F4F4F0",
        acid: "#CCFF00",
        cyber: "#00FF66",
        alert: "#FF2A4B",
        cyanx: "#00F0FF",
      },
    },
  },
  plugins: [],
};
