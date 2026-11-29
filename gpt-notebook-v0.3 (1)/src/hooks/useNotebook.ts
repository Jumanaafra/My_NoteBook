import { useCallback, useEffect, useRef, useState } from 'react';
import type { Notebook, NotebookPage, UiSettings } from '../types/notebook';
import { notebookStore } from '../database/notebookDB';
import { DEFAULT_THEME_ID } from '../themes/notebookThemes';
import { loadSettings, onSettingsChanged, saveSettings } from '../utils/settings';
import { uid } from '../utils/id';
import { takeUnsavedBackup, useAutosave } from './useAutosave';

export function newPage(notebookId: string, index: number): NotebookPage {
  const now = Date.now();
  return { id: uid(), notebookId, index, html: '', strokes: [], createdAt: now, updatedAt: now };
}

function newNotebook(): Notebook {
  const now = Date.now();
  return { id: uid(), title: 'My Notebook', themeId: DEFAULT_THEME_ID, paper: 'ruled', font: 'hand', pageIds: [], createdAt: now, updatedAt: now };
}

export function useNotebook() {
  const [settings, setSettings] = useState<UiSettings | null>(null);
  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [pages, setPages] = useState<NotebookPage[]>([]);
  const [error, setError] = useState<string | null>(null);
  /** Bumped when another tab changed the notes, so the open page is re-rendered from storage. */
  const [revision, setRevision] = useState(0);
  const { schedule, flush, status } = useAutosave();
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  /* ---------- initial load ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await loadSettings();
        let nb = s.activeNotebookId ? await notebookStore.getNotebook(s.activeNotebookId) : undefined;
        if (!nb) nb = (await notebookStore.getNotebooks()).sort((a, b) => b.updatedAt - a.updatedAt)[0];
        if (!nb) nb = await notebookStore.putNotebook(newNotebook());
        nb = { ...nb, font: nb.font ?? 'hand', paper: nb.paper ?? 'ruled' };

        let list = await notebookStore.getPages(nb.id);

        // Crash recovery: re-apply edits that never reached the database.
        const recovered = takeUnsavedBackup().filter((p) => p.notebookId === nb!.id);
        for (const r of recovered) {
          const existing = list.find((p) => p.id === r.id);
          if (!existing || existing.updatedAt < r.updatedAt) {
            await notebookStore.putPage(r);
            list = existing ? list.map((p) => (p.id === r.id ? r : p)) : [...list, r];
          }
        }
        list.sort((a, b) => a.index - b.index);

        if (list.length === 0) list = [await notebookStore.putPage(newPage(nb.id, 0))];
        const next: UiSettings = { ...s, activeNotebookId: nb.id, lastPageIndex: Math.min(Math.max(0, s.lastPageIndex), list.length - 1) };
        if (cancelled) return;
        setSettings(next);
        setNotebook(nb);
        setPages(list);
        void saveSettings(next);
      } catch (err) {
        console.error('[GPT Notebook] failed to load', err);
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------- settings ---------- */
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const updateSettings = useCallback((patch: Partial<UiSettings> | ((s: UiSettings) => Partial<UiSettings>)) => {
    const cur = settingsRef.current;
    if (!cur) return;
    const next = { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) };
    settingsRef.current = next;
    setSettings(next);
    void saveSettings(next);
  }, []);

  /* ---------- sharing between tabs ---------- */

  // Open/close and minimise follow the toolbar button and other tabs.
  useEffect(
    () =>
      onSettingsChanged((remote) => {
        const cur = settingsRef.current;
        if (!cur) return;
        const visible = remote.visible ?? cur.visible;
        const minimized = remote.minimized ?? cur.minimized;
        if (visible === cur.visible && minimized === cur.minimized) return;
        const next = { ...cur, visible, minimized };
        settingsRef.current = next;
        setSettings(next);
      }),
    [],
  );

  // When this tab comes back into view, pick up notes written in other tabs.
  const notebookId = notebook?.id;
  useEffect(() => {
    if (!notebookId) return;
    const refresh = async () => {
      if (document.visibilityState !== 'visible') return;
      await flush();
      try {
        const [nb, list] = await Promise.all([notebookStore.getNotebook(notebookId), notebookStore.getPages(notebookId)]);
        if (!nb || list.length === 0) return;
        const sig = (l: NotebookPage[]) => l.map((p) => `${p.id}:${p.updatedAt}`).join('|');
        const changed = sig(list) !== sig(pagesRef.current);
        setNotebook((cur) => (cur && cur.updatedAt >= nb.updatedAt ? cur : { ...nb, font: nb.font ?? 'hand', paper: nb.paper ?? 'ruled' }));
        if (changed) {
          pagesRef.current = list;
          setPages(list);
          setRevision((r) => r + 1);
        }
      } catch {
        /* extension reloaded; ignore */
      }
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [notebookId, flush]);

  /* ---------- notebook ---------- */
  const updateNotebook = useCallback((patch: Partial<Notebook>) => {
    setNotebook((cur) => {
      if (!cur) return cur;
      const next = { ...cur, ...patch, updatedAt: Date.now() };
      void notebookStore.putNotebook(next);
      return next;
    });
  }, []);

  const syncPageIds = useCallback(
    (list: NotebookPage[]) => updateNotebook({ pageIds: list.map((p) => p.id) }),
    [updateNotebook],
  );

  /* ---------- pages ---------- */
  const updatePage = useCallback(
    (id: string, patch: Partial<Pick<NotebookPage, 'html' | 'strokes'>>) => {
      const cur = pagesRef.current.find((p) => p.id === id);
      if (!cur) return;
      const updated = { ...cur, ...patch, updatedAt: Date.now() };
      const list = pagesRef.current.map((p) => (p.id === id ? updated : p));
      pagesRef.current = list;
      setPages(list);
      schedule(updated);
    },
    [schedule],
  );

  const pageIndex = settings ? Math.min(settings.lastPageIndex, Math.max(0, pages.length - 1)) : 0;

  const goToPage = useCallback(
    (index: number) => {
      const max = pagesRef.current.length - 1;
      updateSettings({ lastPageIndex: Math.min(Math.max(0, index), max) });
    },
    [updateSettings],
  );

  const addPage = useCallback(async () => {
    if (!notebook) return;
    await flush();
    const page = newPage(notebook.id, pagesRef.current.length);
    await notebookStore.putPage(page);
    const list = [...pagesRef.current, page];
    pagesRef.current = list;
    setPages(list);
    syncPageIds(list);
    return { index: list.length - 1, page };
  }, [notebook, flush, syncPageIds]);

  const deletePage = useCallback(
    async (index: number) => {
      if (!notebook) return;
      await flush();
      const target = pagesRef.current[index];
      if (!target) return;
      if (pagesRef.current.length === 1) {
        updatePage(target.id, { html: '', strokes: [] });
        return;
      }
      await notebookStore.deletePage(target.id);
      const list = pagesRef.current.filter((p) => p.id !== target.id).map((p, i) => ({ ...p, index: i }));
      await Promise.all(list.map((p) => notebookStore.putPage(p)));
      pagesRef.current = list;
      setPages(list);
      syncPageIds(list);
      updateSettings({ lastPageIndex: Math.min(index, list.length - 1) });
    },
    [notebook, flush, updatePage, syncPageIds, updateSettings],
  );

  return {
    ready: !!settings && !!notebook && pages.length > 0,
    error,
    revision,
    settings,
    updateSettings,
    notebook,
    updateNotebook,
    pages,
    pageIndex,
    goToPage,
    addPage,
    deletePage,
    updatePage,
    saveStatus: status,
  };
}

export type NotebookApi = ReturnType<typeof useNotebook>;
