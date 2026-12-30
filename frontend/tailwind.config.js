import animate from "tailwindcss-animate";

const token = name => `hsl(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Outfit Variable", "Outfit", "ui-sans-serif", "system-ui", "sans-serif"] },
      // Every colour in the app comes from the tokens in src/index.css.
      colors: {
        background: token("background"), foreground: token("foreground"),
        card: { DEFAULT: token("card"), foreground: token("foreground") },
        popover: { DEFAULT: token("popover"), foreground: token("foreground") },
        primary: { DEFAULT: token("primary"), foreground: token("primary-foreground") },
        secondary: { DEFAULT: token("muted"), foreground: token("foreground") },
        muted: { DEFAULT: token("muted"), foreground: token("muted-foreground") },
        accent: { DEFAULT: token("muted"), foreground: token("foreground") },
        brand: { DEFAULT: token("brand"), foreground: token("brand-foreground"), ink: token("brand-ink") },
        success: token("success"), warning: token("warning"),
        destructive: { DEFAULT: token("destructive"), foreground: token("destructive-foreground") },
        tick: token("tick"), border: token("border"), input: token("input"), ring: token("ring"),
      },
      borderRadius: { sm: "6px", md: "8px", lg: "9px", xl: "10px", "2xl": "12px", "3xl": "16px" },
    },
  },
  plugins: [animate],
};
