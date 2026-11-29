/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  // The notebook lives inside a Shadow DOM on ChatGPT. Preflight is disabled so
  // Tailwind's global reset can never leak into (or depend on) the host page.
  corePlugins: { preflight: false },
  theme: {
    extend: {
      fontFamily: {
        hand: ['"Segoe Print"', '"Comic Sans MS"', '"Bradley Hand"', 'cursive'],
        ui: ['"Segoe UI"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
