import { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { sanitizeHtml } from '../utils/sanitize';
import { imageFileToDataUrl, imageFilesFrom } from '../utils/images';
import { LEFT_MARGIN, LINE_HEIGHT, TOP_MARGIN } from '../themes/notebookThemes';
import type { NotebookFont } from '../types/notebook';

interface Props {
  html: string;
  ink: string;
  font: NotebookFont;
  readOnly?: boolean;
  /** When false (drawing mode) the editor stays visible but cannot be focused. */
  enabled: boolean;
  onChange?: (html: string) => void;
  onEditorRef?: (el: HTMLDivElement | null) => void;
}

const PAD_LEFT = LEFT_MARGIN + 12;
const PAD_RIGHT = 22;

/**
 * Inserts images at the caret (or at the end of the page if the editor is not
 * focused). Used for Ctrl+V, drag-and-drop and the toolbar's "Insert image".
 */
export async function insertImages(editor: HTMLDivElement, files: Blob[]) {
  if (!files.length) return;
  const root = editor.getRootNode() as Document | ShadowRoot;
  if (root.activeElement !== editor) {
    editor.focus();
    const sel = (root as ShadowRoot & { getSelection?: () => Selection | null }).getSelection?.() ?? window.getSelection();
    if (sel) {
      sel.selectAllChildren(editor);
      sel.collapseToEnd();
    }
  }
  const contentWidth = Math.max(100, editor.clientWidth - PAD_LEFT - PAD_RIGHT);
  for (const file of files) {
    try {
      const src = await imageFileToDataUrl(file);
      const { width } = await loadImage(src);
      const pct = Math.min(100, Math.max(25, Math.round((width / contentWidth) * 100)));
      document.execCommand('insertHTML', false, `<div><img src="${src}" alt="" style="width: ${pct}%"></div><div><br></div>`);
    } catch (err) {
      console.warn('[GPT Notebook] could not insert image', err);
    }
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Rich-text layer of a page. It is uncontrolled on purpose: the stored HTML is
 * written into the DOM once per page (the component is keyed by page id), and
 * edits flow out through onChange, so the caret never jumps while typing.
 */
export default function TypingEditor({ html, ink, font, readOnly, enabled, onChange, onEditorRef }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<HTMLImageElement | null>(null);
  const [, relayout] = useState(0);

  useEffect(() => {
    // Only on mount: the component is keyed by page id.
    if (ref.current) ref.current.innerHTML = sanitizeHtml(html);
  }, []);

  useEffect(() => {
    onEditorRef?.(ref.current);
    return () => onEditorRef?.(null);
  }, [onEditorRef]);

  useEffect(() => {
    if (!enabled) setSelected(null);
  }, [enabled]);

  const emit = () => {
    if (ref.current && onChange) onChange(ref.current.innerHTML);
  };

  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const images = imageFilesFrom(e.clipboardData);
    if (images.length && ref.current) {
      void insertImages(ref.current, images);
      return;
    }
    // Text is pasted as plain text: keeps the notebook look and never imports foreign markup.
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const images = imageFilesFrom(e.dataTransfer);
    if (!images.length || !ref.current) return;
    e.preventDefault();
    void insertImages(ref.current, images);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    setSelected(null);
    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand(e.shiftKey ? 'outdent' : 'insertText', false, e.shiftKey ? undefined : '    ');
    }
  };

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    setSelected(t.tagName === 'IMG' && editable ? (t as HTMLImageElement) : null);
  };

  const resize = (pct: number) => {
    if (!selected) return;
    selected.style.width = `${pct}%`;
    emit();
    relayout((n) => n + 1);
  };
  const removeImage = () => {
    if (!selected) return;
    const block = selected.parentElement;
    selected.remove();
    if (block && block !== ref.current && !block.textContent?.trim() && !block.querySelector('img')) block.remove();
    setSelected(null);
    emit();
  };

  const editable = !readOnly && enabled;
  const selectedOk = selected && selected.isConnected && ref.current?.contains(selected);

  return (
    <div className="relative flex flex-1 flex-col">
      <div
        ref={ref}
        className={`gn-editor relative z-0 flex-1 outline-none ${font === 'hand' ? 'font-hand' : 'font-ui'}`}
        contentEditable={editable}
        suppressContentEditableWarning
        spellCheck
        role="textbox"
        aria-multiline="true"
        aria-label="Notebook page"
        data-placeholder={readOnly ? '' : 'Start writing… (paste images with Ctrl+V)'}
        onInput={() => {
          setSelected(null);
          emit();
        }}
        onBlur={emit}
        onPaste={onPaste}
        onDrop={onDrop}
        onKeyDown={onKeyDown}
        onClick={onClick}
        style={{
          color: ink,
          caretColor: ink,
          fontSize: font === 'hand' ? 15 : 15.5,
          lineHeight: `${LINE_HEIGHT}px`,
          paddingTop: TOP_MARGIN + 3,
          paddingLeft: PAD_LEFT,
          paddingRight: PAD_RIGHT,
          paddingBottom: LINE_HEIGHT * 2,
          cursor: editable ? 'text' : 'default',
          wordBreak: 'break-word',
        }}
      />
      {selectedOk && (
        <div
          className="pointer-events-none absolute z-20 rounded-sm"
          style={{ left: selected.offsetLeft - 3, top: selected.offsetTop - 3, width: selected.offsetWidth + 6, height: selected.offsetHeight + 6, boxShadow: '0 0 0 2px #3b82f6' }}
        >
          <div
            className="pointer-events-auto absolute -top-9 left-0 flex items-center gap-0.5 rounded-lg bg-neutral-900 p-1 font-ui text-[11px] text-white shadow-lg"
            onMouseDown={(e) => e.preventDefault()}
          >
            {[25, 50, 75, 100].map((pct) => (
              <button key={pct} type="button" className={`rounded px-1.5 py-0.5 ${selected.style.width === `${pct}%` ? 'bg-white/25' : 'hover:bg-white/15'}`} onClick={() => resize(pct)}>
                {pct}%
              </button>
            ))}
            <button type="button" className="ml-0.5 rounded p-1 hover:bg-red-600" title="Remove image" aria-label="Remove image" onClick={removeImage}>
              <Trash2 size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
