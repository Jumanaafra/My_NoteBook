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

function newNotebook(title = 'My Notebook', themeId = DEFAULT_THEME_ID): Notebook {
  const now = Date.now();
  return { id: uid(), title, themeId, paper: 'ruled', font: 'hand', pageIds: [], createdAt: now, updatedAt: now };
}

/** Fills in fields added in later versions, so notebooks from older builds keep working. */
const normalize = (nb: Notebook): Notebook => ({ ...nb, font: nb.font ?? 'hand', paper: nb.paper ?? 'ruled', pageIds: nb.pageIds ?? [] });

const byOrder = (a: Notebook, b: Notebook) => a.createdAt - b.createdAt;

/**
 * Loads a notebook's pages, re-applies unsaved edits from a crash, makes sure it
 * has at least one page and that its page list (used for page counts) is right.
 */
async function loadPages(nb: Notebook): Promise<{ notebook: Notebook; pages: NotebookPage[] }> {
  let list = await notebookStore.getPages(nb.id);

  const recovered = takeUnsavedBackup().filter((p) => p.notebookId === nb.id);
  for (const r of recovered) {
    const existing = list.find((p) => p.id === r.id);
    if (!existing || existing.updatedAt < r.updatedAt) {
      await notebookStore.putPage(r);
      list = existing ? list.map((p) => (p.id === r.id ? r : p)) : [...list, r];
    }
  }
  list.sort((a, b) => a.index - b.index);
  if (list.length === 0) list = [await notebookStore.putPage(newPage(nb.id, 0))];

  const ids = list.map((p) => p.id);
  let notebook = nb;
  if (ids.join() !== nb.pageIds.join()) notebook = await notebookStore.putNotebook({ ...nb, pageIds: ids });
  return { notebook, pages: list };
}

