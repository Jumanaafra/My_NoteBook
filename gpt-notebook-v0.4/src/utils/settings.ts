import type { UiSettings } from '../types/notebook';

const KEY = 'gptNotebook:ui';

export const DEFAULT_WIDTH = 440;
export const DEFAULT_HEIGHT = 600;

export function defaultSettings(): UiSettings {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  return {
    visible: true,
    minimized: false,
    // Top-right corner: away from ChatGPT's message box (bottom centre) and sidebar (left).
    x: Math.max(16, vw - DEFAULT_WIDTH - 24),
    y: 72,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    activeNotebookId: null,
    lastPageIndex: 0,
    lastPageByNotebook: {},
    mode: 'type',
    pen: {
      penColor: '',
      penSize: 2.5,
      highlighterColor: '#fde047',
      highlighterSize: 16,
      eraserSize: 18,
      eraserMode: 'partial',
    },
    pageTurnAnimation: true,
  };
}

const hasChromeStorage = () => typeof chrome !== 'undefined' && !!chrome.storage?.local;

export async function loadSettings(): Promise<UiSettings> {
  const base = defaultSettings();
  try {
    let stored: Partial<UiSettings> | undefined;
    if (hasChromeStorage()) {
      stored = (await chrome.storage.local.get(KEY))[KEY] as Partial<UiSettings> | undefined;
    } else {
      const raw = localStorage.getItem(KEY);
      stored = raw ? (JSON.parse(raw) as Partial<UiSettings>) : undefined;
    }
    if (!stored) return base;
    return { ...base, ...stored, pen: { ...base.pen, ...(stored.pen ?? {}) }, lastPageByNotebook: { ...(stored.lastPageByNotebook ?? {}) } };
  } catch {
    return base;
  }
}

export async function saveSettings(settings: UiSettings): Promise<void> {
  try {
    if (hasChromeStorage()) await chrome.storage.local.set({ [KEY]: settings });
    else localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* extension context invalidated (extension reloaded) – nothing to do */
  }
}

/** Called when another tab (or the toolbar button) changes the shared settings. */
export function onSettingsChanged(cb: (s: Partial<UiSettings>) => void): () => void {
  if (!hasChromeStorage()) return () => {};
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && changes[KEY]?.newValue) cb(changes[KEY].newValue as Partial<UiSettings>);
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
