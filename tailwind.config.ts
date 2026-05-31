import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      colors: {
        brand: {
          50: "#eef6ff",
          100: "#d9eaff",
          200: "#bcd9ff",
          300: "#8ec1ff",
          400: "#599dff",
          500: "#3478f6",
          600: "#205aeb",
          700: "#1947d8",
          800: "#1b3caf",
          900: "#1c388a",
        },
        zone: {
          green: "#16a34a",
          greenbg: "#dcfce7",
          yellow: "#d97706",
          yellowbg: "#fef3c7",
          red: "#dc2626",
          redbg: "#fee2e2",
        },
        ink: {
          900: "#0f172a",
          700: "#334155",
          500: "#64748b",
          400: "#94a3b8",
        },
      },
      boxShadow: {
        // Neumorphism ("soft UI"): a warm white highlight on the top-left and a
        // cool blue-grey shadow on the bottom-right make every surface look
        // gently extruded from the canvas. One light source (top-left) is kept
        // consistent across all sizes so big cards and tiny chips agree.
        // The white highlight (top-left) is kept ~30% softer than a textbook
        // neumorphism so white cards don't look "glowy"; the cool blue-grey
        // shadow (bottom-right) still carries the extrusion.
        card: "7px 7px 18px rgba(163,188,222,0.52), -6px -6px 14px rgba(255,255,255,0.66)",
        soft: "4px 4px 10px rgba(163,188,222,0.45), -4px -4px 10px rgba(255,255,255,0.62)",
        lift: "11px 11px 28px rgba(163,188,222,0.58), -9px -9px 22px rgba(255,255,255,0.68)",
        // Explicit neumorphism aliases for new code.
        neu: "7px 7px 18px rgba(163,188,222,0.52), -6px -6px 14px rgba(255,255,255,0.66)",
        "neu-sm": "4px 4px 10px rgba(163,188,222,0.45), -4px -4px 10px rgba(255,255,255,0.62)",
        "neu-xs": "3px 3px 7px rgba(163,188,222,0.42), -3px -3px 7px rgba(255,255,255,0.60)",
        // Pressed / recessed: shadows move inside, so the surface looks carved in.
        "neu-inset":
          "inset 4px 4px 9px rgba(163,188,222,0.55), inset -4px -4px 9px rgba(255,255,255,0.64)",
        "neu-press":
          "inset 5px 5px 11px rgba(163,188,222,0.62), inset -4px -4px 9px rgba(255,255,255,0.60)",
        // Soft white-on-blue elevation for buttons/chips that FLOAT over varied
        // content (the +/× FAB, the small action circles). Symmetric & centered
        // so it never looks like a detached square — unlike the offset neu
        // shadows, which only read correctly on a matching flat surface.
        // Mostly-downward soft shadow (large negative spread → little sideways
        // bleed) so floating circles never get clipped by their container, yet
        // still feel lifted off the canvas.
        float:
          "0 10px 18px -8px rgba(30,58,138,0.28), 0 3px 7px -4px rgba(30,58,138,0.18)",
        // Colored glow under the primary blue button — centered & ~30% softer
        // again so it lifts without over-glowing.
        glow: "0 8px 18px -7px rgba(32,90,235,0.21), 0 3px 8px -4px rgba(32,90,235,0.14), inset 0 1px 0 rgba(255,255,255,0.16)",
        "glow-press":
          "0 3px 8px -4px rgba(32,90,235,0.18), inset 0 2px 7px rgba(20,60,180,0.24)",
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
        "3xl": "1.5rem",
        "4xl": "2rem",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          "0%": { opacity: "0", transform: "scale(0.96)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "slide-up": {
          "0%": { transform: "translateY(100%)" },
          "100%": { transform: "translateY(0)" },
        },
        // Pop with a touch of overshoot — for FABs, badges, confirmations.
        pop: {
          "0%": { opacity: "0", transform: "scale(0.8)" },
          "60%": { opacity: "1", transform: "scale(1.04)" },
          "100%": { transform: "scale(1)" },
        },
        // Gentle ambient float for hero/decorative elements.
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        // Sweeping highlight for skeleton/loading states.
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        // Directional paging — used when swiping tabs / months.
        "swipe-in-right": {
          "0%": { opacity: "0", transform: "translateX(30px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        "swipe-in-left": {
          "0%": { opacity: "0", transform: "translateX(-30px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        // Gentler, longer travel used for the Доходы↔Расходы tab switch — a soft
        // glide-and-settle so the whole page eases in instead of snapping.
        "tab-in-right": {
          "0%": { opacity: "0", transform: "translateX(48px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        "tab-in-left": {
          "0%": { opacity: "0", transform: "translateX(-48px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.4s ease-out both",
        "scale-in": "scale-in 0.3s ease-out both",
        "slide-up": "slide-up 0.32s cubic-bezier(0.22,1,0.36,1) both",
        pop: "pop 0.34s cubic-bezier(0.34,1.56,0.64,1) both",
        float: "float 4s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
        "swipe-in-right": "swipe-in-right 0.32s cubic-bezier(0.22,1,0.36,1) both",
        "swipe-in-left": "swipe-in-left 0.32s cubic-bezier(0.22,1,0.36,1) both",
        // easeOutExpo-style deceleration over a longer duration = very smooth.
        "tab-in-right": "tab-in-right 0.62s cubic-bezier(0.16,1,0.3,1) both",
        "tab-in-left": "tab-in-left 0.62s cubic-bezier(0.16,1,0.3,1) both",
      },
    },
  },
  plugins: [],
};

export default config;
