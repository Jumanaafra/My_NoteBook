import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { NotebookPage } from '../types/notebook';
import { searchPages } from '../utils/text';
import Panel from './Panel';

interface Props {
  subject: string;
  pages: NotebookPage[];
  initialQuery: string;
  onOpenResult: (index: number, query: string) => void;
  onClose: () => void;
}

export default function SearchPanel({ subject, pages, initialQuery, onOpenResult, onClose }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const hits = useMemo(() => searchPages(pages, query), [pages, query]);
  const total = hits.reduce((n, h) => n + h.count, 0);

  return (
    <Panel title="Search" subtitle={`In ${subject || 'this notebook'} · ${pages.length} page${pages.length === 1 ? '' : 's'}`} onClose={onClose}>
      <div className="sticky top-0 bg-white px-4 pb-2 pt-3">
        <label className="flex items-center gap-2 rounded-lg border border-neutral-300 px-2.5 py-1.5 focus-within:border-neutral-500">
          <Search size={15} className="text-neutral-400" />
          <input
            autoFocus
            className="min-w-0 flex-1 bg-transparent text-[14px] outline-none"
            placeholder="Search a word or phrase…"
            value={query}
            aria-label="Search pages"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hits[0]) onOpenResult(hits[0].index, query);
            }}
          />
        </label>
        {query.trim() && (
          <div className="mt-2 text-[12px] text-neutral-500" aria-live="polite">
            {hits.length ? `${total} match${total === 1 ? '' : 'es'} on ${hits.length} page${hits.length === 1 ? '' : 's'}` : 'No pages contain this.'}
          </div>
        )}
      </div>
      <ul className="m-0 list-none px-2 pb-3">
        {hits.map((h) => (
          <li key={h.index}>
            <button type="button" className="gn-result block w-full rounded-lg px-2 py-2 text-left hover:bg-neutral-100" onClick={() => onOpenResult(h.index, query)}>
              <span className="flex items-baseline gap-2">
                <span className="shrink-0 rounded bg-neutral-900 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">Page {String(h.index + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{h.title}</span>
                <span className="shrink-0 text-[11px] text-neutral-500">{h.count}×</span>
              </span>
              <span className="mt-1 block text-[12px] leading-snug text-neutral-600">
                {h.snippet[0]}
                <mark className="rounded-sm bg-yellow-200 px-0.5 text-neutral-900">{h.snippet[1]}</mark>
                {h.snippet[2]}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
