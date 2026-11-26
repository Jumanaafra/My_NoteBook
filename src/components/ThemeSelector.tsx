import { useEffect, useRef, useState } from 'react';
import { Palette } from 'lucide-react';
import type { Notebook, NotebookTheme } from '../types/notebook';
import { notebookThemes, paperStyles, paperBackground } from '../themes/notebookThemes';

interface Props {
  theme: NotebookTheme;
  notebook: Notebook;
  pageTurnAnimation: boolean;
  onChange: (patch: Partial<Pick<Notebook, 'themeId' | 'paper' | 'font'>>) => void;
  onToggleAnimation: (on: boolean) => void;
}

export default function ThemeSelector({ theme, notebook, pageTurnAnimation, onChange, onToggleAnimation }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !e.composedPath().includes(ref.current)) setOpen(false);
    };
    const root = ref.current?.getRootNode() as Document | ShadowRoot | undefined;
    root?.addEventListener('pointerdown', close as EventListener);
    return () => root?.removeEventListener('pointerdown', close as EventListener);
  }, [open]);

  const chip = (active: boolean) =>
    `rounded-md border px-2 py-1 text-[12px] transition-colors ${active ? 'border-neutral-800 bg-neutral-800 text-white' : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100'}`;

  return (
    <div ref={ref} className="relative">
      <button type="button" className="gn-icon-btn" style={{ color: theme.headerText }} title="Notebook style" aria-label="Notebook style" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Palette size={16} />
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-50 w-64 rounded-xl border border-neutral-200 bg-white p-3 font-ui text-neutral-800 shadow-2xl">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Theme</div>
          <div className="grid grid-cols-2 gap-2">
            {notebookThemes.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChange({ themeId: t.id })}
                className={`flex items-center gap-2 rounded-lg border p-1.5 text-left text-[12px] ${t.id === theme.id ? 'border-neutral-800 ring-1 ring-neutral-800' : 'border-neutral-200 hover:border-neutral-400'}`}
              >
                <span className="relative block h-8 w-6 shrink-0 overflow-hidden rounded-sm shadow" style={{ background: t.cover }}>
                  <span className="absolute inset-y-1 left-1.5 right-0.5 rounded-[1px]" style={paperBackground(t, 'ruled')} />
                </span>
                {t.name}
              </button>
            ))}
          </div>

          <div className="mb-1.5 mt-3 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Paper</div>
          <div className="flex flex-wrap gap-1.5">
            {paperStyles.map((p) => (
              <button key={p.id} type="button" className={chip(notebook.paper === p.id)} onClick={() => onChange({ paper: p.id })}>
                {p.name}
              </button>
            ))}
          </div>

          <div className="mb-1.5 mt-3 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Typed text</div>
          <div className="flex gap-1.5">
            <button type="button" className={chip(notebook.font === 'hand')} onClick={() => onChange({ font: 'hand' })}>
              <span className="font-hand">Handwriting</span>
            </button>
            <button type="button" className={chip(notebook.font === 'clean')} onClick={() => onChange({ font: 'clean' })}>
              Clean
            </button>
          </div>

          <label className="mt-3 flex cursor-pointer items-center gap-2 text-[12px] text-neutral-700">
            <input type="checkbox" checked={pageTurnAnimation} onChange={(e) => onToggleAnimation(e.target.checked)} />
            Page-turn animation
          </label>
        </div>
      )}
    </div>
  );
}
