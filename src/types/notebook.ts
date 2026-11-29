/** A single point of a handwriting stroke, in page coordinates (CSS px). */
export interface StrokePoint {
  x: number;
  y: number;
  /** Pointer pressure 0..1 (mouse reports 0.5). */
  p: number;
}

export type DrawTool = 'pen' | 'highlighter' | 'eraser';
export type EraserMode = 'partial' | 'stroke';
export type WritingMode = 'type' | DrawTool;

export interface Stroke {
  id: string;
  tool: 'pen' | 'highlighter' | 'eraser';
  color: string;
  size: number;
  points: StrokePoint[];
}

export interface NotebookPage {
  id: string;
  notebookId: string;
  /** Position of the page inside its notebook (0-based). */
  index: number;
  /** Rich text (sanitised HTML) typed on the page. */
  html: string;
  strokes: Stroke[];
  createdAt: number;
  updatedAt: number;
}

export interface Notebook {
  id: string;
  title: string;
  themeId: string;
  paper: PaperStyle;
  font: NotebookFont;
  pageIds: string[];
  createdAt: number;
  updatedAt: number;
}

export type PaperStyle = 'ruled' | 'grid' | 'dotted' | 'blank';
export type NotebookFont = 'hand' | 'clean';

export interface PenSettings {
  penColor: string;
  penSize: number;
  highlighterColor: string;
  highlighterSize: number;
  eraserSize: number;
  eraserMode: EraserMode;
}

/** Window placement and UI preferences, kept in chrome.storage.local. */
export interface UiSettings {
  visible: boolean;
  minimized: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  activeNotebookId: string | null;
  lastPageIndex: number;
  /** Last open page of every subject notebook, so switching back returns to it. */
  lastPageByNotebook: Record<string, number>;
  mode: WritingMode;
  pen: PenSettings;
  pageTurnAnimation: boolean;
}

export interface NotebookTheme {
  id: string;
  name: string;
  /** Cover / frame around the paper. */
  cover: string;
  coverEdge: string;
  /** Header bar. */
  header: string;
  headerText: string;
  paper: string;
  paperShade: string;
  line: string;
  margin: string;
  ink: string;
  /** Spiral coil metal. */
  coil: string;
  coilHighlight: string;
  accent: string;
}

/* ---------- Messages between content script and service worker ---------- */

export type DbRequest =
  | { type: 'db:getNotebooks' }
  | { type: 'db:getNotebook'; id: string }
  | { type: 'db:putNotebook'; notebook: Notebook }
  | { type: 'db:getPages'; notebookId: string }
  | { type: 'db:putPage'; page: NotebookPage }
  | { type: 'db:deletePage'; id: string }
  | { type: 'db:deleteNotebook'; id: string };

export type DbResponse<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

export type RuntimeMessage =
  | DbRequest
  | { type: 'notebook:ping' }
  | { type: 'export:open'; notebookId: string; pageIds: string[]; width: number };
