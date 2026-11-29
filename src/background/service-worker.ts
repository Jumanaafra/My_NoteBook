import { handleDbRequest } from '../database/notebookDB';
import type { RuntimeMessage } from '../types/notebook';

const SETTINGS_KEY = 'gptNotebook:ui';
const INJECTABLE = /^https?:\/\//;

/**
 * Show/hide is one shared setting, so the notebook opens or closes on every tab
 * at once (each tab listens to chrome.storage changes).
 */
async function toggle(tab?: chrome.tabs.Tab) {
  const stored = ((await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY] ?? {}) as { visible?: boolean; minimized?: boolean };
  const showing = (stored.visible ?? true) && !stored.minimized;
  await chrome.storage.local.set({
    [SETTINGS_KEY]: { ...stored, visible: !showing, minimized: false },
  });
  if (!showing) await ensureInjected(tab);
}

/**
 * Tabs that were open before the extension was installed or reloaded have no
 * content script yet. Clicking the icon (or the shortcut) grants activeTab, which
 * lets us inject it right away instead of asking the user to refresh.
 */
async function ensureInjected(tab?: chrome.tabs.Tab) {
  if (!tab?.id || !tab.url || !INJECTABLE.test(tab.url)) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'notebook:ping' } satisfies RuntimeMessage);
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    } catch (err) {
      // Pages Chrome protects (Web Store, some PDFs) cannot host extensions.
      console.warn('[GPT Notebook] cannot open on this page', err);
    }
  }
}

chrome.action.onClicked.addListener((tab) => void toggle(tab));

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'toggle-notebook') return;
  const target = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  await toggle(target);
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage, sender, sendResponse) => {
  if (message?.type === 'export:open') {
    // The print view is an extension page: it reads the notes straight from IndexedDB
    // and is not affected by the website's styles or security rules.
    const url = chrome.runtime.getURL(`export.html?nb=${encodeURIComponent(message.notebookId)}&pages=${message.pageIds.map(encodeURIComponent).join(',')}&w=${Math.round(message.width) || 400}`);
    chrome.tabs
      .create({ url, index: sender.tab ? sender.tab.index + 1 : undefined, openerTabId: sender.tab?.id })
      .then(() => sendResponse({ ok: true }))
      .catch((err: unknown) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }
  if (!message || typeof message.type !== 'string' || !message.type.startsWith('db:')) return false;
  handleDbRequest(message as Extract<RuntimeMessage, { type: `db:${string}` }>)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }));
  return true; // keep the channel open for the async response
});
