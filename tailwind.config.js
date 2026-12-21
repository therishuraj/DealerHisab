/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Brand greens (navbar gradient uses these)
        brand: {
          50:  "#f0fdf4",
          100: "#dcfce7",
          200: "#bbf7d0",
          500: "#22c55e",
          600: "#16a34a",
          700: "#15803d",
          800: "#166534",
          900: "#14532d",
        },
        saffron: {
          400: "#fb923c",
          500: "#f97316",
          600: "#ea580c",
        },
        // Neumorphism light tokens
        nm: {
          bg:    "#e8ecf1",
          dark:  "#c5cad3",
          light: "#ffffff",
          primary:   "#4a7c59",
          primaryL:  "#6b9e7c",
          primaryD:  "#2f5940",
          accent:    "#e8942a",
          text:      "#2d3748",
          muted:     "#718096",
          subtle:    "#a0aec0",
          success:   "#48bb78",
          warning:   "#ed8936",
        },
      },
      boxShadow: {
        "nm-raised":    "8px 8px 16px #c5cad3, -8px -8px 16px #ffffff",
        "nm-raised-sm": "4px 4px 8px #c5cad3, -4px -4px 8px #ffffff",
        "nm-raised-lg": "14px 14px 28px #c5cad3, -14px -14px 28px #ffffff",
        "nm-pressed":   "inset 4px 4px 8px #c5cad3, inset -4px -4px 8px #ffffff",
        "nm-flat":      "3px 3px 6px #c5cad3, -3px -3px 6px #ffffff",
      },
      backgroundImage: {
        "nm-primary":  "linear-gradient(145deg, #5a8e6b, #3a6448)",
        "nm-hero":     "linear-gradient(160deg, #2f5940, #4a7c59, #6b9e7c)",
        "nm-secondary":"linear-gradient(145deg, #f0f4f8, #d9dde3)",
        "nm-whatsapp": "linear-gradient(145deg, #25d366, #128c3f)",
      },
    },
  },
  plugins: [],
}
