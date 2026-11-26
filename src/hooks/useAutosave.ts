import { useCallback, useEffect, useRef, useState } from 'react';
import type { NotebookPage } from '../types/notebook';
import { notebookStore } from '../database/notebookDB';

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error';

const DELAY = 700;
const BACKUP_KEY = 'gptNotebook:unsaved';

/**
 * Debounced autosave of pages to IndexedDB.
 *
 * Pending pages are also mirrored to sessionStorage, so if the tab crashes or the
 * extension reloads before the write completes they are recovered on next load.
 */
export function useAutosave() {
  const pending = useRef(new Map<string, NotebookPage>());
  const timer = useRef<number | undefined>(undefined);
  const [status, setStatus] = useState<SaveStatus>('saved');

  const writeBackup = () => {
    try {
      sessionStorage.setItem(BACKUP_KEY, JSON.stringify(Array.from(pending.current.values())));
    } catch {
      /* quota or disabled storage */
    }
  };

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (pending.current.size === 0) return;
    const pages = Array.from(pending.current.values());
    pending.current.clear();
    setStatus('saving');
    try {
      await Promise.all(pages.map((p) => notebookStore.putPage(p)));
      if (pending.current.size === 0) {
        sessionStorage.removeItem(BACKUP_KEY);
        setStatus('saved');
      }
    } catch (err) {
      console.warn('[GPT Notebook] autosave failed', err);
      // Put them back so the next flush retries.
      for (const p of pages) if (!pending.current.has(p.id)) pending.current.set(p.id, p);
      writeBackup();
      setStatus('error');
      timer.current = window.setTimeout(() => void flush(), DELAY * 4);
    }
  }, []);

  const schedule = useCallback(
    (page: NotebookPage) => {
      pending.current.set(page.id, page);
      writeBackup();
      setStatus('pending');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), DELAY);
    },
    [flush],
  );

  useEffect(() => {
    const onHide = () => void flush();
    const onVisibility = () => document.visibilityState === 'hidden' && onHide();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
      void flush();
    };
  }, [flush]);

  return { schedule, flush, status };
}

/** Returns pages that were edited but never confirmed as saved (crash recovery). */
export function takeUnsavedBackup(): NotebookPage[] {
  try {
    const raw = sessionStorage.getItem(BACKUP_KEY);
    sessionStorage.removeItem(BACKUP_KEY);
    return raw ? (JSON.parse(raw) as NotebookPage[]) : [];
  } catch {
    return [];
  }
}