export function useNotebook() {
  const [settings, setSettings] = useState<UiSettings | null>(null);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [pages, setPages] = useState<NotebookPage[]>([]);
  const [error, setError] = useState<string | null>(null);
  /** Bumped when the open page must be re-rendered from storage (other tab, subject switch). */
  const [revision, setRevision] = useState(0);
  const { schedule, flush, status } = useAutosave();

  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const notebookRef = useRef(notebook);
  notebookRef.current = notebook;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const notebooksRef = useRef(notebooks);
  notebooksRef.current = notebooks;

  /** Replaces the open notebook and keeps the subject list in step with it. */
  const applyNotebook = useCallback((nb: Notebook) => {
    notebookRef.current = nb;
    setNotebook(nb);
    setNotebooks((list) => (list.some((n) => n.id === nb.id) ? list.map((n) => (n.id === nb.id ? nb : n)) : [...list, nb].sort(byOrder)));
  }, []);

  /* ---------- initial load ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await loadSettings();
        let all = (await notebookStore.getNotebooks()).map(normalize).sort(byOrder);
        if (all.length === 0) all = [await notebookStore.putNotebook(newNotebook())];
        const active = all.find((n) => n.id === s.activeNotebookId) ?? [...all].sort((a, b) => b.updatedAt - a.updatedAt)[0];
        const { notebook: nb, pages: list } = await loadPages(active);
        const next: UiSettings = { ...s, activeNotebookId: nb.id, lastPageIndex: Math.min(Math.max(0, s.lastPageIndex), list.length - 1) };
        if (cancelled) return;
        setNotebooks(all.map((n) => (n.id === nb.id ? nb : n)));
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

  // When this tab comes back into view, pick up notes and subjects changed in other tabs.
  const notebookId = notebook?.id;
  useEffect(() => {
    if (!notebookId) return;
    const refresh = async () => {
      if (document.visibilityState !== 'visible') return;
      await flush();
      try {
        const all = (await notebookStore.getNotebooks()).map(normalize).sort(byOrder);
        const nb = all.find((n) => n.id === notebookId);
        if (!nb) {
          // The open subject was deleted in another tab: fall back to the first one.
          if (all[0]) {
            const loaded = await loadPages(all[0]);
            setNotebooks(all);
            applyNotebook(loaded.notebook);
            pagesRef.current = loaded.pages;
            setPages(loaded.pages);
            updateSettings({ activeNotebookId: loaded.notebook.id, lastPageIndex: 0 });
            setRevision((r) => r + 1);
          }
          return;
        }
        setNotebooks(all.map((n) => (n.id === notebookId && notebookRef.current && notebookRef.current.updatedAt >= n.updatedAt ? notebookRef.current : n)));
        const list = await notebookStore.getPages(notebookId);
        if (list.length === 0) return;
        const sig = (l: NotebookPage[]) => l.map((p) => `${p.id}:${p.updatedAt}`).join('|');
        if (notebookRef.current && notebookRef.current.updatedAt < nb.updatedAt) applyNotebook(nb);
        if (sig(list) !== sig(pagesRef.current)) {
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
  }, [notebookId, flush, applyNotebook, updateSettings]);

  /* ---------- the open notebook ---------- */
  const updateNotebook = useCallback(
    (patch: Partial<Notebook>) => {
      const cur = notebookRef.current;
      if (!cur) return;
      const next = { ...cur, ...patch, updatedAt: Date.now() };
      applyNotebook(next);
      void notebookStore.putNotebook(next);
    },
    [applyNotebook],
  );

  const syncPageIds = useCallback((list: NotebookPage[]) => updateNotebook({ pageIds: list.map((p) => p.id) }), [updateNotebook]);

  /* ---------- subjects (multiple notebooks) ---------- */
  const openNotebook = useCallback(
    async (id: string) => {
      const cur = notebookRef.current;
      if (cur?.id === id) return;
      await flush();
      const target = await notebookStore.getNotebook(id);
      if (!target) return;
      const { notebook: nb, pages: list } = await loadPages(normalize(target));
      const remembered = settingsRef.current?.lastPageByNotebook[nb.id] ?? 0;
      applyNotebook(nb);
      pagesRef.current = list;
      setPages(list);
      updateSettings((s) => ({
        activeNotebookId: nb.id,
        lastPageIndex: Math.min(remembered, list.length - 1),
        lastPageByNotebook: cur ? { ...s.lastPageByNotebook, [cur.id]: s.lastPageIndex } : s.lastPageByNotebook,
      }));
      setRevision((r) => r + 1);
    },
    [flush, applyNotebook, updateSettings],
  );

  const createNotebook = useCallback(
    async (title: string, themeId?: string) => {
      const nb = await notebookStore.putNotebook(newNotebook(title.trim() || 'Untitled subject', themeId ?? notebookRef.current?.themeId));
      setNotebooks((list) => [...list, nb].sort(byOrder));
      await openNotebook(nb.id);
      return nb;
    },
    [openNotebook],
  );

  const renameNotebook = useCallback(
    async (id: string, title: string) => {
      if (notebookRef.current?.id === id) return updateNotebook({ title });
      const target = await notebookStore.getNotebook(id);
      if (!target) return;
      const next = { ...normalize(target), title, updatedAt: Date.now() };
      await notebookStore.putNotebook(next);
      setNotebooks((list) => list.map((n) => (n.id === id ? next : n)));
    },
    [updateNotebook],
  );

  const deleteNotebook = useCallback(
    async (id: string) => {
      await flush();
      const remaining = notebooksRef.current.filter((n) => n.id !== id);
      if (notebookRef.current?.id === id) {
        const fallback = remaining[0] ?? (await notebookStore.putNotebook(newNotebook()));
        if (!remaining[0]) setNotebooks((list) => [...list, fallback]);
        await openNotebook(fallback.id);
      }
      await notebookStore.deleteNotebook(id);
      setNotebooks((list) => list.filter((n) => n.id !== id));
      updateSettings((s) => {
        const rest = { ...s.lastPageByNotebook };
        delete rest[id];
        return { lastPageByNotebook: rest };
      });
    },
    [flush, openNotebook, updateSettings],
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
    const nb = notebookRef.current;
    if (!nb) return;
    await flush();
    const page = newPage(nb.id, pagesRef.current.length);
    await notebookStore.putPage(page);
    const list = [...pagesRef.current, page];
    pagesRef.current = list;
    setPages(list);
    syncPageIds(list);
    return { index: list.length - 1, page };
  }, [flush, syncPageIds]);

  const deletePage = useCallback(
    async (index: number) => {
      if (!notebookRef.current) return;
      await flush();
      const target = pagesRef.current[index];
      if (!target) return;
      if (pagesRef.current.length === 1) {
        updatePage(target.id, { html: '', strokes: [] });
        setRevision((r) => r + 1);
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
    [flush, updatePage, syncPageIds, updateSettings],
  );

  return {
    ready: !!settings && !!notebook && pages.length > 0,
    error,
    revision,
    settings,
    updateSettings,
    notebooks,
    notebook,
    updateNotebook,
    openNotebook,
    createNotebook,
    renameNotebook,
    deleteNotebook,
    pages,
    pageIndex,
    goToPage,
    addPage,
    deletePage,
    updatePage,
    flush,
    saveStatus: status,
  };
}

export type NotebookApi = ReturnType<typeof useNotebook>;
