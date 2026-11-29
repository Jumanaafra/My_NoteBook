import { Check, CircleAlert, FileDown, LibraryBig, LoaderCircle, Minus, Search, X } from 'lucide-react';
import type { Notebook, NotebookTheme } from '../types/notebook';
import type { SaveStatus } from '../hooks/useAutosave';
import ThemeSelector from './ThemeSelector';

interface Props {
  theme: NotebookTheme;
  notebook: Notebook;
  saveStatus: SaveStatus;
  pageTurnAnimation: boolean;
  onTitleChange: (title: string) => void;
  onStyleChange: (patch: Partial<Pick<Notebook, 'themeId' | 'paper' | 'font'>>) => void;
  onToggleAnimation: (on: boolean) => void;
  onOpenPanel: (panel: 'subjects' | 'search' | 'export') => void;
  onMinimize: () => void;
  onClose: () => void;
  onDragStart: (e: React.PointerEvent) => void;
}

const statusLabel: Record<SaveStatus, string> = { saved: 'Saved', pending: 'Editing…', saving: 'Saving…', error: 'Not saved, retrying' };

export default function NotebookHeader(p: Props) {
  const { theme } = p;
  return (
    <div
      className="flex h-11 shrink-0 cursor-grab select-none items-center gap-1.5 rounded-t-[14px] pl-3 pr-1.5 active:cursor-grabbing"
      style={{ background: `linear-gradient(to bottom, ${theme.header}, ${theme.cover})`, color: theme.headerText }}
      onPointerDown={p.onDragStart}
    >
      <button
        type="button"
        className="gn-icon-btn -ml-1 shrink-0"
        style={{ color: theme.headerText }}
        title="My subjects (switch or create notebooks)"
        aria-label="My subjects"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => p.onOpenPanel('subjects')}
      >
        <LibraryBig size={17} />
      </button>
      <input
        className="min-w-0 max-w-[55%] cursor-text rounded bg-transparent px-1 py-0.5 font-ui text-[14px] font-semibold outline-none placeholder:opacity-60 hover:bg-white/10 focus:bg-white/15"
        style={{ color: theme.headerText, width: `${Math.max(10, p.notebook.title.length + 2)}ch` }}
        value={p.notebook.title}
        placeholder="Untitled subject"
        aria-label="Subject name"
        maxLength={60}
        onChange={(e) => p.onTitleChange(e.target.value)}
        onPointerDown={(e) => e.stopPropagation()}
      />
      {/* Empty space: the drag handle */}
      <span className="flex-1 self-stretch" />
      <span className="flex shrink-0 items-center gap-1 text-[11px] opacity-75" title={statusLabel[p.saveStatus]} aria-live="polite">
        {p.saveStatus === 'saved' && <Check size={13} />}
        {(p.saveStatus === 'saving' || p.saveStatus === 'pending') && <LoaderCircle size={13} className="animate-spin" />}
        {p.saveStatus === 'error' && <CircleAlert size={13} />}
      </span>
      <div className="flex items-center" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" className="gn-icon-btn" style={{ color: theme.headerText }} title="Search all pages" aria-label="Search pages" onClick={() => p.onOpenPanel('search')}>
          <Search size={16} />
        </button>
        <button type="button" className="gn-icon-btn" style={{ color: theme.headerText }} title="Export pages as PDF" aria-label="Export PDF" onClick={() => p.onOpenPanel('export')}>
          <FileDown size={16} />
        </button>
        <ThemeSelector theme={theme} notebook={p.notebook} pageTurnAnimation={p.pageTurnAnimation} onChange={p.onStyleChange} onToggleAnimation={p.onToggleAnimation} />
        <button type="button" className="gn-icon-btn" style={{ color: theme.headerText }} title="Minimize" aria-label="Minimize notebook" onClick={p.onMinimize}>
          <Minus size={16} />
        </button>
        <button type="button" className="gn-icon-btn" style={{ color: theme.headerText }} title="Close (Alt+Shift+N reopens)" aria-label="Close notebook" onClick={p.onClose}>
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
