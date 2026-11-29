import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { NotebookApi } from '../hooks/useNotebook';
import type { NotebookPage as Page, PenSettings, Stroke, WritingMode } from '../types/notebook';
import { getTheme } from '../themes/notebookThemes';
import NotebookHeader from './NotebookHeader';
import NotebookToolbar from './NotebookToolbar';
import NotebookPage from './NotebookPage';
import PageNavigation from './PageNavigation';
import SpiralBinding from './SpiralBinding';
import PageTurn, { type TurnState } from './PageTurn';
import SubjectsPanel from './SubjectsPanel';
import SearchPanel from './SearchPanel';
import ExportDialog from './ExportDialog';
import { insertImages } from './TypingEditor';
import { findRanges } from '../utils/text';

const MIN_W = 340;
const MIN_H = 400;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Keeps the window inside the viewport, with at least its header reachable. */
function clampRect(r: Rect): Rect {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(Math.max(MIN_W, r.width), Math.max(MIN_W, vw - 16));
  const height = Math.min(Math.max(MIN_H, r.height), Math.max(MIN_H, vh - 16));
  const x = Math.min(Math.max(8 - width + 140, r.x), vw - 140);
  const y = Math.min(Math.max(0, r.y), vh - 48);
  return { x, y, width, height };
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type History = { undo: Stroke[][]; redo: Stroke[][] };

export default function FloatingNotebook({ api }: { api: NotebookApi }) {
  const settings = api.settings!;
  const notebook = api.notebook!;
  const theme = getTheme(notebook.themeId);
  const page = api.pages[api.pageIndex];

  /* ---------- window placement ---------- */
  const [rect, setRect] = useState<Rect>(() => clampRect(settings));
  const rectRef = useRef(rect);
  rectRef.current = rect;

  useEffect(() => {
    const onResize = () => setRect((r) => clampRect(r));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const startPointerOp = (e: React.PointerEvent, kind: 'move' | 'resize') => {
    if (e.button !== 0) return;
    e.preventDefault();
    const start = { px: e.clientX, py: e.clientY, ...rectRef.current };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      const dx = ev.clientX - start.px;
      const dy = ev.clientY - start.py;
      const next = clampRect(
        kind === 'move'
          ? { ...start, x: start.x + dx, y: start.y + dy }
          : { ...start, width: start.width + dx, height: start.height + dy },
      );
      rectRef.current = next;
      setRect(next);
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      onMove(ev); // final position, in case the last move event was coalesced away
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      const r = rectRef.current;
      api.updateSettings({ x: r.x, y: r.y, width: r.width, height: r.height });
    };
    // Window-level capture listeners keep tracking even when the pointer races ahead of the window.
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
  };

  /* ---------- drawing history (undo / redo per page) ---------- */
  const history = useRef(new Map<string, History>());
  const [, bump] = useState(0);
  const hist = (id: string) => {
    let h = history.current.get(id);
    if (!h) history.current.set(id, (h = { undo: [], redo: [] }));
    return h;
  };

  const setStrokes = useCallback(
    (strokes: Stroke[]) => {
      const h = hist(page.id);
      h.undo.push(page.strokes);
      if (h.undo.length > 100) h.undo.shift();
      h.redo = [];
      api.updatePage(page.id, { strokes });
      bump((n) => n + 1);
    },
    [page, api],
  );

  const undo = () => {
    const h = hist(page.id);
    const prev = h.undo.pop();
    if (!prev) return;
    h.redo.push(page.strokes);
    api.updatePage(page.id, { strokes: prev });
    bump((n) => n + 1);
  };
  const redo = () => {
    const h = hist(page.id);
    const next = h.redo.pop();
    if (!next) return;
    h.undo.push(page.strokes);
    api.updatePage(page.id, { strokes: next });
    bump((n) => n + 1);
  };

  /* ---------- page turning ---------- */
  const [turn, setTurn] = useState<(TurnState & { target: number }) | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const readOnlyPage = (p: Page, number: number, scrollTop: number) => (
    <div style={{ transform: `translateY(${-scrollTop}px)` }}>
      <NotebookPage page={p} pageNumber={number} theme={theme} paper={notebook.paper} font={notebook.font} readOnly />
    </div>
  );

  const goTo = (target: number, targetPage?: Page) => {
    const to = targetPage ?? api.pages[target];
    if (turn || !to || target === api.pageIndex) return;
    if (!settings.pageTurnAnimation || reducedMotion()) {
      api.goToPage(target);
      if (viewportRef.current) viewportRef.current.scrollTop = 0;
      return;
    }
    const scrollTop = viewportRef.current?.scrollTop ?? 0;
    setTurn({
      dir: target > api.pageIndex ? 'next' : 'prev',
      from: readOnlyPage(page, api.pageIndex + 1, scrollTop),
      to: readOnlyPage(to, target + 1, 0),
      target,
    });
  };

  const finishTurn = () => {
    if (!turn) return;
    api.goToPage(turn.target);
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
    setTurn(null);
  };

  const addPage = async () => {
    const res = await api.addPage();
    if (res) goTo(res.index, res.page);
  };

  /* ---------- typing ---------- */
  const editorRef = useRef<HTMLDivElement | null>(null);
  const onEditorRef = useCallback((el: HTMLDivElement | null) => {
    editorRef.current = el;
  }, []);
  const format = (command: string) => {
    const el = editorRef.current;
    if (!el) return;
    const root = el.getRootNode() as ShadowRoot | Document;
    if (root.activeElement !== el) el.focus();
    document.execCommand(command, false);
    api.updatePage(page.id, { html: el.innerHTML });
  };

  /* ---------- images ---------- */
  const fileInputRef = useRef<HTMLInputElement>(null);
  const onPickImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    // The picker only offers images (accept="image/*"), so take every chosen file.
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (editorRef.current && files.length) void insertImages(editorRef.current, files);
  };

  /* ---------- panels: subjects, search, export ---------- */
  const [panel, setPanel] = useState<'subjects' | 'search' | 'export' | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlight, setHighlight] = useState('');

  const openSearchResult = (index: number, query: string) => {
    setSearchTerm(query);
    setHighlight(query);
    setPanel(null);
    if (index === api.pageIndex) setHighlightTick((n) => n + 1);
    else goTo(index);
  };

  // Highlight search matches on the open page and scroll the first one into view.
  const [highlightTick, setHighlightTick] = useState(0);
  useEffect(() => {
    const registry = (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights;
    const HighlightCtor = (globalThis as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
    if (!registry || !HighlightCtor) return;
    registry.delete('gn-search');
    const el = editorRef.current;
    if (!highlight || turn || !el) return;
    const ranges = findRanges(el, highlight);
    if (!ranges.length) return;
    registry.set('gn-search', new HighlightCtor(...ranges));
    const vp = viewportRef.current;
    if (vp) {
      const r = ranges[0].getBoundingClientRect();
      const v = vp.getBoundingClientRect();
      vp.scrollTop += r.top - v.top - v.height / 3;
    }
    return () => void registry.delete('gn-search');
  }, [highlight, highlightTick, page.id, turn]);

  const [notice, setNotice] = useState<string | null>(null);
  const showNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((n) => (n === text ? null : n)), 8000);
  };

  const exportPdf = async (pageIds: string[]) => {
    await api.flush();
    // Pages are exported at the width they were written at, so handwriting stays on top of
    // the text and images it annotates; the print view then scales them to fit the sheet.
    const pageWidth = Math.round(viewportRef.current?.clientWidth ?? 400);
    setPanel(null);
    if (typeof chrome !== 'undefined' && chrome.runtime?.id) {
      const res = (await chrome.runtime.sendMessage({ type: 'export:open', notebookId: notebook.id, pageIds, width: pageWidth })) as { ok: boolean; error?: string } | undefined;
      if (!res?.ok) {
        console.warn('[GPT Notebook] export failed', res?.error);
        showNotice(res ? `Could not open the PDF view: ${res.error}` : 'Please click the reload ⟳ button for GPT Notebook in chrome://extensions, then try again.');
      }
    } else {
      window.open(`/export.html?nb=${encodeURIComponent(notebook.id)}&pages=${pageIds.map(encodeURIComponent).join(',')}&w=${pageWidth}`, '_blank');
    }
  };

  const setMode = (mode: WritingMode) => api.updateSettings({ mode });
  const setPen = (patch: Partial<PenSettings>) => api.updateSettings((s) => ({ pen: { ...s.pen, ...patch } }));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && panel) {
      e.preventDefault();
      setPanel(null);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && !e.shiftKey && !e.altKey) {
      // Ctrl+F inside the notebook searches its pages instead of the website.
      e.preventDefault();
      setPanel('search');
      return;
    }
    if (settings.mode === 'type' || !(e.ctrlKey || e.metaKey)) return;
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
      e.preventDefault();
      redo();
    }
  };

  /* ---------- minimized ---------- */
  if (settings.minimized) {
    return (
      <button
        type="button"
        className="gn-pill fixed flex items-center gap-2 rounded-full px-3.5 py-2 font-ui text-[13px] font-semibold shadow-xl transition-transform hover:scale-105"
        style={{ left: Math.min(rect.x + rect.width - 150, window.innerWidth - 150), top: rect.y, background: theme.cover, color: theme.headerText }}
        title="Open notebook"
        onClick={() => api.updateSettings({ minimized: false })}
      >
        <BookOpen size={16} />
        {notebook.title || 'Notebook'}
      </button>
    );
  }

  const h = hist(page.id);

  return (
    <div
      className="gn-window fixed flex flex-col rounded-2xl font-ui"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        background: `linear-gradient(135deg, ${theme.cover}, ${theme.coverEdge})`,
        boxShadow: `0 24px 60px -12px rgba(0,0,0,0.45), 0 0 0 1px ${theme.coverEdge}, inset 0 1px 0 rgba(255,255,255,0.12)`,
      }}
      role="dialog"
      aria-label="GPT Notebook"
      onKeyDown={onKeyDown}
    >
      <NotebookHeader
        theme={theme}
        notebook={notebook}
        saveStatus={api.saveStatus}
        pageTurnAnimation={settings.pageTurnAnimation}
        onTitleChange={(title) => api.updateNotebook({ title })}
        onStyleChange={(patch) => api.updateNotebook(patch)}
        onToggleAnimation={(on) => api.updateSettings({ pageTurnAnimation: on })}
        onOpenPanel={(p) => setPanel((cur) => (cur === p ? null : p))}
        onMinimize={() => api.updateSettings({ minimized: true })}
        onClose={() => api.updateSettings({ visible: false })}
        onDragStart={(e) => startPointerOp(e, 'move')}
      />
      <NotebookToolbar
        theme={theme}
        mode={settings.mode}
        pen={settings.pen}
        canUndo={h.undo.length > 0}
        canRedo={h.redo.length > 0}
        hasDrawing={page.strokes.length > 0}
        onModeChange={setMode}
        onPenChange={setPen}
        onFormat={format}
        onInsertImage={() => fileInputRef.current?.click()}
        onUndo={undo}
        onRedo={redo}
        onClearDrawing={() => setStrokes([])}
      />

      {/* Paper block: stacked sheets, the live page, the turning leaf and the spiral */}
      <div className="relative ml-[30px] mr-[14px] mt-3 min-h-0 flex-1">
        <div className="absolute inset-0 translate-x-[6px] translate-y-[5px] rounded-r-md" style={{ background: theme.paperShade, boxShadow: '0 1px 2px rgba(0,0,0,0.25)' }} />
        <div className="absolute inset-0 translate-x-[3px] translate-y-[2.5px] rounded-r-md" style={{ background: theme.paper, boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }} />
        <div ref={viewportRef} className="gn-viewport absolute inset-0 overflow-y-auto overflow-x-hidden rounded-r-md" style={{ background: theme.paper, boxShadow: 'inset 10px 0 12px -10px rgba(0,0,0,0.35)' }}>
          <NotebookPage
            page={page}
            pageNumber={api.pageIndex + 1}
            theme={theme}
            paper={notebook.paper}
            font={notebook.font}
            mode={settings.mode}
            pen={settings.pen}
            onHtmlChange={(html) => {
              if (highlight) setHighlight('');
              api.updatePage(page.id, { html });
            }}
            onStrokesChange={setStrokes}
            onEditorRef={onEditorRef}
          />
        </div>
        {turn && <PageTurn turn={turn} onDone={finishTurn} />}
        <SpiralBinding theme={theme} />
      </div>

      <PageNavigation
        theme={theme}
        index={api.pageIndex}
        count={api.pages.length}
        busy={!!turn}
        onPrev={() => goTo(api.pageIndex - 1)}
        onNext={() => goTo(api.pageIndex + 1)}
        onAdd={() => void addPage()}
        onDelete={() => void api.deletePage(api.pageIndex)}
      />

      {notice && (
        <div className="absolute inset-x-3 bottom-12 z-[60] rounded-lg bg-neutral-900 px-3 py-2 font-ui text-[12px] text-white shadow-xl" role="status">
          {notice}
        </div>
      )}

      <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={onPickImages} />

      {panel === 'subjects' && (
        <SubjectsPanel
          notebooks={api.notebooks}
          activeId={notebook.id}
          onOpen={(id) => void api.openNotebook(id)}
          onCreate={(title, themeId) => void api.createNotebook(title, themeId)}
          onRename={(id, title) => void api.renameNotebook(id, title)}
          onDelete={(id) => void api.deleteNotebook(id)}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'search' && (
        <SearchPanel
          subject={notebook.title}
          pages={api.pages}
          initialQuery={searchTerm}
          onOpenResult={openSearchResult}
          onClose={() => {
            setPanel(null);
            setHighlight('');
          }}
        />
      )}
      {panel === 'export' && <ExportDialog subject={notebook.title} pages={api.pages} currentIndex={api.pageIndex} onExport={(ids) => void exportPdf(ids)} onClose={() => setPanel(null)} />}

      <div
        className="absolute bottom-0 right-0 z-40 h-4 w-4 cursor-nwse-resize"
        title="Resize"
        onPointerDown={(e) => startPointerOp(e, 'resize')}
        style={{ background: `linear-gradient(135deg, transparent 50%, ${theme.headerText}55 50%, ${theme.headerText}55 58%, transparent 58%, transparent 70%, ${theme.headerText}55 70%, ${theme.headerText}55 78%, transparent 78%)` }}
      />
    </div>
  );
}
