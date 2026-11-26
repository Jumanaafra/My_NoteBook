import type { NotebookTheme, PaperStyle } from '../types/notebook';

export const notebookThemes: NotebookTheme[] = [
  {
    id: 'classic',
    name: 'Classic Blue',
    cover: '#1f3a5f',
    coverEdge: '#142740',
    header: '#25466f',
    headerText: '#f4f1e8',
    paper: '#fdfbf4',
    paperShade: '#efe9d8',
    line: 'rgba(76, 132, 196, 0.35)',
    margin: 'rgba(214, 69, 65, 0.7)',
    ink: '#1b2a4a',
    coil: '#9aa3ad',
    coilHighlight: '#eef2f6',
    accent: '#3b82f6',
  },
  {
    id: 'kraft',
    name: 'Kraft Journal',
    cover: '#8a5a32',
    coverEdge: '#5e3b1f',
    header: '#7a4e2a',
    headerText: '#fbefdc',
    paper: '#f6ecd6',
    paperShade: '#e6d6b5',
    line: 'rgba(120, 86, 50, 0.28)',
    margin: 'rgba(170, 60, 40, 0.45)',
    ink: '#3b2a1a',
    coil: '#3d3d3d',
    coilHighlight: '#8f8f8f',
    accent: '#c2410c',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    cover: '#15171c',
    coverEdge: '#07080a',
    header: '#1e2128',
    headerText: '#e8e6e3',
    paper: '#23262d',
    paperShade: '#1b1d22',
    line: 'rgba(140, 160, 200, 0.18)',
    margin: 'rgba(240, 120, 120, 0.35)',
    ink: '#e9e6df',
    coil: '#6b7280',
    coilHighlight: '#d1d5db',
    accent: '#a78bfa',
  },
  {
    id: 'sakura',
    name: 'Sakura',
    cover: '#c86b85',
    coverEdge: '#9c4a62',
    header: '#d17d95',
    headerText: '#fff6f8',
    paper: '#fffafb',
    paperShade: '#f6e6ea',
    line: 'rgba(200, 107, 133, 0.28)',
    margin: 'rgba(120, 120, 200, 0.4)',
    ink: '#4a2a35',
    coil: '#c9b8a8',
    coilHighlight: '#fff7ee',
    accent: '#db2777',
  },
];

export const DEFAULT_THEME_ID = 'classic';

export function getTheme(id: string | undefined): NotebookTheme {
  return notebookThemes.find((t) => t.id === id) ?? notebookThemes[0];
}

export const paperStyles: { id: PaperStyle; name: string }[] = [
  { id: 'ruled', name: 'Ruled' },
  { id: 'grid', name: 'Grid' },
  { id: 'dotted', name: 'Dotted' },
  { id: 'blank', name: 'Blank' },
];

/** Line spacing on the page, in px. Typed text uses the same line height so it sits on the lines. */
export const LINE_HEIGHT = 28;
/** Space above the first ruled line (the header area of a real sheet). */
export const TOP_MARGIN = 56;
/** Distance of the red margin line from the paper's left edge (after the spiral holes). */
export const LEFT_MARGIN = 64;

/** Subtle paper-fibre noise, generated once as an SVG data URI. */
const NOISE =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0 0.28  0 0 0 0.09 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

/** Builds the layered CSS background for a sheet of paper (first layer is drawn on top). */
export function paperBackground(theme: NotebookTheme, paper: PaperStyle): { backgroundImage: string; backgroundSize: string; backgroundPosition: string; backgroundColor: string } {
  const layers: string[] = [NOISE];
  const sizes: string[] = ['160px 160px'];
  const positions: string[] = ['0 0'];

  // Red margin line (double line, like school notebooks).
  if (paper !== 'blank') {
    layers.push(
      `linear-gradient(to right, transparent ${LEFT_MARGIN - 1}px, ${theme.margin} ${LEFT_MARGIN - 1}px, ${theme.margin} ${LEFT_MARGIN}px, transparent ${LEFT_MARGIN}px, transparent ${LEFT_MARGIN + 3}px, ${theme.margin} ${LEFT_MARGIN + 3}px, ${theme.margin} ${LEFT_MARGIN + 4}px, transparent ${LEFT_MARGIN + 4}px)`,
    );
    sizes.push('100% 100%');
    positions.push('0 0');
  }

  if (paper === 'ruled') {
    layers.push(`repeating-linear-gradient(to bottom, transparent 0, transparent ${LINE_HEIGHT - 1}px, ${theme.line} ${LINE_HEIGHT - 1}px, ${theme.line} ${LINE_HEIGHT}px)`);
    sizes.push(`100% calc(100% - ${TOP_MARGIN}px)`);
    positions.push(`0 ${TOP_MARGIN}px`);
  } else if (paper === 'grid') {
    const g = LINE_HEIGHT / 1.4;
    layers.push(`linear-gradient(to right, ${theme.line} 1px, transparent 1px)`, `linear-gradient(to bottom, ${theme.line} 1px, transparent 1px)`);
    sizes.push(`${g}px ${g}px`, `${g}px ${g}px`);
    positions.push(`0 ${TOP_MARGIN % g}px`, `0 ${TOP_MARGIN % g}px`);
  } else if (paper === 'dotted') {
    layers.push(`radial-gradient(circle, ${theme.line.replace(/[\d.]+\)$/, '0.7)')} 1.2px, transparent 1.4px)`);
    sizes.push(`${LINE_HEIGHT * 0.8}px ${LINE_HEIGHT * 0.8}px`);
    positions.push(`0 ${TOP_MARGIN % (LINE_HEIGHT * 0.8)}px`);
  }

  // Soft vignette towards the page edges, like real paper catching light (bottom layer).
  layers.push(`radial-gradient(ellipse at 60% 40%, transparent 55%, ${theme.paperShade} 130%)`);
  sizes.push('100% 100%');
  positions.push('0 0');

  return {
    backgroundColor: theme.paper,
    backgroundImage: layers.join(', '),
    backgroundSize: sizes.join(', '),
    backgroundPosition: positions.join(', '),
  };
}
