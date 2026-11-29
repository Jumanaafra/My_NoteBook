import type { NotebookFont, NotebookPage as Page, NotebookTheme, PaperStyle, Stroke, WritingMode, PenSettings } from '../types/notebook';
import { LINE_HEIGHT, TOP_MARGIN, paperBackground } from '../themes/notebookThemes';
import TypingEditor from './TypingEditor';
import DrawingCanvas from './DrawingCanvas';

/** Height of one sheet: the top margin plus 36 ruled lines. Pages grow if text runs longer. */
export const PAGE_HEIGHT = TOP_MARGIN + LINE_HEIGHT * 36;

interface Props {
  page: Page;
  pageNumber: number;
  theme: NotebookTheme;
  paper: PaperStyle;
  font: NotebookFont;
  readOnly?: boolean;
  mode?: WritingMode;
  pen?: PenSettings;
  onHtmlChange?: (html: string) => void;
  onStrokesChange?: (strokes: Stroke[]) => void;
  onEditorRef?: (el: HTMLDivElement | null) => void;
}

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export default function NotebookPage({ page, pageNumber, theme, paper, font, readOnly, mode = 'type', pen, onHtmlChange, onStrokesChange, onEditorRef }: Props) {
  const drawing = !readOnly && mode !== 'type';
  const tool = mode === 'type' ? 'pen' : mode;
  const size = !pen ? 2 : tool === 'pen' ? pen.penSize : tool === 'highlighter' ? pen.highlighterSize : pen.eraserSize;
  const color = !pen ? theme.ink : tool === 'highlighter' ? pen.highlighterColor : pen.penColor || theme.ink;

  return (
    <div className="gn-sheet relative w-full" style={{ ...paperBackground(theme, paper), minHeight: PAGE_HEIGHT }}>
      {/* Header area of the sheet */}
      <div
        className="pointer-events-none absolute right-5 top-4 select-none font-hand text-[12px]"
        style={{ color: theme.ink, opacity: 0.55 }}
      >
        Date: <span className="underline decoration-dotted underline-offset-4">{dateFmt.format(page.createdAt)}</span>
      </div>

      <TypingEditor
        key={page.id}
        html={page.html}
        ink={theme.ink}
        font={font}
        readOnly={readOnly}
        enabled={!drawing}
        onChange={onHtmlChange}
        onEditorRef={onEditorRef}
      />

      <div className="absolute inset-0 z-10" style={{ pointerEvents: drawing ? 'auto' : 'none' }}>
        <DrawingCanvas
          key={page.id}
          strokes={page.strokes}
          active={drawing}
          tool={tool}
          color={color}
          size={size}
          eraserMode={pen?.eraserMode ?? 'partial'}
          onChange={readOnly ? undefined : onStrokesChange}
        />
      </div>

      <div
        className="pointer-events-none absolute bottom-3 right-5 select-none font-hand text-[12px]"
        style={{ color: theme.ink, opacity: 0.5 }}
      >
        {pageNumber}
      </div>
    </div>
  );
}
