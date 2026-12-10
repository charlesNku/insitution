/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#142c32",
        muted: "#6d7f83",
        canvas: "#f4f7f6",
        teal: { 50: "#edf8f6", 100: "#d9f0eb", 600: "#0f766e", 700: "#0d625c" },
      },
      boxShadow: { card: "0 8px 26px rgba(20, 44, 50, 0.045)" },
    },
  },
  plugins: [],
};
