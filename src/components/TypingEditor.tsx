import { useEffect, useRef } from 'react';
import { sanitizeHtml } from '../utils/sanitize';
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

/**
 * Rich-text layer of a page. It is uncontrolled on purpose: the stored HTML is
 * written into the DOM once per page (the component is keyed by page id), and
 * edits flow out through onChange, so the caret never jumps while typing.
 */
export default function TypingEditor({ html, ink, font, readOnly, enabled, onChange, onEditorRef }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Only on mount: the component is keyed by page id.
    if (ref.current) ref.current.innerHTML = sanitizeHtml(html);
  }, []);

  useEffect(() => {
    onEditorRef?.(ref.current);
    return () => onEditorRef?.(null);
  }, [onEditorRef]);

  const emit = () => {
    if (ref.current && onChange) onChange(ref.current.innerHTML);
  };

  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    // Paste as plain text: keeps the notebook look and never imports foreign markup.
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand(e.shiftKey ? 'outdent' : 'insertText', false, e.shiftKey ? undefined : '    ');
    }
  };

  const editable = !readOnly && enabled;

  return (
    <div
      ref={ref}
      className={`gn-editor relative z-0 outline-none ${font === 'hand' ? 'font-hand' : 'font-ui'}`}
      contentEditable={editable}
      suppressContentEditableWarning
      spellCheck
      role="textbox"
      aria-multiline="true"
      aria-label="Notebook page"
      data-placeholder={readOnly ? '' : 'Start writing…'}
      onInput={emit}
      onBlur={emit}
      onPaste={onPaste}
      onKeyDown={onKeyDown}
      style={{
        color: ink,
        caretColor: ink,
        fontSize: font === 'hand' ? 15 : 15.5,
        lineHeight: `${LINE_HEIGHT}px`,
        paddingTop: TOP_MARGIN + 3,
        paddingLeft: LEFT_MARGIN + 12,
        paddingRight: 22,
        paddingBottom: LINE_HEIGHT * 2,
        minHeight: '100%',
        cursor: editable ? 'text' : 'default',
        wordBreak: 'break-word',
      }}
    />
  );
}
