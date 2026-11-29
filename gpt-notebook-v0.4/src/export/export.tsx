import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FileDown, Printer } from 'lucide-react';
import '../content/inject.css';
import './export.css';
import { notebookDB } from '../database/notebookDB';
import type { Notebook, NotebookPage as Page } from '../types/notebook';
import { getTheme } from '../themes/notebookThemes';
import NotebookPage from '../components/NotebookPage';

/** Printable width of an A4 sheet with 10 mm margins, in CSS px. */
const SHEET_WIDTH = 718;
const SHEET_HEIGHT = 1047;

/**
 * Print view used for "Export PDF". Opened by the service worker in a new tab with
 * ?nb=<notebook id>&pages=<id,id,...>. It renders the chosen pages exactly like the
 * notebook (typed text, pasted images, handwriting), then opens Chrome's print dialog,
 * where "Save as PDF" produces the file.
 */
function ExportView() {
  const [data, setData] = useState<{ notebook: Notebook; pages: Page[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const params = new URLSearchParams(location.search);
      const nbId = params.get('nb') ?? '';
      const ids = (params.get('pages') ?? '').split(',').filter(Boolean);
      const notebook = await notebookDB.getNotebook(nbId);
      if (!notebook) throw new Error('This notebook no longer exists.');
      const all = await notebookDB.getPages(nbId);
      const pages = ids.length ? all.filter((p) => ids.includes(p.id)) : all;
      document.title = `${notebook.title || 'Notebook'} – ${pages.length} page${pages.length === 1 ? '' : 's'}`;
      setData({ notebook: { ...notebook, font: notebook.font ?? 'hand', paper: notebook.paper ?? 'ruled' }, pages });
    })().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  // Once everything (including images) has rendered, fit long pages to one sheet and print.
  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    (async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images).map((img) => (img.complete ? Promise.resolve() : new Promise((r) => img.addEventListener('load', r, { once: true })))),
      );
      await new Promise((r) => setTimeout(r, 400));
      // Scale each page (written at the notebook's width) to fill the sheet width,
      // or less if a long page would not fit on one sheet.
      document.querySelectorAll<HTMLElement>('.gn-print-sheet').forEach((sheet) => {
        const w = sheet.offsetWidth;
        const h = sheet.scrollHeight;
        sheet.style.setProperty('zoom', String(Math.min(SHEET_WIDTH / w, SHEET_HEIGHT / h)));
      });
      document.body.dataset.ready = 'true';
      if (!cancelled && !new URLSearchParams(location.search).has('noprint')) window.print();
    })();
    return () => {
      cancelled = true;
    };
  }, [data]);

  if (error) return <div className="gn-print-bar">Could not export: {error}</div>;
  if (!data) return <div className="gn-print-bar">Preparing pages…</div>;

  const theme = getTheme(data.notebook.themeId);
  const pageWidth = Math.min(1600, Math.max(280, Number(new URLSearchParams(location.search).get('w')) || 440));
  const ratio = Math.min(6, Math.ceil((2 * SHEET_WIDTH) / pageWidth));
  const allPages = data.pages;
  return (
    <>
      <div className="gn-print-bar no-print">
        <FileDown size={18} />
        <div style={{ flex: 1 }}>
          <strong>{data.notebook.title}</strong> · {allPages.length} page{allPages.length === 1 ? '' : 's'}
          <div style={{ fontSize: 12, opacity: 0.75 }}>In the print dialog, choose Destination → “Save as PDF”, then Save.</div>
        </div>
        <button type="button" onClick={() => window.print()}>
          <Printer size={15} /> Save as PDF
        </button>
      </div>
      <main className="gn-root gn-print">
        {allPages.map((p) => {
          // Make the sheet A4-shaped at the written width, but never cut off handwriting.
          const lowestInk = Math.max(0, ...p.strokes.flatMap((st) => st.points.map((pt) => pt.y + st.size)));
          const minHeight = Math.max(Math.round((pageWidth * SHEET_HEIGHT) / SHEET_WIDTH), Math.ceil(lowestInk + 40));
          return (
          <section key={p.id} className="gn-print-sheet" style={{ width: pageWidth }}>
            <NotebookPage page={p} pageNumber={p.index + 1} theme={theme} paper={data.notebook.paper} font={data.notebook.font} readOnly pixelRatio={ratio} minHeight={minHeight} />
          </section>
          );
        })}
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ExportView />
  </StrictMode>,
);
