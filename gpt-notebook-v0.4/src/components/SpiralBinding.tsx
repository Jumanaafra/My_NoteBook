import type { NotebookTheme } from '../types/notebook';

/**
 * Metal spiral coil along the left edge of the paper, with the punched holes it
 * runs through. Drawn as one SVG pattern so it fills any notebook height.
 */
export default function SpiralBinding({ theme }: { theme: NotebookTheme }) {
  const id = `gn-coil-${theme.id}`;
  return (
    <svg className="pointer-events-none absolute -left-[22px] top-0 z-20 h-full" width={48} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={theme.coilHighlight} />
          <stop offset="0.45" stopColor={theme.coil} />
          <stop offset="1" stopColor={theme.coilHighlight} stopOpacity="0.8" />
        </linearGradient>
        <radialGradient id={`${id}-hole`} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#000" stopOpacity="0.75" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </radialGradient>
        <pattern id={id} width="48" height="24" patternUnits="userSpaceOnUse" y="6">
          {/* punched hole */}
          <circle cx="34" cy="12" r="3.6" fill={`url(#${id}-hole)`} />
          <circle cx="34" cy="12.6" r="3.6" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.6" />
          {/* coil shadow on the paper */}
          <path d="M5 18 C5 6, 30 3, 35.5 12.5" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="3.4" strokeLinecap="round" />
          {/* coil */}
          <path d="M4 16 C4 4, 29 1.5, 34 10.5" fill="none" stroke={`url(#${id}-metal)`} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M6 12 C9 6, 22 3.5, 30 6.5" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.9" strokeLinecap="round" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="48" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
