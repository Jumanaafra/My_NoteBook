import { useEffect, useRef, useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Notebook } from '../types/notebook';
import { getTheme, notebookThemes, paperBackground } from '../themes/notebookThemes';
import Panel from './Panel';

interface Props {
  notebooks: Notebook[];
  activeId: string;
  onOpen: (id: string) => void;
  onCreate: (title: string, themeId: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const SUGGESTIONS = ['English', 'Mathematics', 'Computer Science', 'Science', 'Social Studies', 'Digital Marketing', 'AI & Automation'];

function Cover({ themeId, size = 'md' }: { themeId: string; size?: 'md' | 'sm' }) {
  const t = getTheme(themeId);
  const cls = size === 'md' ? 'h-11 w-8' : 'h-6 w-5';
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-[3px] shadow ${cls}`} style={{ background: t.cover }}>
      <span className="absolute inset-y-1 left-1.5 right-0.5 rounded-[1px]" style={paperBackground(t, 'ruled')} />
    </span>
  );
}

export default function SubjectsPanel({ notebooks, activeId, onOpen, onCreate, onRename, onDelete, onClose }: Props) {
  const [name, setName] = useState('');
  const [themeId, setThemeId] = useState(notebookThemes[0].id);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!confirmDelete) return;
    const t = window.setTimeout(() => setConfirmDelete(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirmDelete]);

  const create = () => {
    if (!name.trim()) {
      inputRef.current?.focus();
      return;
    }
    onCreate(name.trim(), themeId);
  };

  const unused = SUGGESTIONS.filter((s) => !notebooks.some((n) => n.title.toLowerCase() === s.toLowerCase())).slice(0, 4);

  return (
    <Panel
      title="My Subjects"
      subtitle={`${notebooks.length} notebook${notebooks.length === 1 ? '' : 's'} · each has its own pages and theme`}
      onClose={onClose}
      footer={
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Create new subject</div>
          <div className="flex gap-2">
            <input
              ref={inputRef}
              className="min-w-0 flex-1 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-[13px] outline-none focus:border-neutral-500"
              placeholder="e.g. Mathematics"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && create()}
            />
            <button type="button" className="flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-neutral-700" onClick={create}>
              <Plus size={14} /> Create
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {notebookThemes.map((t) => (
              <button key={t.id} type="button" title={t.name} aria-label={`Theme ${t.name}`} className={`rounded p-0.5 ${themeId === t.id ? 'ring-2 ring-neutral-800' : ''}`} onClick={() => setThemeId(t.id)}>
                <Cover themeId={t.id} size="sm" />
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-neutral-200" />
            {unused.map((s) => (
              <button key={s} type="button" className="rounded-full border border-neutral-200 px-2 py-0.5 text-[11px] text-neutral-600 hover:bg-neutral-100" onClick={() => setName(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <ul className="m-0 list-none p-2">
        {notebooks.map((nb) => {
          const active = nb.id === activeId;
          const count = nb.pageIds.length || 1;
          return (
            <li key={nb.id} className={`group flex items-center gap-3 rounded-xl px-2 py-2 ${active ? 'bg-neutral-100' : 'hover:bg-neutral-50'}`}>
              <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => (active ? onClose() : onOpen(nb.id))} disabled={editing === nb.id}>
                <Cover themeId={nb.themeId} />
                <span className="min-w-0 flex-1">
                  {editing === nb.id ? (
                    <input
                      autoFocus
                      className="w-full rounded border border-neutral-300 px-1.5 py-0.5 text-[14px] font-semibold outline-none"
                      value={draft}
                      maxLength={60}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onRename(nb.id, draft.trim() || nb.title);
                          setEditing(null);
                        } else if (e.key === 'Escape') setEditing(null);
                      }}
                    />
                  ) : (
                    <span className="block truncate text-[14px] font-semibold">{nb.title || 'Untitled subject'}</span>
                  )}
                  <span className="block text-[12px] text-neutral-500">
                    {count} page{count === 1 ? '' : 's'}
                    {active && ' · open now'}
                  </span>
                </span>
              </button>
              {editing === nb.id ? (
                <button
                  type="button"
                  className="gn-tool"
                  title="Save name"
                  aria-label="Save name"
                  onClick={() => {
                    onRename(nb.id, draft.trim() || nb.title);
                    setEditing(null);
                  }}
                >
                  <Check size={15} />
                </button>
              ) : (
                <button
                  type="button"
                  className="gn-tool opacity-60 group-hover:opacity-100"
                  title="Rename"
                  aria-label={`Rename ${nb.title}`}
                  onClick={() => {
                    setEditing(nb.id);
                    setDraft(nb.title);
                  }}
                >
                  <Pencil size={14} />
                </button>
              )}
              <button
                type="button"
                className={`flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] ${confirmDelete === nb.id ? 'bg-red-600 text-white' : 'text-neutral-500 opacity-60 hover:bg-red-50 hover:text-red-700 group-hover:opacity-100'}`}
                title="Delete subject"
                aria-label={`Delete ${nb.title}`}
                onClick={() => {
                  if (confirmDelete === nb.id) {
                    onDelete(nb.id);
                    setConfirmDelete(null);
                  } else setConfirmDelete(nb.id);
                }}
              >
                <Trash2 size={14} />
                {confirmDelete === nb.id && <span>Delete {count} page{count === 1 ? '' : 's'}?</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
