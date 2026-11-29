/**
 * Tailwind sizes are in rem, which follow the host page's <html> font-size.
 * Some websites set that to 10px or 20px, which would shrink or blow up the
 * notebook. Converting rem to px at build time makes it look the same everywhere.
 */
const remToPx = () => ({
  postcssPlugin: 'rem-to-px',
  Declaration(decl) {
    if (decl.value.includes('rem')) {
      decl.value = decl.value.replace(/(-?\d*\.?\d+)rem\b/g, (_, n) => `${parseFloat(n) * 16}px`);
    }
  },
});
remToPx.postcss = true;

export default {
  plugins: [
    // tailwindcss must run first so its output gets converted.
    (await import('tailwindcss')).default,
    remToPx,
    (await import('autoprefixer')).default,
  ],
};
