# GPT Notebook (v0.4)

A Chrome (Manifest V3) extension that floats a realistic spiral notebook above ChatGPT and any other website.
React + TypeScript + Vite + Tailwind CSS + Lucide icons.

## What's in it

**Phase 1: notebook foundation**
- Floating window: drag by the header, resize from the bottom-right corner, minimize to a pill, close.
- Toggle with the toolbar icon or **Alt+Shift+N** (change at `chrome://extensions/shortcuts`).
- Multiple pages: add, previous/next, tear out (delete) a page.
- Keyboard typing with bold, italic, underline, strikethrough, bulleted and numbered lists. Paste is plain text.
- Mouse and stylus handwriting (stylus pressure changes line width, simple palm rejection).
- Four themes: Classic Blue, Kraft Journal, Midnight, Sakura.
- Autosave to IndexedDB (in the extension's own storage, not ChatGPT's), with crash recovery.
- Remembers the last open page, window position and size, and tool settings.

**Phase 2: realistic notebook**
- Metal spiral binding with punched holes, stacked sheets under the page.
- Animated page turns (can be switched off; respects Windows "reduce animations").
- Paper texture with Ruled, Grid, Dotted and Blank sheets, a red double margin line, a top margin with the page date, page numbers.
- Typed text sits on the ruled lines; choose a handwriting font (Segoe Print on Windows) or a clean font.
- Pen with 6 colours and a thickness slider (1 to 12 px).
- Highlighter with 4 colours and a thickness slider.
- Eraser: "Rub out" (partial) or "Whole stroke", size slider (6 to 60 px) with a size cursor, "Clear ink" for the page.
- Undo / redo for ink (Ctrl+Z, Ctrl+Y).

**Student notebook tools (v0.4)**
- **Subjects:** the 📚 button opens *My Subjects*. Create separate notebooks (English, Mathematics, Computer Science…), each with its own pages, theme and last-open page. Rename or delete them there. The subject name is the title in the header.
- **Search:** the 🔍 button (or Ctrl+F while in the notebook) searches every page of the open subject. Results show the page number, the page title (its first line) and the matching text. Click a result to turn to that page; matches are highlighted.
- **Images:** paste screenshots or copied pictures with Ctrl+V, drag image files onto a page, or use the 🖼 button in the toolbar. Click an image to set its size (25–100%) or remove it. You can draw on top of images with the pen.
- **PDF export:** the ⬇ button opens the page picker: tick pages, use Select all / Clear, or type a range like `1-3, 5`. *Export PDF* opens a print view in a new tab; choose **Save as PDF** in Chrome's print dialog. Typed text, images and handwriting are included, scaled to A4.

**Works on every tab (v0.3)**
- Opens on any http/https website, not only ChatGPT.
- One shared notebook: notes written on one site show up on every other site and tab. A tab picks up edits from other tabs when you switch back to it.
- Open/close and minimize apply to all tabs at once.
- Tabs that were already open before installing: click the toolbar icon (or Alt+Shift+N) and it opens there without a refresh.
- Chrome does not allow extensions on `chrome://` pages, the Chrome Web Store or the New Tab page, so the notebook can't appear there.
- Sizes are fixed in px, so sites with odd font sizes don't shrink or enlarge the notebook.

**Staying out of the page's way**
- The notebook lives in a Shadow DOM: no CSS leaks in either direction.
- Keystrokes typed in the notebook are stopped before they reach the page (ChatGPT and many sites otherwise grab keys for their own shortcuts or search boxes).
- The host element is zero-size, so only the notebook window itself takes clicks. It opens top-right, away from the message box.
- It is attached to `<html>`, so it stays open while you switch conversations.

## Build on Windows 11

Requires Node.js 20 or newer (`node -v`).

```powershell
cd gpt-notebook
npm install
npm run build
```

The built extension is in `dist\`. A ready-built `dist` folder is already included in the zip, so you can skip the build to try it.

## Load it in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `dist` folder.
4. Open or refresh any website (for example https://chatgpt.com). The notebook appears top-right.
5. Optional: pin the GPT Notebook icon from the puzzle-piece menu; clicking it shows or hides the notebook.

After rebuilding, click the reload arrow on the extension card in `chrome://extensions`, then refresh ChatGPT.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run build` | Type-check, then build `dist/content.js`, `dist/background.js`, `dist/export.html`, manifest and icons |
| `npm run typecheck` | TypeScript only |
| `npm run dev` | Opens `index.html`, a fake ChatGPT page, for quick UI work in a normal browser tab |

## Project layout

```
manifest.json               Chrome MV3 manifest (copied into dist)
vite.config.ts              Two builds: content script and service worker, each one IIFE file
src/background/service-worker.ts   Toolbar/shortcut toggle, IndexedDB access for the content script
src/content/content.tsx     Content script entry (mounts the notebook)
src/content/inject.css      Tailwind + notebook styles, injected into the Shadow DOM
src/main.tsx                Shadow DOM mounting, key isolation from ChatGPT
src/App.tsx                 Loads the notebook, handles show/hide
src/components/             FloatingNotebook, NotebookHeader, NotebookToolbar, NotebookPage,
                            TypingEditor, DrawingCanvas, PageNavigation, ThemeSelector,
                            SpiralBinding, PageTurn, Panel, SubjectsPanel, SearchPanel, ExportDialog
src/export/                 Print view for PDF export (export.html, built as an extension page)
src/hooks/                  useNotebook (state + pages), useAutosave (debounced saving, recovery)
src/database/notebookDB.ts  IndexedDB schema and the message-based client
src/themes/notebookThemes.ts Themes, paper styles, page geometry
src/utils/                  Stroke rendering, HTML sanitising, search text, images, settings, ids
```

## Data

- Notes, images and drawings: IndexedDB database `gpt-notebook` in the extension's origin (stores `notebooks` = subjects, `pages`). Images are stored inside the page, scaled to at most 1600 px. Drawings are saved as vector strokes, so they stay sharp when the window is resized.
- Window and tool settings: `chrome.storage.local`, key `gptNotebook:ui`.
- Removing the extension deletes both.

## Updating from an older version (keeps your notes)

1. Build the new version (or use the `dist` folder from the zip).
2. Copy the new `dist` files over the `dist` folder Chrome already loads (replace all).
3. In `chrome://extensions`, click the reload ⟳ arrow on the GPT Notebook card.
4. Refresh your open tabs.

Do not click *Remove*: removing the extension deletes its saved notes.
