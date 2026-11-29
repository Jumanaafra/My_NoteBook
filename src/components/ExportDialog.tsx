import { useMemo, useState } from 'react';
import { FileDown } from 'lucide-react';
import type { NotebookPage } from '../types/notebook';
import { hasImages, pageTitle } from '../utils/text';
import Panel from './Panel';

interface Props {
  subject: string;
  pages: NotebookPage[];
  currentIndex: number;
  onExport: (pageIds: string[]) => void;
  onClose: () => void;
}

/** Parses "1-3, 5, 8-10" into zero-based page indexes. Returns null if it can't be read. */
export function parseRange(input: string, count: number): number[] | null {
  const out = new Set<number>();
  for (const part of input.split(',').map((p) => p.trim()).filter(Boolean)) {
    const m = /^(\d+)\s*(?:-|–|to)\s*(\d+)$/i.exec(part) ?? /^(\d+)$/.exec(part);
    if (!m) return null;
    const a = Number(m[1]);
    const b = Number(m[2] ?? m[1]);
    if (a < 1 || b < 1) return null;
    for (let i = Math.min(a, b); i <= Math.min(Math.max(a, b), count); i++) out.add(i - 1);
  }
  return Array.from(out).sort((x, y) => x - y);
}

export default function ExportDialog({ subject, pages, currentIndex, onExport, onClose }: Props) {
  const [selected, setSelected] = useState<Set<number>>(() => new Set([currentIndex]));
  const [range, setRange] = useState('');
  const rangeOk = useMemo(() => (range.trim() ? parseRange(range, pages.length) : []), [range, pages.length]);

  const toggle = (i: number) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  const ordered = Array.from(selected).sort((a, b) => a - b);

  return (
    <Panel
      title={`Export ${subject || 'notes'}`}
      subtitle="Select the pages you want in the PDF"
      onClose={onClose}
      footer={
        <div className="flex items-center gap-3">
          <span className="flex-1 text-[12px] text-neutral-600">
            {ordered.length} page{ordered.length === 1 ? '' : 's'} selected
          </span>
          <button
            type="button"
            disabled={!ordered.length}
            className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-red-700"
            onClick={() => onExport(ordered.map((i) => pages[i].id))}
          >
            <FileDown size={15} /> Export PDF
          </button>
        </div>
      }
    >
      <div className="px-4 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="rounded-md border border-neutral-300 px-2 py-1 text-[12px] hover:bg-neutral-100" onClick={() => setSelected(new Set(pages.map((_, i) => i)))}>
            Select all
          </button>
          <button type="button" className="rounded-md border border-neutral-300 px-2 py-1 text-[12px] hover:bg-neutral-100" onClick={() => setSelected(new Set())}>
            Clear
          </button>
          <span className="flex-1" />
          <label className="flex items-center gap-1.5 text-[12px] text-neutral-600">
            Pages
            <input
              className={`w-28 rounded-md border px-2 py-1 text-[12px] outline-none ${rangeOk === null ? 'border-red-400' : 'border-neutral-300 focus:border-neutral-500'}`}
              placeholder="e.g. 1-3, 5"
              value={range}
              aria-label="Page range"
              onChange={(e) => {
                setRange(e.target.value);
                const r = e.target.value.trim() ? parseRange(e.target.value, pages.length) : null;
                if (r) setSelected(new Set(r));
              }}
            />
          </label>
        </div>
        {rangeOk === null && <div className="mt-1 text-right text-[11px] text-red-600">Use numbers like 1-3, 5, 8-10</div>}
      </div>
      <ul className="m-0 grid list-none grid-cols-2 gap-1.5 p-4">
        {pages.map((p, i) => (
          <li key={p.id}>
            <label className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 text-[12px] ${selected.has(i) ? 'border-neutral-800 bg-neutral-50' : 'border-neutral-200 hover:border-neutral-400'}`}>
              <input type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)} aria-label={`Page ${i + 1}`} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">Page {i + 1}</span>
                <span className="block truncate text-neutral-500">
                  {pageTitle(p.html, 28) || (p.strokes.length || hasImages(p.html) ? 'Drawing / image' : 'Empty page')}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
