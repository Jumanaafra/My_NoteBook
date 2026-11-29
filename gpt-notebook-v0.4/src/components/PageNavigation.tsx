import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FilePlus2, Trash2 } from 'lucide-react';
import type { NotebookTheme } from '../types/notebook';

interface Props {
  theme: NotebookTheme;
  index: number;
  count: number;
  busy: boolean;
  onPrev: () => void;
  onNext: () => void;
  onAdd: () => void;
  onDelete: () => void;
}

export default function PageNavigation({ theme, index, count, busy, onPrev, onNext, onAdd, onDelete }: Props) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 3000);
    return () => window.clearTimeout(t);
  }, [confirm]);
  useEffect(() => setConfirm(false), [index]);

  const color = { color: theme.headerText };
  return (
    <div className="flex h-10 shrink-0 select-none items-center justify-between px-2 font-ui text-[12px]" style={color}>
      <button
        type="button"
        className={`flex items-center gap-1 rounded-md px-2 py-1 ${confirm ? 'bg-red-600 text-white' : 'opacity-75 hover:bg-white/10 hover:opacity-100'}`}
        title={count > 1 ? 'Tear out this page' : 'Clear this page'}
        onClick={() => {
          if (confirm) {
            onDelete();
            setConfirm(false);
          } else setConfirm(true);
        }}
      >
        <Trash2 size={14} />
        {confirm && <span>{count > 1 ? 'Tear out page?' : 'Clear page?'}</span>}
      </button>

      <div className="flex items-center gap-1">
        <button type="button" className="gn-icon-btn" style={color} disabled={busy || index === 0} title="Previous page" aria-label="Previous page" onClick={onPrev}>
          <ChevronLeft size={18} />
        </button>
        <span className="min-w-[84px] text-center tabular-nums" aria-live="polite">
          Page {index + 1} of {count}
        </span>
        <button type="button" className="gn-icon-btn" style={color} disabled={busy || index >= count - 1} title="Next page" aria-label="Next page" onClick={onNext}>
          <ChevronRight size={18} />
        </button>
      </div>

      <button type="button" className="flex items-center gap-1 rounded-md px-2 py-1 opacity-85 hover:bg-white/10 hover:opacity-100" disabled={busy} title="Add a new page at the end" onClick={onAdd}>
        <FilePlus2 size={14} />
        <span>New page</span>
      </button>
    </div>
  );
}
