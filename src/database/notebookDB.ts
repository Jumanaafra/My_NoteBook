import type { DbRequest, DbResponse, Notebook, NotebookPage } from '../types/notebook';

/**
 * IndexedDB storage for notebooks and pages.
 *
 * The database lives in the extension's own origin (it is opened by the service
 * worker), so notes survive clearing ChatGPT's site data and can later be shared
 * with other learning websites. The content script talks to it through
 * `notebookStore`, which sends runtime messages to the service worker.
 */

const DB_NAME = 'gpt-notebook';
const DB_VERSION = 1;
const NOTEBOOKS = 'notebooks';
const PAGES = 'pages';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(NOTEBOOKS)) db.createObjectStore(NOTEBOOKS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(PAGES)) {
        const pages = db.createObjectStore(PAGES, { keyPath: 'id' });
        pages.createIndex('notebookId', 'notebookId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export const notebookDB = {
  getNotebooks: () => run<Notebook[]>(NOTEBOOKS, 'readonly', (s) => s.getAll() as IDBRequest<Notebook[]>),
  getNotebook: (id: string) => run<Notebook | undefined>(NOTEBOOKS, 'readonly', (s) => s.get(id)),
  putNotebook: (notebook: Notebook) => run(NOTEBOOKS, 'readwrite', (s) => s.put(notebook)).then(() => notebook),
  getPages: (notebookId: string) =>
    run<NotebookPage[]>(PAGES, 'readonly', (s) => s.index('notebookId').getAll(notebookId) as IDBRequest<NotebookPage[]>).then((pages) =>
      pages.sort((a, b) => a.index - b.index),
    ),
  putPage: (page: NotebookPage) => run(PAGES, 'readwrite', (s) => s.put(page)).then(() => page),
  deletePage: (id: string) => run(PAGES, 'readwrite', (s) => s.delete(id)).then(() => true),
  /** Deletes a subject notebook together with all of its pages, in one transaction. */
  deleteNotebook: (id: string) =>
    openDB().then(
      (db) =>
        new Promise<boolean>((resolve, reject) => {
          const tx = db.transaction([NOTEBOOKS, PAGES], 'readwrite');
          tx.objectStore(NOTEBOOKS).delete(id);
          const req = tx.objectStore(PAGES).index('notebookId').openKeyCursor(IDBKeyRange.only(id));
          req.onsuccess = () => {
            const cursor = req.result;
            if (!cursor) return;
            tx.objectStore(PAGES).delete(cursor.primaryKey);
            cursor.continue();
          };
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        }),
    ),
};

/** Executes a DB request. Used by the service worker message handler. */
export async function handleDbRequest(req: DbRequest): Promise<unknown> {
  switch (req.type) {
    case 'db:getNotebooks':
      return notebookDB.getNotebooks();
    case 'db:getNotebook':
      return notebookDB.getNotebook(req.id);
    case 'db:putNotebook':
      return notebookDB.putNotebook(req.notebook);
    case 'db:getPages':
      return notebookDB.getPages(req.notebookId);
    case 'db:putPage':
      return notebookDB.putPage(req.page);
    case 'db:deletePage':
      return notebookDB.deletePage(req.id);
    case 'db:deleteNotebook':
      return notebookDB.deleteNotebook(req.id);
  }
}

const hasExtensionRuntime = () => typeof chrome !== 'undefined' && !!chrome.runtime?.id;

async function send<T>(req: DbRequest): Promise<T> {
  if (!hasExtensionRuntime()) {
    // Dev preview (`npm run dev`): no service worker, use IndexedDB directly.
    return (await handleDbRequest(req)) as T;
  }
  const res = (await chrome.runtime.sendMessage(req)) as DbResponse<T> | undefined;
  if (!res) throw new Error('GPT Notebook: no response from the extension. Reload the page.');
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

/** Storage API used by the UI (content script). */
export const notebookStore = {
  getNotebooks: () => send<Notebook[]>({ type: 'db:getNotebooks' }),
  getNotebook: (id: string) => send<Notebook | undefined>({ type: 'db:getNotebook', id }),
  putNotebook: (notebook: Notebook) => send<Notebook>({ type: 'db:putNotebook', notebook }),
  getPages: (notebookId: string) => send<NotebookPage[]>({ type: 'db:getPages', notebookId }),
  putPage: (page: NotebookPage) => send<NotebookPage>({ type: 'db:putPage', page }),
  deletePage: (id: string) => send<boolean>({ type: 'db:deletePage', id }),
  deleteNotebook: (id: string) => send<boolean>({ type: 'db:deleteNotebook', id }),
};
